/**
 * @module      okh_ui_parse
 * @updated     2026-12-25 00:06
 * @status      active
 * @reason      接入 A03 后台留影状态（pending/captured/sealed/failed）与 D74 阅读/已揭示双游标覆盖层分离，保证回看旧楼时现场时空不串入后文状态
 * @provides    { bondSource, DEFAULT_ITEMS, PRICE_GUIDE, parseFloorSnapshot, aggregateTimelineState }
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
  const NAMED_LINE_RE = /^([^：:“"「『＂，,。！？!?；;]{1,18})[：:]\s*(?:(?:\[[^\]]{0,28}\]|【[^】]{0,28}】|（[^）]{0,28}）|\([^)]{0,28}\))\s*){0,2}(.+)$/;
  const OTHER_SUBJ_PRE_RE = /(?:^|[，,\s])(?:阿格莉·妮丝|妮丝|妮娅|伊丝娜|奥罗拉|古兰|她|少女|有人|旁人|对方)[^我你他哥哥“"「『＂]{0,16}(?:说|道|问|反问|答|喊|笑|叹|打趣|开口|低语|喃喃|写道)?[：:，,\s]*$/;
  const OTHER_SUBJ_POST_RE = /^[，,\s]*(?:阿格莉·妮丝|妮丝|妮娅|伊丝娜|奥罗拉|古兰|她|少女|有人|旁人|对方)[^我你他哥哥“"「『＂]{0,16}(?:说|道|问|反问|答|喊|笑|叹|打趣|开口|低语|喃喃)/;
  const NISE_NARR_PRE_RE = /(?:^|[，,\s])(?:阿格莉·妮丝|妮丝|妮娅)[^：:“"「『＂伊丝娜奥罗拉古兰]{0,24}(?:说|道|答|应|喊|笑|开口|低语|轻声|小声|点头)[^：:“"「『＂伊丝娜奥罗拉古兰]{0,8}[：:，,\s]*$/;

  // 只在完整宿主消息上核对。玩家可代写双方，但不能单凭玩家粘贴的标签过关。
  function scoreOf(raw) {
    if (typeof raw !== 'number' && !(typeof raw === 'string' && /^\s*\d+(?:\.\d+)?\s*$/.test(raw))) return null;
    const n = Math.round(Number(raw));
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }

  function evidenceLines(raw) {
    return String(raw || '')
      .replace(/<(wave_plan|think|thinking|memory|status_bar|wave_weather|details|pre|code)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ')
      .replace(/<\/?content\b[^>]*>/gi, '\n')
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
      .replace(/<\/content\s*>/gi, ' ')
      .replace(/<(Memory|status_bar)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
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
    return String(raw || '')
      .replace(/<(?:wave_plan|think|thinking)\b[\s\S]*?<\/(?:wave_plan|think|thinking)>/gi, ' ');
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
      .replace(/\x3c!--[\s\S]*?--\x3e/g, '\n')
      .replace(/<(?:wave_weather|Memory|status_bar)\b[\s\S]*?<\/(?:wave_weather|Memory|status_bar)>/gi, '\n')
      .slice(0, 380);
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
   * 提取 <wave_weather> 四日天气栏
   */
  function _parseWeatherBlock(raw) {
    const match = /<wave_weather>([\s\S]*?)<\/wave_weather>/i.exec(raw);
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
   * 解析消息尾部的 <Memory> 结构化台账块（主线摘要、角色档案、角色状态、物品追踪）
   */
  function _parseMemoryTag(raw, speakerCodeOf) {
    const match = /<Memory>([\s\S]*?)<\/Memory>/i.exec(raw);
    if (!match) return null;
    const inner = match[1].replace(/\x3c!--/g, '').replace(/--\x3e/g, '');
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
   * 零标签轻量里程碑感知：即便宿主未启用 <Memory> 插件，也可从已发生的客观正文同步第一幕关键法器与术式命名状态
   */
  function _parseStoryMilestones(raw) {
    const visible = _stripHiddenThoughts(raw)
      .replace(/\x3c!--[\s\S]*?--\x3e/g, ' ')
      .replace(/<(?:Memory|status_bar|wave_weather)\b[\s\S]*?<\/(?:Memory|status_bar|wave_weather)>/gi, ' ');
    const crystalSealed = /(?:成片|画面|影像|留影|银色丝线|光斑)[^。！？\n]{0,24}(?:顺利|成功|稳稳)?封存|(?:封存|加固)[^。！？\n]{0,16}(?:留影|晶片|成功)/.test(visible);
    const namedSpell = /阿格莉式自主留影术/.test(visible);
    let watchState = '';
    const watchMatch = /怀表[：:]\s*(走针平稳|表壳微温|指针卡停|指针卡顿)/.exec(raw);
    if (watchMatch) watchState = watchMatch[1];
    return { crystalSealed: crystalSealed, namedSpell: namedSpell, watchState: watchState };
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
    if (mvuCrystalStatus === 'failed') {
      card.state = '试拍未成';
      card.desc = '本轮延时留影未能成功定格画面，需重新调整导魔回路或另取练习晶片再试。';
      return;
    }
    if (mvuCrystalStatus === 'captured') {
      card.state = '已显影待封存';
      card.desc = '晶片表层已捕获倒数显影的魔力光影，需尽快施展封存术式以免画面散逸。';
      return;
    }
    if (crystalState === 'sealed') {
      if (mvuCrystalStatus === 'sealed' || !card.state || /^(?:完好|调试中|正常)$/.test(card.state)) {
        card.state = '已封存留影';
      }
      if (mvuCrystalStatus === 'sealed' || !card.desc || card.desc === DEFAULT_ITEMS[0].desc) {
        card.desc = '已成功封存霜叶谷雪地中的延时留影画面，注入微弱魔力即可点亮重看。';
      }
    }
  }

  function _buildMergedItems(rawItems, crystalState, mvuCrystalStatus, watchState, moneyText, mvuItems) {
    if (Array.isArray(mvuItems) && mvuItems.length) {
      return mvuItems.map(function (it) {
        if (typeof it === 'string') return { name: it, kind: '随身', holder: '', state: '', desc: '' };
        return {
          name: it.name || '随身物件',
          kind: it.kind || it.state || '随身',
          holder: it.holder || '',
          state: it.state || '',
          desc: it.desc || ''
        };
      });
    }

    const list = DEFAULT_ITEMS.map(function (base) { return Object.assign({}, base); });
    list[1].state = watchState || '走针平稳';
    list[3].state = moneyText || '12 金 00 银';

    for (let i = 0; i < rawItems.length; i++) {
      const cur = rawItems[i];
      if (!cur || !cur.name) continue;
      const cleanHolder = cur.holder ? cur.holder.replace(/^阿格莉·/, '') : '';
      const descParts = [];
      if (cur.desc) descParts.push(cur.desc);
      if (cur.location && (!cleanHolder || cur.location.indexOf(cleanHolder) < 0)) {
        descParts.push('位置：' + cur.location.replace(/^阿格莉·/, ''));
      }
      const mergedDesc = descParts.join('　');

      // 若是延时留影晶片的同物异名条目，直接升级基准晶片卡而不重复占两格
      if (/留影晶片|留影水晶/.test(cur.name)) {
        list[0].name = cur.name;
        if (cleanHolder) list[0].holder = cleanHolder;
        if (cur.state) list[0].state = cur.state;
        if (mergedDesc) list[0].desc = mergedDesc;
        continue;
      }
      if (/怀表/.test(cur.name)) {
        if (cleanHolder) list[1].holder = cleanHolder;
        if (cur.state) list[1].state = cur.state;
        if (mergedDesc) list[1].desc = mergedDesc;
        continue;
      }
      const existIdx = list.findIndex(function (x) { return x.name === cur.name; });
      const entry = {
        key: 'dyn_' + i,
        name: cur.name,
        kind: cur.state || '物件',
        holder: cleanHolder,
        state: cur.state || '',
        desc: mergedDesc || cur.note || '旅途中记录在册的随身物件。'
      };
      if (existIdx >= 0) {
        list[existIdx] = entry;
      } else {
        list.push(entry);
      }
    }
    _applyCrystalAuthorityToCard(list[0], crystalState, mvuCrystalStatus);
    return list;
  }

  /**
   * 遵循 D74 双游标规则聚合状态快照：
   * - readIdx（当前视口阅读楼层）：决定日期、天气、具体子地点与当段现场处境；
   * - revealedIdx（本档已读到过的最远有效楼层）：决定好感度、衣装、身心状态、随身物品、待办约定与已公开记录。
   */
  function aggregateTimelineState(opts) {
    const floorSnaps = Array.isArray(opts.floorSnaps) ? opts.floorSnaps : [];
    const maxIdx = floorSnaps.length - 1;
    const readIdx = Math.max(0, Math.min(maxIdx, Number(opts.readIdx) || 0));
    const revIdx = Math.max(readIdx, Math.min(maxIdx, Number(opts.revealedIdx) || 0));
    const sceneObj = opts.sceneObj || { place: '霜叶谷', period: '初雪', label: '初雪上午', weather: '初雪微风', activity: '', todo: '' };
    const assets = opts.assets;
    const mvu = opts.mvu || {};
    const mvuRead = opts.mvuRead || (readIdx === revIdx ? mvu : {});
    const moneyText = opts.moneyText || '12 金 00 银';

    // 1. 现场时空层（截至 readIdx）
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
      if (s.memory && s.memory.plotSummary) readPlot = s.memory.plotSummary;
    }
    const curFloor = floorSnaps[readIdx] || {};
    const subPlace = curFloor.subPlace || '';
    const weatherNow = (weatherObj && weatherObj.now) || curFloor.headerWeather || headerWeather || sceneObj.weather || sceneObj.period;

    // 2. 持续养成与持有层（截至 revIdx）
    const accProfiles = Object.create(null);
    const accBonds = Object.create(null);
    const agreedAt = mutualIndex(opts.sources || [], revIdx, mvu.bondEvents, assets, opts.playerName || mvu.userName || '');
    let laterBond = null;
    const accItems = [];
    let crystalSealed = false;
    let namedSpell = false;
    let watchState = '走针平稳';

    const hostPlot = _mergeHostMemoryTable(accProfiles, accBonds, accItems, opts.memTable, assets ? assets.speakerCodeOf : null);
    for (let j = 0; j <= revIdx && j < floorSnaps.length; j++) {
      const f = floorSnaps[j];
      if (!f) continue;
      if (f.crystalSealed) crystalSealed = true;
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
        }
        for (const bKey in f.memory.bonds) accBonds[bKey] = f.memory.bonds[bKey];
        if (agreedAt >= 0 && j > agreedAt && scoreOf(f.memory.bonds?.c1) !== null) {
          laterBond = scoreOf(f.memory.bonds.c1);
        }
        if (Array.isArray(f.memory.items)) {
          for (let itIdx = 0; itIdx < f.memory.items.length; itIdx++) {
            const it = f.memory.items[itIdx];
            accItems.push(it);
            if (it && /留影晶片|留影水晶/.test(it.name || '') && /封存/.test((it.state || '') + (it.desc || ''))) {
              crystalSealed = true;
            }
          }
        }
      }
    }

    const rawCrystalObj = (mvu.crystal && typeof mvu.crystal === 'object') ? mvu.crystal : null;
    const crystalAtValid = !rawCrystalObj || !Number.isInteger(rawCrystalObj.at) || rawCrystalObj.at < 0 || rawCrystalObj.at <= revIdx;
    const mvuCrystalStatus = (rawCrystalObj && crystalAtValid && typeof rawCrystalObj.status === 'string') ? rawCrystalObj.status : '';
    let crystalState = crystalSealed ? 'sealed' : '';
    if (mvuCrystalStatus === 'sealed' || mvuCrystalStatus === 'captured' || mvuCrystalStatus === 'failed') {
      crystalState = mvuCrystalStatus;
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
      charStates[code] = {
        bond: bondNum,
        confirmed: confirmed,
        over: confirmed && bondNum > 100,
        stage: stage,
        outfit: mvuOutfits[code] || mvuOutfits[info.name] || prof.outfit || info.outfit || '旅途常服',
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

    const items = _buildMergedItems(accItems, crystalState, mvuCrystalStatus, mvu.watchState || watchState, moneyText, mvu.items);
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
    DEFAULT_ITEMS: DEFAULT_ITEMS,
    PRICE_GUIDE: PRICE_GUIDE,
    parseFloorSnapshot: parseFloorSnapshot,
    aggregateTimelineState: aggregateTimelineState
  };
})();
