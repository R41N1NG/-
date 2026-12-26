/**
 * @module      okh_ui_parse
 * @updated     2026-12-26 11:25
 * @status      active
 * @reason      1.1.0 R26 加固：对白与结缘说话人提取同步兼容神情括号前置变体与短称谓后缀，维持多模型思考块防污染与零剧透
 * @provides    { bondSource, stripHiddenBlocks, extractDialogueSpeakers, DEFAULT_ITEMS, PRICE_GUIDE, parseFloorSnapshot, aggregateTimelineState }
 */
OKH.parse = (function () {
  'use strict';

  const DEFAULT_ITEMS = Object.freeze([
    {
      key: 'crystal',
      name: '延时留影晶片',
      kind: '法器',
      holder: '妮丝',
      state: '调试中',
      desc: '霜叶谷高纯度导魔冰晶切磨而成。封存画面后，注入微弱魔力即可点亮重看。'
    },
    {
      key: 'watch',
      name: '旧黄铜怀表',
      kind: '随身',
      holder: '妮丝',
      state: '走针平稳',
      desc: '挂在妮丝身畔核对留影读秒与旅途时刻，表盖右下缘留有一道月牙形旧磕痕。'
    },
    {
      key: 'notebook',
      name: '法术笔记与炭笔',
      kind: '手札',
      holder: '妮丝',
      state: '随身携带',
      desc: '记满自主术式导魔算式、回路草图与改良设想的厚笔记本。'
    },
    {
      key: 'purse',
      name: '共同旅行钱袋',
      kind: '旅费',
      holder: '兄妹共用',
      state: '12 金 00 银',
      desc: '兄妹结伴出游共用的路费钱袋（1 金兑 100 银），日常吃住与采买晶材均由此支取。'
    },
    {
      key: 'gear',
      name: '北境防寒行装',
      kind: '行装',
      holder: '随身',
      state: '齐备',
      desc: '抵御初雪山风的厚披风、随身兵刃、火绒与干粮备品。'
    }
  ]);

  // D97 北境常见物价参照表（收纳于自身栏折叠抽屉，供玩家衡量旅费与晶材开支）
  const PRICE_GUIDE = Object.freeze([
    { item: '双人普通食宿', price: '40 银 / 天（双人房 24 银 + 三餐 16 银）' },
    { item: '热苹果派 / 热果饮', price: '1 ～ 2 银 / 份' },
    { item: '浅纹练习晶片', price: '15 银 / 枚（自带毛坯切磨 25 银）' },
    { item: '空白留影成片', price: '60 银 / 枚' },
    { item: '精制导魔晶片', price: '1 金 20 银 / 枚' },
    { item: '常规二阶委托', price: '4 金 80 银 / 单（约抵十二天食宿）' }
  ]);

  const SHORT_WEATHER_RE = /^(?:初雪|小雪|中雪|大雪|暴雪|风雪|微雪|阵雪|晴|晴冷|晴朗|多云|阴|阴冷|阴沉|小雨|冷雨|薄雾|微风|北风|雪夜|夜雪)(?:转[^\s｜|]{1,4}|间[^\s｜|]{1,4}|有[^\s｜|]{1,4})?$/;
  const PLACE_TAIL_RE = /^(.{2,18}?(?:松林空地|空地|二楼客房|客房|一层大堂|大堂|石木旅店|旅店|客栈|青石主街|主街|早集|集市|工坊|驿镇|冰湖|松林|霜叶谷|小院|家中))(?=[顺推走踏回坐躺鞋山冰妮伊奥古他她你我])/;

  // D11 / D17 / D29 / D74。模型判断是否相互确认，当前分支的原句证明出处。
  const REJECT_RE = /假如|假设|如果|要是|倘若|幻想|做梦|梦见|梦里|开玩笑|演练|扮演|假装|并没有|没有说|没说|未曾说|不愿(?!意吗)|不能答应|不答应|拒绝|没答应|不喜欢|不想(?!再只)|不可以|不接受|没有答应|还没想好|只当|只做|只想做兄妹|只是兄妹|只做兄妹|只想当|只愿做|当妹妹|另有所爱|算了吧|还没准备好|从未答应|只把|再考虑|考虑一下/;
  const BARE_NO_RE = /^(?:不|不了|不行|不可以|不要|抱歉|对不起|以后再说|嗯？|不确定)$/;
  // 排除把同行、邀约等一般答复误记为伴侣关系。单凭用词不能成立。
  const PAIR_WORD_RE = /恋人|交往|情侣|男女朋友|女朋友|男朋友|爱人|伴侣|相恋|结婚|嫁给|娶你|在一起|我也喜欢你|我也爱你|相爱/;
  const NAMED_LINE_RE = /^([^：:“"「『＂，,。！？!?；;\[\]【】]{1,18})(?:\s*(?:\[[^\]]{0,28}\]|【[^】]{0,28}】))?[：:]\s*(?:(?:\[[^\]]{0,28}\]|【[^】]{0,28}】|（[^）]{0,28}）|\([^)]{0,28}\))\s*){0,2}(.+)$/;
  const OTHER_SUBJ_PRE_RE = /(?:^|[，,\s])(?:阿格莉·妮丝|妮丝|妮娅|伊丝娜|奥罗拉|古兰|她|少女|有人|旁人|对方)[^我你他哥哥“"「『＂]{0,16}(?:说|道|问|反问|答|喊|笑|叹|打趣|开口|低语|喃喃|写道)?[：:，,\s]*$/;
  const OTHER_SUBJ_POST_RE = /^[，,\s]*(?:阿格莉·妮丝|妮丝|妮娅|伊丝娜|奥罗拉|古兰|她|少女|有人|旁人|对方)[^我你他哥哥“"「『＂]{0,16}(?:说|道|问|反问|答|喊|笑|叹|打趣|开口|低语|喃喃)/;
  const NISE_NARR_PRE_RE = /(?:^|[，,\s])(?:阿格莉·妮丝|妮丝|妮娅)[^：:“"「『＂伊丝娜奥罗拉古兰]{0,24}(?:说|道|答|应|喊|笑|开口|低语|轻声|小声|点头)[^：:“"「『＂伊丝娜奥罗拉古兰]{0,8}[：:，,\s]*$/;

  // 只在完整宿主消息上核对。玩家可代写双方，但不能单凭玩家粘贴的标签过关。
  function scoreOf(raw) {
    if (typeof raw !== 'number' && !(typeof raw === 'string' && /^\s*\d+(?:\.\d+)?\s*$/.test(raw))) return null;
    const n = Math.round(Number(raw));
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }

  const CUTAWAY_ZONE_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const THOUGHT_BLOCK_RE = /<(wave_plan|think|thinking|antThinking|thought|reasoning|scratchpad|inner_monologue|reflection|cot|details|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
  const META_BLOCK_RE = /<(Memory|wave_weather|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
  const FENCED_NOISE_RE = /(?:\x60{3}|~{3})(?:think|thinking|thought|reasoning|cot|plan|json|xml|yaml|js|javascript|ts|python|status|var|update)\b[\s\S]*?(?:\x60{3}|~{3}|$)/gi;
  const PROSE_FENCE_UNWRAP_RE = /(?:\x60{3}|~{3})(?:markdown|md|text)[ \t]*\r?\n([\s\S]*?)\r?\n(?:\x60{3}|~{3})/gi;
  const CONTENT_WRAP_RE = /<\/?(?:content|response|story|output)\b[^>]*>/gi;

  /**
   * 剥离 Claude/DeepSeek/Gemini 思维链、旁场标签与代码围栏并解包预设正文容器（纯函数，不改原存档）
   */
  function stripHiddenBlocks(raw, opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    let txt = String(raw || '')
      .replace(THOUGHT_BLOCK_RE, ' ')
      .replace(CUTAWAY_ZONE_RE, ' ')
      .replace(FENCED_NOISE_RE, ' ')
      .replace(CONTENT_WRAP_RE, '\n');
    if (o.stripMeta) {
      txt = txt.replace(META_BLOCK_RE, ' ').replace(/\x3c!--[\s\S]*?(?:--\x3e|$)/g, ' ');
    }
    if (o.stripCodeFences) {
      txt = txt.replace(PROSE_FENCE_UNWRAP_RE, '$1').replace(/~{3}[\s\S]*?(?:~{3}|$)|\x60{3}[\s\S]*?(?:\x60{3}|$)/g, ' ');
    }
    return txt;
  }

  function evidenceLines(raw) {
    return String(raw || '')
      .replace(/<(wave_plan|think|thinking|antThinking|thought|reasoning|scratchpad|inner_monologue|reflection|cot|memory|status_bar|UpdateVariable|JSONPatch|wave_weather|okh_whisper|okh_sparks|details|pre|code)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ')
      .replace(FENCED_NOISE_RE, ' ')
      .replace(CONTENT_WRAP_RE, '\n')
      .replace(PROSE_FENCE_UNWRAP_RE, '$1')
      .replace(CUTAWAY_ZONE_RE, ' ')
      .replace(/\x3c!--[\s\S]*?(?:--\x3e|$)/g, ' ')
      .replace(/~{3}[\s\S]*?(?:~{3}|$)|\x60{3}[\s\S]*?(?:\x60{3}|$)/g, ' ')
      .split(/\r?\n/)
      .map(function (s) {
        return s.replace(/\*\*([^*]+)\*\*/g, '$1')
          .replace(/\*(\s*(?:\[[^\]]*\]|【[^】]*】)\s*)\*/g, '$1')
          .replace(/\*([^*\r\n“"”「」『』＂\[\]【】]{1,60})\*/g, '$1。')
          .replace(/\*/g, '')
          .trim();
      })
      .filter(function (s) { return s && !/^>/.test(s); });
  }

  function cleanLine(s) {
    return String(s || '').trim().replace(/^[“「『"＂]|[”」』"＂]$/g, '').trim()
      .replace(/[。！!…，,]+$/g, '').trim();
  }

  function _sentenceMatches(candidate, expected) {
    if (!candidate) return false;
    if (cleanLine(candidate) === expected) return true;
    const parts = String(candidate).split(/[。！？!?；;]+/);
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] && !REJECT_RE.test(parts[i]) && cleanLine(parts[i]) === expected) return true;
    }
    return false;
  }

  function _extractDialogueQuotes(line) {
    const re = /“([^”]+)”|"([^"]+)"|「([^」]+)」|『([^』]+)』|＂([^＂]+)＂/g;
    const list = [];
    let m;
    while ((m = re.exec(line)) !== null) {
      const text = m[1] || m[2] || m[3] || m[4] || m[5] || '';
      const pre = line.slice(0, m.index).split(/[。！？!?；;]/).pop() || '';
      const post = line.slice(m.index + m[0].length).split(/[。！？!?；;]/)[0] || '';
      list.push({ text: text, pre: pre, post: post });
    }
    return list;
  }

  function _normalizePlayerAliases(str, playerNames, assets) {
    let out = String(str || '');
    for (let i = 0; i < playerNames.length; i++) {
      const nm = playerNames[i];
      if (nm && !assets.speakerCodeOf(nm)) out = out.split(nm).join('我');
    }
    return out;
  }

  function _playerLineMatches(line, expected, playerNames, assets) {
    if (REJECT_RE.test(line)) return false;
    const m = NAMED_LINE_RE.exec(line);
    if (m) {
      const sp = m[1].trim();
      if (assets.speakerCodeOf(sp)) return false;
      const isPlayer = playerNames.indexOf(sp) >= 0 || /^(?:哥哥|我|你|他|\{\{user\}\})$/.test(sp);
      if (isPlayer) return _sentenceMatches(m[2], expected);
      const normSp = _normalizePlayerAliases(sp, playerNames, assets);
      if (!/(?:我|你|他|哥哥)/.test(normSp)) return false;
    }
    const quotes = _extractDialogueQuotes(line);
    if (quotes.length) {
      for (let i = 0; i < quotes.length; i++) {
        const q = quotes[i];
        const pre = _normalizePlayerAliases(q.pre, playerNames, assets);
        const post = _normalizePlayerAliases(q.post, playerNames, assets);
        if (OTHER_SUBJ_PRE_RE.test(pre) || OTHER_SUBJ_POST_RE.test(post)) continue;
        if (_sentenceMatches(q.text, expected)) return true;
      }
      return false;
    }
    return !OTHER_SUBJ_PRE_RE.test(line) && _sentenceMatches(line, expected);
  }

  function _partnerLineMatches(line, expected, isUserRow, assets) {
    if (REJECT_RE.test(line)) return false;
    const m = NAMED_LINE_RE.exec(line);
    if (m) return assets.speakerCodeOf(m[1]) === 'c1' && _sentenceMatches(m[2], expected);
    if (isUserRow) return false;
    const quotes = _extractDialogueQuotes(line);
    for (let i = 0; i < quotes.length; i++) {
      if (NISE_NARR_PRE_RE.test(quotes[i].pre) && _sentenceMatches(quotes[i].text, expected)) return true;
    }
    return false;
  }

  function mutualAt(rows, i, event, assets, customPlayerName) {
    const reply = rows[i], player = rows[i - 1], previous = rows[i - 2];
    if (!reply || reply.user || !player || !player.user || !event || !assets) return false;
    if (event.kind !== '相恋' || assets.speakerCodeOf(event.who) !== 'c1') return false;
    if (typeof event.player !== 'string' || typeof event.partner !== 'string') return false;
    const a = cleanLine(event.player), b = cleanLine(event.partner);
    if (!a || !b || a.length > 240 || b.length > 240) return false;
    if (REJECT_RE.test(a) || REJECT_RE.test(b) || BARE_NO_RE.test(a) || BARE_NO_RE.test(b)) return false;
    if (!PAIR_WORD_RE.test(a) && !PAIR_WORD_RE.test(b)) return false;
    if (/伊丝娜|奥罗拉|古兰/.test(a)) return false;
    const playerNames = [customPlayerName, player.name]
      .map(function (n) { return String(n || '').trim(); })
      .filter(Boolean)
      .sort(function (x, y) { return y.length - x.length; });
    const fromPlayer = evidenceLines(player.raw).some(function (line) {
      return _playerLineMatches(line, a, playerNames, assets);
    });
    if (!fromPlayer) return false;
    const partnerSaid = function (row) {
      return Boolean(row) && evidenceLines(row.raw).some(function (line) {
        return _partnerLineMatches(line, b, row.user, assets);
      });
    };
    return partnerSaid(reply) || partnerSaid(player) || Boolean(previous && !previous.user && partnerSaid(previous));
  }

  function bondSource(m) {
    if (!m || m.is_system || m.is_hidden || typeof m.mes !== 'string') return null;
    const raw = m.mes, swipe = m.swipe_id ?? 0;
    if (Array.isArray(m.swipes) && m.swipes.length && m.swipes[swipe] !== raw) return null;
    const row = { user: Boolean(m.is_user), raw, swipe, name: m.name };
    if (row.user || !raw.includes('结缘')) return row;
    const tagHits = raw.match(/\x3c!--\s*结缘\s*\|/g);
    if (!tagHits || tagHits.length !== 1) return row;
    const tag = /(?:^|\n)[ \t]*\x3c!--\s*结缘\s*\|\s*([^|\r\n<>]+?)\s*\|\s*相恋\s*\|\s*([^|\r\n<>]+?)\s*\|\s*([^|\r\n<>]+?)\s*--\x3e/.exec(raw);
    if (!tag) return row;
    const tail = raw.slice(tag.index + tag[0].length)
      .replace(/<\/?(?:content|response|story|output)\s*>/gi, ' ')
      .replace(/(?:\x60{3}|~{3})[ \t]*$/gm, ' ')
      .replace(/<(Memory|wave_weather|status_bar|UpdateVariable|JSONPatch)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
      .trim();
    if (tail) return row;
    const body = raw.slice(0, tag.index);
    if (!evidenceLines(body).length || evidenceLines(body + '\n#end').pop() !== '#end') return row;
    row.fact = { kind: '相恋', who: tag[1].trim(), player: tag[2], partner: tag[3] };
    return row;
  }

  function mutualIndex(rows, through, events, assets, customPlayerName) {
    const last = Math.min(through, rows.length - 1);
    let at = -1;
    for (let i = 1; i <= last; i++) {
      if (rows[i]?.fact && mutualAt(rows, i, rows[i].fact, assets, customPlayerName)) { at = i; break; }
    }
    // MVU 可传带来源的事实。核对选中版本、楼层、原文和双方发言，忽略裸布尔值。
    if (Array.isArray(events)) for (const e of events) {
      const i = e && e.at;
      if (!Number.isInteger(i) || i < 1 || i > last || (at >= 0 && i >= at)) continue;
      const row = rows[i];
      if (row && row.swipe === e.swipe && row.raw === e.source && mutualAt(rows, i, e, assets, customPlayerName)) at = i;
    }
    return at;
  }

  function _stripHiddenThoughts(raw) {
    return stripHiddenBlocks(raw, { stripMeta: false, stripCodeFences: false });
  }

  const VISIBLE_DIALOGUE_LINE_RE = /^[ \t\u3000]*(?:>[ \t\u3000]*)?\*{0,2}([^：:*\[\]【】\r\n]{1,18})\*{0,2}[ \t\u3000]*(?:\*{0,2}[\[【][^\]】\r\n]{1,20}[\]】]\*{0,2}[ \t\u3000]*[：:]\*{0,2}[ \t\u3000]*|[：:]\*{0,2}[ \t\u3000]*(?:\*{0,2}[\[【][^\]】\r\n]{1,20}[\]】]\*{0,2}[ \t\u3000]*)?)(?:\*{1,2})?(?:[（(][^）)\r\n]{1,24}[）)](?:\*{1,2})?[ \t\u3000]*)?(?:\*{1,2})?[“"「『＂«]/;

  /**
   * 从已清洗思考块与台账块的可见正文中提取真实出场对白说话人编码列表（防思考区角色名污染已揭示名单）
   */
  function extractDialogueSpeakers(raw, speakerCodeOf) {
    if (typeof speakerCodeOf !== 'function' || !raw) return [];
    const visible = stripHiddenBlocks(raw, { stripMeta: true, stripCodeFences: true });
    const lines = visible.split(/\r?\n/);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const m = VISIBLE_DIALOGUE_LINE_RE.exec(lines[i]);
      if (!m) continue;
      const code = speakerCodeOf(m[1]);
      if (code && out.indexOf(code) < 0) out.push(code);
    }
    return out;
  }

  function _cleanTodoItem(raw) {
    return String(raw || '')
      .replace(/^\s*(?:〔\d+〕|\[\d+\]|\(\d+\)|\d+[.、])\s*/, '')
      .replace(/\s*[（(][高中低紧急日常暂缓]+[)）]\s*$/, '')
      .trim();
  }

  function _cleanSubPlace(rawSeg) {
    let seg = String(rawSeg || '')
      .replace(/\x3c!--[\s\S]*?--\x3e/g, '')
      .replace(/[*`>#\[\]【】]/g, '')
      .trim();
    const glued = PLACE_TAIL_RE.exec(seg);
    if (glued) seg = glued[1];
    return seg.slice(0, 24).trim();
  }

  /**
   * 提取顶部状态头中的历法日期、日序、气候区、具体子地点与行尾短天象
   */
  function _parseHeaderMeta(raw) {
    const out = { dayIndex: 0, climateZone: '', dateText: '', subPlace: '', headerWeather: '' };
    const cleaned = _stripHiddenThoughts(raw);
    const waveComment = /\x3c!--wave-clock:(\d+)\|(\d+)\|([^|\r\n>]+)\|([^|\r\n>]*)\|([^-\r\n>]*)--\x3e/.exec(cleaned);
    if (waveComment) {
      out.dayIndex = Number(waveComment[2]) || Number(waveComment[1]) || 0;
      out.climateZone = waveComment[3].trim();
    }

    const headSlice = cleaned
      .replace(/\x3c!--[\s\S]*?(?:--\x3e|$)/g, '\n')
      .replace(META_BLOCK_RE, '\n')
      .replace(PROSE_FENCE_UNWRAP_RE, '$1')
      .trim()
      .slice(0, 420);
    const lines = headSlice.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    const headerLine = lines.find(function (l) {
      return /(?:🕰|⏰|起[：:]|止[：:]|→|[｜|])/.test(l) && /\d{1,2}[：:]\d{2}|月.{1,6}日/.test(l);
    });
    if (!headerLine) return out;

    const arrowParts = headerLine.split(/→/);
    const rightSide = arrowParts.length > 1 ? arrowParts[arrowParts.length - 1] : headerLine;
    const dateRe = /([^\s｜|→【】\[\]*🕰⏰：:，。>]{1,8}月[^\s｜|→【】\[\]*：:，。\d>]{1,5}日|\d{1,2}月\d{1,2}日)/;
    const dateHit = dateRe.exec(rightSide) || dateRe.exec(headerLine);
    if (dateHit) out.dateText = dateHit[1].trim();

    const segs = rightSide.split(/[｜|]/).map(function (s) { return s.replace(/[*`>【】\[\]]/g, '').trim(); }).filter(Boolean);
    if (segs.length >= 2) {
      let placeIdx = segs.length - 1;
      if (SHORT_WEATHER_RE.test(segs[placeIdx])) {
        out.headerWeather = segs[placeIdx];
        placeIdx--;
      }
      while (placeIdx >= 0 && /^(?:常态|常规|订正)$/.test(segs[placeIdx])) placeIdx--;
      if (placeIdx >= 0 && !/\d{1,2}[：:]\d{2}/.test(segs[placeIdx])) {
        out.subPlace = _cleanSubPlace(segs[placeIdx]);
      }
    }
    return out;
  }

  /**
   * 提取 <wave_weather> 四日天气栏（先剥离思考块，防思考区草稿污染实况天气）
   */
  function _parseWeatherBlock(raw) {
    const cleaned = _stripHiddenThoughts(raw);
    const match = /<wave_weather\b[^>]*>([\s\S]*?)<\/wave_weather\s*>/i.exec(cleaned);
    if (!match) return null;
    const block = match[1];
    function pick(label) {
      const m = new RegExp(label + '[：:]\\s*([^\\r\\n<]+)').exec(block);
      return m ? m[1].trim() : '';
    }
    const now = pick('当前天气');
    const tomorrow = pick('明天天气');
    const dayAfter = pick('后天天气');
    const thirdDay = pick('大后天天气');
    if (!now && !tomorrow) return null;
    return { now: now, tomorrow: tomorrow, dayAfter: dayAfter, thirdDay: thirdDay };
  }

  function _resolveTargetCode(rawNames, speakerCodeOf) {
    if (typeof speakerCodeOf !== 'function') return 'self';
    const parts = String(rawNames || '').split('|');
    for (let i = 0; i < parts.length; i++) {
      const code = speakerCodeOf(parts[i]);
      if (code) return code;
    }
    return 'self';
  }

  function _parsePipeKv(cols) {
    const map = Object.create(null);
    for (let i = 0; i < cols.length; i++) {
      const seg = cols[i].trim();
      const idx = seg.search(/[：:]/);
      if (idx > 0) {
        const k = seg.slice(0, idx).replace(/^#/, '').trim();
        const v = seg.slice(idx + 1).trim();
        if (k && v) map[k] = v;
      }
    }
    return map;
  }

  /**
   * 解析消息尾部的 <Memory> 结构化台账块（先剥离思考块与围栏，防思考区草稿好感或金额污染台账）
   */
  function _parseMemoryTag(raw, speakerCodeOf) {
    const cleaned = _stripHiddenThoughts(raw);
    const match = /<Memory\b[^>]*>([\s\S]*?)<\/Memory\s*>/i.exec(cleaned);
    if (!match) return null;
    const inner = match[1]
      .replace(/\x3c!--/g, '')
      .replace(/--\x3e/g, '')
      .replace(/(?:\x60{3}|~{3})[a-zA-Z0-9_-]*[ \t]*\r?\n?/g, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1');
    const lines = inner.split(/\r?\n/);

    let section = '';
    let plotSummary = '';
    const profiles = Object.create(null);
    const bonds = Object.create(null);
    const items = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line[0] === '#') {
        section = line.slice(1).trim();
        continue;
      }
      if (line[0] !== '[') continue;
      const closeBracket = line.indexOf(']');
      if (closeBracket < 1) continue;
      const headKey = line.slice(1, closeBracket).trim();
      const rest = line.slice(closeBracket + 1).replace(/^\s*\|\s*/, '');
      const cols = rest ? rest.split('|') : [];
      const kv = _parsePipeKv(cols);

      if (section.indexOf('摘要') >= 0) {
        if (kv['内容']) plotSummary = kv['内容'];
      } else if (section.indexOf('角色档案') >= 0) {
        const code = _resolveTargetCode(headKey, speakerCodeOf);
        const todos = (kv['待办事项'] || kv['约定'] || '')
          .split(/[;；]/)
          .map(_cleanTodoItem)
          .filter(Boolean);
        profiles[code] = {
          location: kv['当前位置'] || '',
          phys: kv['生理'] || '',
          outfit: kv['着装'] ? kv['着装'].replace(/\s*\/\s*/g, '、') : '',
          todos: todos
        };
      } else if (section.indexOf('角色状态') >= 0) {
        const code = _resolveTargetCode(headKey, speakerCodeOf);
        const rawBond = kv['好感度'] || kv['好感'] || kv['羁绊'];
        const num = scoreOf(rawBond);
        if (code !== 'self' && num !== null) {
          bonds[code] = Math.round(num);
        }
      } else if (section.indexOf('物品追踪') >= 0) {
        items.push({
          name: headKey,
          desc: kv['物品描述'] || kv['描述'] || '',
          location: kv['物品位置'] || kv['位置'] || '',
          holder: kv['持有者'] || '',
          state: kv['状态'] || '',
          note: kv['备注'] || ''
        });
      }
    }

    return { plotSummary: plotSummary, profiles: profiles, bonds: bonds, items: items };
  }

  /**
   * 零标签轻量里程碑感知：对齐 sm_crystal.js，区分待定、已显影待封存、已封存成片与试拍未成四态，
   * 识别看完投影后断魔收起描写（不误判 failed）、已成 sealed 时禁止被软 failed 降级，并剥除反事实警告与愿望句防误判
   */
  function _detectProseCrystalOutcome(visible) {
    const counterTailRe = /(?:[，,；;]\s*)?(?:要是不|若不|如果不|如不|倘若不|不然的话|不然|否则)[^。！？!?\r\n]*/g;
    const unrealPreRe = /(?:^|[，,；;\s“"「『])(?:要是|如果|假如|倘若|但愿|希望|盼着|真想|一旦|只要|除非|万一|等(?:到|把|我|咱们|我们|回|拍)|待会儿|稍后|接下来先|得赶紧|必须先|先得)/;
    const unrealSufRe = /(?:就好了|才好|该多好|多好啊|多好|再说吧|也不迟)[”"」』]?$/;
    const qRe = /(?:[?？]$|有没有|成没成|拍到了吗|拍成了吗|封存了吗|能不能|要不要)/;
    const negSealRe = /(?:还没|尚未|未曾|没来得及|没能|未能|无法|不能|难以|怎么|如何)[^，。！？；\n]{0,12}(?:封存|锁影|咬合|保存|留住)/;
    const negShotRe = /(?:还没|尚未|未曾|没来得及)[^，。！？；\n]{0,12}(?:触发|拍下|显影|拍摄|闪光)/;
    const pausedRe = /(?:散去|收起|停下|撤去|按住)[^。！？\n]{0,16}(?:引信|倒数|术式|晶片)[^。！？\n]{0,18}(?:还没|尚未|未曾|没来得及)(?:触发|拍摄|闪)/;
    const projDismissRe = /(?:断魔|魔力一断|断开魔力|切断魔力|停下魔力|停止(?:输入|注入|输送)?魔力|收回(?:魔力|手|指尖)|撤去魔力|移开(?:手|指尖)|松开(?:手|晶片)|看完|收起(?:成片|晶片|投影))[^。！？\n]{0,28}(?:光影|投影|画面|影像|虚影|人影|白光|晶面)[^。！？\n]{0,24}(?:消散|散去|淡去|隐去|褪去|熄灭|恢复通透|变回|归于平静|沉寂|薄冰片|安静下来)|(?:空中|上方|浮动|投出)?(?:投影|光影|虚影)[^。！？\n]{0,18}(?:随(?:着)?(?:断魔|魔力(?:一)?断|收手|停止输入)?(?:消散|散去|淡去|隐去)|消散(?:后|不见)[^。！？\n]{0,20}(?:恢复通透|薄冰片|通透|揣回|收进|放进|安静))|恢复(?:了)?通透[^。！？\n]{0,16}薄冰片/;
    const hardFailRe = /(?:没拍成|没能拍成|未能拍成|试拍失败|拍摄失败|拍糊了|拍废了|报废|空片|没能留下|未能留下|什么也没留下)/;
    const failedRe = /(?:没拍成|没能拍成|未能拍成|试拍失败|拍摄失败|拍糊了|拍废了)|(?:留影|试拍|画面|影像|光影|银丝|银色丝线|导魔回路|术式|魔力膜)[^，。！？；\n]{0,18}(?:散架|溃散|散逸殆尽|消散|全散了|散掉了|全没了|冲散|报废|落空|没能留下|未能留下|什么也没留下)|(?:打断|中断|散去|掐断|撤去)[^，。！？；\n]{0,14}(?:留影|倒数|术式)[^，。！？；\n]{0,16}(?:没拍成|作罢|失败)/;
    const sealedRe = /(?:成片|画面|影像|留影|光影|身影|银色丝线|银线|纹路|金纹|银纹|晶片|冰晶)[^。！？\n]{0,24}(?:顺利|成功|稳稳|妥善|已经|已)?(?:(?:封存|锁入|封入|锁进|沉入)(?:进了|入了|在了|进|入|在)(?:冰晶|晶石|晶片|晶面|里面|内部|深处)|(?:封存|锁入|定格封存)(?:了)?(?:进去|完成|完毕|好了|妥当|下来|住)|封进去|沉入晶)|(?:稳住|顺利|成功|妥善)封存|(?:封存|锁影)(?:术式)?[^。！？\n]{0,14}(?:顺利完成|成功咬合|稳稳锁住|封存成功|加固完成|顺利落定)|(?:短咏唱|修正术式)[^。！？\n]{0,14}稳住[^。！？\n]{0,12}(?:导魔)?(?:纹路|银丝|银色丝线|银线|封存)|(?:亲手|注入[^。！？\n]{0,14}魔力[^。！？\n]{0,18})?点亮[^。！？\n]{0,18}(?:看看|查看|重看)?(?:刚才的?)?(?:成片|刚才拍下|并肩|画面|影像|留影)/;
    const capturedRe = /(?:成功触发拍下|拍下画面|触发拍摄|捕获[^。！？\n]{0,10}(?:画面|影像|光影))|(?:影像|画面|光影|银色丝线)[^。！？\n]{0,18}(?:暂时浮在|仅浮在|浮在|流转在)[^。！？\n]{0,14}(?:晶片|晶面|晶石|魔力膜)|(?:晶片|晶石)(?:中心)?[^。！？\n]{0,14}(?:迸出|闪过|亮起)[^。！？\n]{0,12}白光|白光一闪[^。！？\n]{0,20}敛入晶/;

    const sentences = visible.split(/[。！？!?；;\r\n]+/);
    let running = '';
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i].replace(counterTailRe, '').trim();
      if (!s || qRe.test(s) || unrealPreRe.test(s) || unrealSufRe.test(s)) continue;
      if (pausedRe.test(s)) { if (running !== 'sealed') running = ''; }
      else if (projDismissRe.test(s)) continue;
      else if (failedRe.test(s)) { if (hardFailRe.test(s) || running !== 'sealed') running = 'failed'; }
      else if (!negSealRe.test(s) && sealedRe.test(s)) running = 'sealed';
      else if (!negSealRe.test(s) && !negShotRe.test(s) && capturedRe.test(s)) { if (running !== 'sealed') running = 'captured'; }
    }
    return running;
  }

  function _parseStoryMilestones(raw) {
    const withoutThought = _stripHiddenThoughts(raw);
    const visible = withoutThought
      .replace(/\x3c!--[\s\S]*?(?:--\x3e|$)/g, ' ')
      .replace(META_BLOCK_RE, ' ')
      .replace(PROSE_FENCE_UNWRAP_RE, '$1');
    const crystalOutcome = _detectProseCrystalOutcome(visible);
    const crystalSealed = crystalOutcome === 'sealed';
    const namedSpell = /阿格莉式自主留影术/.test(visible);
    let watchState = '';
    const watchMatch = /怀表[：:]\s*(走针平稳|表壳微温|指针卡停|指针卡顿)/.exec(withoutThought);
    if (watchMatch) watchState = watchMatch[1];
    return { crystalOutcome: crystalOutcome, crystalSealed: crystalSealed, namedSpell: namedSpell, watchState: watchState };
  }

  /**
   * 单楼只读快照提取（纯函数，不改外部状态，玩家输入楼层跳过自动推断防假想句误触发）
   * @param {string} rawText
   * @param {boolean} isUser
   * @param {function(string):string} speakerCodeOf
   * @returns {Object}
   */
  function parseFloorSnapshot(rawText, isUser, speakerCodeOf) {
    if (isUser || !rawText) {
      return {
        dayIndex: 0, climateZone: '', dateText: '', subPlace: '',
        weather: null, headerWeather: '', memory: null,
        crystalSealed: false, namedSpell: false, watchState: ''
      };
    }
    const head = _parseHeaderMeta(rawText);
    const weather = _parseWeatherBlock(rawText);
    const memory = _parseMemoryTag(rawText, speakerCodeOf);
    const mile = _parseStoryMilestones(rawText);
    return {
      dayIndex: head.dayIndex,
      climateZone: head.climateZone,
      dateText: head.dateText,
      subPlace: head.subPlace,
      weather: weather,
      headerWeather: head.headerWeather,
      memory: memory,
      crystalOutcome: mile.crystalOutcome || '',
      crystalSealed: mile.crystalSealed,
      namedSpell: mile.namedSpell,
      watchState: mile.watchState
    };
  }

  function _mergeHostMemoryTable(accProfiles, accBonds, accItems, memTable, speakerCodeOf) {
    if (!memTable || typeof memTable !== 'object') return '';
    let tablePlot = '';
    const plots = Array.isArray(memTable.plot_summary) ? memTable.plot_summary : [];
    for (let i = 0; i < plots.length; i++) {
      const v = plots[i] && plots[i].values;
      if (v && (v['#主线'] || v['主线'])) tablePlot = String(v['#主线'] || v['主线']).trim();
    }
    const profRows = Array.isArray(memTable.character_profile) ? memTable.character_profile : [];
    for (let j = 0; j < profRows.length; j++) {
      const pv = profRows[j] && profRows[j].values;
      if (!pv || !pv['角色名']) continue;
      const code = _resolveTargetCode(pv['角色名'], speakerCodeOf);
      const todos = String(pv['#待办事项'] || pv['待办事项'] || pv['约定'] || '')
        .split(/[;；]/).map(_cleanTodoItem).filter(Boolean);
      accProfiles[code] = Object.assign(accProfiles[code] || {}, {
        location: pv['当前位置'] || (accProfiles[code] && accProfiles[code].location) || '',
        phys: pv['生理'] || (accProfiles[code] && accProfiles[code].phys) || '',
        outfit: pv['着装'] ? String(pv['着装']).replace(/\s*\/\s*/g, '、') : ((accProfiles[code] && accProfiles[code].outfit) || ''),
        todos: todos.length ? todos : ((accProfiles[code] && accProfiles[code].todos) || [])
      });
    }
    const statRows = Array.isArray(memTable.character_status) ? memTable.character_status : [];
    for (let k = 0; k < statRows.length; k++) {
      const sv = statRows[k] && statRows[k].values;
      if (!sv || !sv['角色名']) continue;
      const code = _resolveTargetCode(sv['角色名'], speakerCodeOf);
      const num = scoreOf(sv['好感度']);
      if (code !== 'self' && num !== null) accBonds[code] = Math.round(num);
    }
    const itemRows = Array.isArray(memTable.item_tracking) ? memTable.item_tracking : [];
    for (let m = 0; m < itemRows.length; m++) {
      const iv = itemRows[m] && itemRows[m].values;
      if (!iv || !iv['物品名称']) continue;
      accItems.push({
        name: String(iv['物品名称']).trim(),
        desc: String(iv['物品描述'] || '').trim(),
        location: String(iv['物品位置'] || '').trim(),
        holder: String(iv['持有者'] || '').trim(),
        state: String(iv['状态'] || '').trim(),
        note: String(iv['备注'] || '').trim()
      });
    }
    return tablePlot;
  }

  function _applyCrystalAuthorityToCard(card, crystalState, mvuCrystalStatus) {
    const eff = mvuCrystalStatus || crystalState;
    if (eff === 'failed') {
      card.state = '试拍未成';
      card.desc = '本轮延时留影未能成功定格画面，需重新调整导魔回路或另取练习晶片再试。';
      return;
    }
    if (eff === 'captured') {
      card.state = '已显影待封存';
      card.desc = '晶片表层已捕获倒数显影的魔力光影，需尽快施展封存术式以免画面散逸。';
      return;
    }
    if (eff === 'sealed') {
      if (mvuCrystalStatus === 'sealed' || !card.state || /^(?:完好|调试中|正常)$/.test(card.state)) {
        card.state = '已封存留影';
      }
      if (mvuCrystalStatus === 'sealed' || !card.desc || card.desc === DEFAULT_ITEMS[0].desc) {
        card.desc = '已成功封存霜叶谷雪地中的延时留影画面，注入微弱魔力即可点亮重看。';
      }
    }
  }

  const R1_ONLY_ITEM_RE = /留影(?:冰)?晶(?:片|石)|留影水晶|法术笔记|共同旅行钱袋|北境防寒行装|防寒行装|红晶石.*法杖|阔刃重剑|冒险者|导魔冰晶/;

  function _normalizeMvuItem(it, idx) {
    if (typeof it === 'string') {
      const nm = it.trim();
      return nm ? { key: 'mvu_' + idx, name: nm, kind: '随身', holder: '', state: '随身', desc: '' } : null;
    }
    if (!it || typeof it !== 'object') return null;
    const nm = String(it.name || '').trim();
    if (!nm) return null;
    return {
      key: String(it.key || ('mvu_' + idx)),
      name: nm,
      kind: String(it.kind || it.state || '随身'),
      holder: String(it.holder || '').replace(/^阿格莉·/, ''),
      state: String(it.state || '随身'),
      desc: String(it.desc || it.note || '')
    };
  }

  function _mergeOneItemIntoList(list, item, isR2, keyPrefix, idx) {
    if (!item || !item.name) return;
    if (isR2 && R1_ONLY_ITEM_RE.test(item.name)) return;
    const cleanHolder = item.holder ? item.holder.replace(/^阿格莉·/, '') : '';
    const descParts = [];
    if (item.desc) descParts.push(item.desc);
    if (item.location && (!cleanHolder || item.location.indexOf(cleanHolder) < 0)) {
      descParts.push('位置：' + item.location.replace(/^阿格莉·/, ''));
    }
    const mergedDesc = descParts.join('　');
    if (!isR2 && /留影(?:冰)?晶(?:片|石)|留影水晶/.test(item.name) && list[0] && list[0].key === 'crystal') {
      list[0].name = item.name;
      if (cleanHolder) list[0].holder = cleanHolder;
      if (item.state) list[0].state = item.state;
      if (mergedDesc) list[0].desc = mergedDesc;
      return;
    }
    if (/怀表/.test(item.name)) {
      const wCard = list.find(function (x) { return x.key === 'watch'; });
      if (wCard) {
        if (cleanHolder) wCard.holder = cleanHolder;
        if (item.state) wCard.state = item.state;
        if (mergedDesc) wCard.desc = mergedDesc;
      }
      return;
    }
    const existIdx = list.findIndex(function (x) { return x.name === item.name || (item.key && x.key === item.key); });
    if (existIdx >= 0) {
      const prev = list[existIdx];
      list[existIdx] = {
        key: prev.key || item.key || (keyPrefix + idx),
        name: item.name,
        kind: item.kind || prev.kind || '物件',
        holder: cleanHolder || prev.holder || '',
        state: item.state || prev.state || '',
        desc: mergedDesc || prev.desc || ''
      };
    } else {
      list.push({
        key: item.key || (keyPrefix + idx),
        name: item.name,
        kind: item.kind || item.state || '物件',
        holder: cleanHolder,
        state: item.state || '',
        desc: mergedDesc || item.note || (isR2 ? '随身记录在册的日常物件。' : '旅途中记录在册的随身物件。')
      });
    }
  }

  function _buildMergedItems(rawItems, crystalState, mvuCrystalStatus, watchState, moneyText, mvuItems, realm, assets) {
    const isR2 = realm === 'r2';
    let list;
    if (isR2) {
      const sealedBase = (assets && typeof assets.defaultItems === 'function') ? assets.defaultItems() : null;
      list = (Array.isArray(sealedBase) && sealedBase.length)
        ? sealedBase.map(function (base) { return Object.assign({}, base); })
        : [{ key: 'watch', name: '旧黄铜怀表', kind: '随身', holder: '妮丝', state: watchState || '走针平稳', desc: '表盖右下缘留有一道月牙形旧磕痕。' }];
      for (let bi = 0; bi < list.length; bi++) {
        if (list[bi].key === 'watch') list[bi].state = watchState || list[bi].state || '走针平稳';
        if (list[bi].key === 'purse' && moneyText) list[bi].state = moneyText;
      }
    } else {
      list = DEFAULT_ITEMS.map(function (base) { return Object.assign({}, base); });
      list[1].state = watchState || '走针平稳';
      list[3].state = moneyText || '12 金 00 银';
    }

    const baseLen = list.length;
    for (let i = 0; i < rawItems.length; i++) {
      _mergeOneItemIntoList(list, rawItems[i], isR2, isR2 ? 'dyn_r2_' : 'dyn_', i);
    }
    if (Array.isArray(mvuItems) && mvuItems.length) {
      for (let mi = 0; mi < mvuItems.length; mi++) {
        const norm = _normalizeMvuItem(mvuItems[mi], mi);
        if (norm) _mergeOneItemIntoList(list, norm, isR2, 'mvu_', mi);
      }
    }
    if (!isR2 && baseLen > 0) {
      _applyCrystalAuthorityToCard(list[0], crystalState, mvuCrystalStatus);
    }
    return list;
  }

  /**
   * 遵循 D74 双游标规则聚合状态快照：
   * - readIdx（当前视口阅读楼层）：决定日期、天气、具体子地点与当段现场处境；
   * - revealedIdx（本档已读到过的最远有效楼层）：决定好感度、衣装、身心状态、随身物品、待办约定与已公开记录。
   */
  function aggregateTimelineState(opts) {
    const floorSnaps = Array.isArray(opts.floorSnaps) ? opts.floorSnaps : [];
    const maxIdx = Math.max(0, floorSnaps.length - 1);
    const readIdx = Math.max(0, Math.min(maxIdx, Number(opts.readIdx) || 0));
    const hasExplicitRev = opts.revealedIdx !== undefined && opts.revealedIdx !== null;
    // 允许显式传入小于 readIdx 的 revealedIdx（对应玩家正读到长回复前半段、尚未抵达末段揭示区的状态）
    const revIdx = hasExplicitRev
      ? Math.max(0, Math.min(maxIdx, Number(opts.revealedIdx) || 0))
      : readIdx;
    const sceneObj = opts.sceneObj || { place: '霜叶谷', period: '初雪', label: '初雪上午', weather: '初雪微风', activity: '', todo: '' };
    const assets = opts.assets;
    const realm = opts.realm || (assets && typeof assets.getActiveRealm === 'function' ? assets.getActiveRealm() : 'r1');
    const mvu = opts.mvu || {};
    const mvuRead = opts.mvuRead || (readIdx <= revIdx ? mvu : {});
    const moneyText = opts.moneyText !== undefined ? opts.moneyText : (realm === 'r2' ? '' : '12 金 00 银');

    // 1. 现场时空层（顶部状态头截至 readIdx；写在楼末 <Memory> 中的全楼情节摘要仅在 i <= revIdx 已读完该楼时采用）
    let dateText = '';
    let dayIndex = 0;
    let climateZone = '';
    let weatherObj = null;
    let headerWeather = '';
    let readPlot = '';
    for (let i = 0; i <= readIdx && i < floorSnaps.length; i++) {
      const s = floorSnaps[i];
      if (!s) continue;
      if (s.dateText) dateText = s.dateText;
      if (s.dayIndex) dayIndex = s.dayIndex;
      if (s.climateZone) climateZone = s.climateZone;
      if (s.weather) weatherObj = s.weather;
      if (s.headerWeather) headerWeather = s.headerWeather;
      if (i <= revIdx && s.memory && s.memory.plotSummary) readPlot = s.memory.plotSummary;
    }
    const curFloor = floorSnaps[readIdx] || {};
    const subPlace = curFloor.subPlace || '';
    const weatherNow = (weatherObj && weatherObj.now) || curFloor.headerWeather || headerWeather || sceneObj.weather || sceneObj.period;

    // 2. 持续养成与持有层（截至 revIdx；宿主全局记忆表代表整档尾楼，仅在已读达全档末楼时合并防提前泄密）
    const accProfiles = Object.create(null);
    const readProfiles = Object.create(null);
    const accBonds = Object.create(null);
    const agreedAt = mutualIndex(opts.sources || [], revIdx, mvu.bondEvents, assets, opts.playerName || mvu.userName || '');
    let laterBond = null;
    const accItems = [];
    let proseCrystalState = '';
    let crystalSealed = false;
    let namedSpell = false;
    let watchState = '走针平稳';

    const effectiveMemTable = revIdx >= maxIdx ? opts.memTable : null;
    const hostPlot = _mergeHostMemoryTable(accProfiles, accBonds, accItems, effectiveMemTable, assets ? assets.speakerCodeOf : null);
    for (let j = 0; j <= revIdx && j < floorSnaps.length; j++) {
      const f = floorSnaps[j];
      if (!f) continue;
      if (f.crystalOutcome && proseCrystalState !== 'sealed') proseCrystalState = f.crystalOutcome;
      if (f.crystalSealed) { crystalSealed = true; proseCrystalState = 'sealed'; }
      if (f.namedSpell) namedSpell = true;
      if (f.watchState) watchState = f.watchState;
      if (f.memory) {
        for (const pKey in f.memory.profiles) {
          const incoming = f.memory.profiles[pKey];
          const prev = accProfiles[pKey] || {};
          accProfiles[pKey] = {
            location: incoming.location || prev.location || '',
            phys: incoming.phys || prev.phys || '',
            outfit: incoming.outfit || prev.outfit || '',
            todos: (incoming.todos && incoming.todos.length) ? incoming.todos : (prev.todos || [])
          };
          if (j <= readIdx) {
            const rPrev = readProfiles[pKey] || {};
            readProfiles[pKey] = {
              location: incoming.location || rPrev.location || '',
              phys: incoming.phys || rPrev.phys || '',
              outfit: incoming.outfit || rPrev.outfit || ''
            };
          }
        }
        for (const bKey in f.memory.bonds) accBonds[bKey] = f.memory.bonds[bKey];
        if (agreedAt >= 0 && j > agreedAt && scoreOf(f.memory.bonds?.c1) !== null) {
          laterBond = scoreOf(f.memory.bonds.c1);
        }
        if (Array.isArray(f.memory.items)) {
          for (let itIdx = 0; itIdx < f.memory.items.length; itIdx++) {
            const it = f.memory.items[itIdx];
            accItems.push(it);
            if (it && /留影(?:冰)?晶(?:片|石)|留影水晶/.test(it.name || '') && /(?:已|成功|顺利)封存/.test((it.state || '') + (it.desc || '')) && proseCrystalState !== 'captured') {
              crystalSealed = true;
              proseCrystalState = 'sealed';
            }
          }
        }
      }
    }

    const rawCrystalObj = (mvu.crystal && typeof mvu.crystal === 'object') ? mvu.crystal : null;
    const crystalAtValid = !rawCrystalObj || !Number.isInteger(rawCrystalObj.at) || rawCrystalObj.at < 0 || rawCrystalObj.at <= revIdx;
    const mvuCrystalStatus = (rawCrystalObj && crystalAtValid && typeof rawCrystalObj.status === 'string') ? rawCrystalObj.status : '';
    let crystalState = proseCrystalState || (crystalSealed ? 'sealed' : '');
    if (mvuCrystalStatus === 'sealed' || mvuCrystalStatus === 'captured' || mvuCrystalStatus === 'failed') {
      crystalState = mvuCrystalStatus;
    } else if (mvuCrystalStatus === 'pending' && rawCrystalObj && rawCrystalObj.at === -1 && !proseCrystalState) {
      crystalState = '';
    }
    crystalSealed = crystalState === 'sealed';

    const mvuBonds = mvu.bonds || mvu.affection || {};
    const mvuOutfits = mvu.outfits || {};
    const mvuVitals = mvu.vitals || {};
    const mvuRecords = mvu.records || {};
    const charStates = Object.create(null);
    const codes = assets ? assets.codes : ['c1', 'c2', 'c3', 'c4'];

    for (let c = 0; c < codes.length; c++) {
      const code = codes[c];
      const info = assets ? assets.info(code) : { name: code, initBond: 60 };
      const prof = accProfiles[code] || {};
      const rawBond = scoreOf(mvuBonds[code]) ?? scoreOf(mvuBonds[info.name]) ?? scoreOf(accBonds[code]) ?? info.initBond;
      const confirmed = code === 'c1' && agreedAt >= 0;
      let bondNum = Math.min(100, rawBond);
      if (confirmed) {
        // 确认当楼从 101 开始。此前的超额数值不累存；之后有新台账才采用新值。
        const updated = Number.isInteger(mvu.bondAt?.c1) && mvu.bondAt.c1 > agreedAt && mvu.bondAt.c1 <= revIdx;
        bondNum = (updated ? scoreOf(mvuBonds.c1 ?? mvuBonds[info.name]) : null) ?? laterBond ?? 101;
      }
      const stage = assets ? assets.stageLabel(code, bondNum) : '同行相伴';

      const physText = (prof.phys && prof.phys !== '正常') ? prof.phys : '';
      const baseVitalState = mvuVitals[code] || mvuVitals[info.name] || info.vitalState || '状态完好';
      const vitalState = physText ? (baseVitalState + ' · ' + physText) : baseVitalState;

      const recList = Array.isArray(info.initRecords) ? info.initRecords.slice() : [];
      if (code === 'c1' && namedSpell) {
        recList.push('术式命名草稿：私下将新术式定名为「阿格莉式自主留影术」，盼着日后能写进魔法学院课本。');
      }
      if (code === 'c1' && crystalSealed) {
        recList.push('霜叶谷实测手记：借高纯度天然冰晶顺利撑住离手倒数，成功封存下与哥哥同框的延时留影成片。');
      }
      const extRec = mvuRecords[code] || mvuRecords[info.name];
      if (Array.isArray(extRec)) {
        extRec.forEach(function (r) { if (r && recList.indexOf(String(r)) < 0) recList.push(String(r)); });
      } else if (typeof extRec === 'string' && extRec.trim()) {
        if (recList.indexOf(extRec.trim()) < 0) recList.push(extRec.trim());
      }

      const lastSeenMap = opts.lastSeenPlaces || {};
      const explicitLoc = prof.location ? prof.location.split('·').slice(0, 2).join('·') : '';
      const fallbackSeen = lastSeenMap[code] ? ('上次见于' + lastSeenMap[code]) : '';
      // 舞台立绘与当场衣着须随当前阅读楼层（readIdx）与所在场景变化，避免回看早期雪地楼层时被后续室内着装倒灌覆盖
      const readProf = readProfiles[code] || {};
      const mvuReadOutfits = (mvuRead && mvuRead.outfits) || {};
      const curFloorOutfit = (readIdx === revIdx)
        ? (mvuOutfits[code] || mvuOutfits[info.name] || readProf.outfit || (effectiveMemTable ? prof.outfit : ''))
        : (mvuReadOutfits[code] || mvuReadOutfits[info.name] || readProf.outfit || '');
      const sceneOutfitKey = (assets && typeof assets.resolveOutfitKey === 'function')
        ? assets.resolveOutfitKey(code, sceneObj, curFloorOutfit)
        : '';
      // 当所在场景为室内且 curFloorOutfit 仅承接自更早雪地楼层（并非本楼显式声明穿冬装）时，自动脱去雪地冬装切回常服白裙
      const curMemOutfit = (curFloor && curFloor.memory && curFloor.memory.profiles && curFloor.memory.profiles[code] && curFloor.memory.profiles[code].outfit) || '';
      const explicitHere = Boolean(mvuReadOutfits[code] || mvuReadOutfits[info.name] || (readIdx === revIdx && (mvuOutfits[code] || mvuOutfits[info.name])) || curMemOutfit);
      const outfitKey = (sceneObj && !sceneObj.outdoor && !explicitHere && sceneOutfitKey === 'winter')
        ? ''
        : sceneOutfitKey;
      const resolvedOutfit = (outfitKey === '' && !explicitHere && sceneOutfitKey === 'winter')
        ? (info.outfit || '旅途常服')
        : (curFloorOutfit
          || (outfitKey && assets && typeof assets.outfitDesc === 'function' ? assets.outfitDesc(code, outfitKey) : '')
          || info.outfit
          || '旅途常服');
      charStates[code] = {
        bond: bondNum,
        confirmed: confirmed,
        over: confirmed && bondNum > 100,
        stage: stage,
        outfitKey: outfitKey,
        outfit: resolvedOutfit,
        gear: info.gear || '',
        vitalLabel: info.vitalLabel || '身心状态',
        vitalState: vitalState,
        vitalDesc: physText ? ('当前体感：' + physText + '。' + (info.vitalDesc || '')) : (info.vitalDesc || ''),
        knownLoc: explicitLoc || fallbackSeen,
        todos: prof.todos || [],
        records: recList
      };
    }

    // 汇总当前行程与约定事项（A03 显式变更 + 自身 + 已登场同伴公开约定）
    const selfProf = accProfiles.self || {};
    const mergedTodos = [];
    if (Array.isArray(mvu.todos)) {
      mvu.todos.map(_cleanTodoItem).filter(Boolean).forEach(function (t) {
        if (mergedTodos.indexOf(t) < 0) mergedTodos.push(t);
      });
    }
    (selfProf.todos || []).forEach(function (t) { if (mergedTodos.indexOf(t) < 0) mergedTodos.push(t); });
    const revealedChars = Array.isArray(opts.revealedChars) ? opts.revealedChars : ['c1'];
    for (let r = 0; r < revealedChars.length; r++) {
      const cTodo = (charStates[revealedChars[r]] && charStates[revealedChars[r]].todos) || [];
      cTodo.forEach(function (t) { if (mergedTodos.indexOf(t) < 0) mergedTodos.push(t); });
    }
    if (!mergedTodos.length && sceneObj.todo) mergedTodos.push(sceneObj.todo);

    const items = _buildMergedItems(accItems, crystalState, mvuCrystalStatus, mvu.watchState || watchState, moneyText, mvu.items, realm, assets);
    const activityText = mvuRead.activity || readPlot || (readIdx === revIdx ? hostPlot : '') || sceneObj.activity;

    return {
      dateText: mvuRead.dateText || dateText,
      dayIndex: dayIndex,
      climateZone: climateZone,
      subPlace: mvuRead.locationText || subPlace,
      weatherNow: mvuRead.weather || weatherNow,
      weatherForecast: weatherObj,
      watchState: mvu.watchState || watchState,
      activityText: activityText,
      todos: mergedTodos.slice(0, 4),
      charStates: charStates,
      items: items
    };
  }

  return {
    bondSource: bondSource,
    stripHiddenBlocks: stripHiddenBlocks,
    extractDialogueSpeakers: extractDialogueSpeakers,
    DEFAULT_ITEMS: DEFAULT_ITEMS,
    PRICE_GUIDE: PRICE_GUIDE,
    parseFloorSnapshot: parseFloorSnapshot,
    aggregateTimelineState: aggregateTimelineState
  };
})();
