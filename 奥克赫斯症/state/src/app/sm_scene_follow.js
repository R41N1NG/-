/**
 * @module      sm_scene_follow
 * @updated     2026-12-26 18:15
 * @status      active
 * @reason      通用无预设绑定正文提取（stripVisible）、跨楼在场角色识别（matchCast）及三则分段试演自然转述加固
 * @deps        none
 * @provides    { pick, stripVisible, matchCast, recentVisibleReplies }
 */
(function (root) {
  'use strict';
  const NS = root.OKH_SM || (root.OKH_SM = {});
  const CUTAWAY_BLOCK_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const HTML_COMMENT_RE = /\x3c!--[\s\S]*?(?:--\x3e|$)/g;
  const NON_PROSE_TAG_RE = /<(think|thinking|thought|reasoning|analysis|scratchpad|plan|details|pre|code|summary|style|script|Memory|UpdateVariable|JSONPatch|status_bar|okh_[a-z0-9_-]*|[a-z0-9_-]+_(?:plan|thinking|thought|reasoning|weather|status|bar|meta|hud|clock|debug|note|notes))\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
  const WRAPPER_TAG_RE = /<\/?[a-zA-Z][a-zA-Z0-9_-]*(?:\s[^>]*)?>/g;
  const TITLE_SUFFIX = '(?:(?![说道问答喊叫喝笑叹骂吼斥劝喃想写看听盯望瞧瞥走跑停站坐蹲拿递翻低抬转偏歪摇点眨皱抿轻小微微又也才刚却正还就都把被向朝对跟和与给在从到往来去])[\\u4e00-\\u9fff]{1,3})?';
  const OPEN = {
    e125: /木蛙|玩具蛙/,
    e29: /桌.{0,10}下.{0,20}(?:十指相扣|牵|握|扣|勾|拉)|桌.{0,10}下.{0,16}手.{0,8}(?:牵|握|扣|拉|交叠)/,
    e01: /蝴蝶结|发带|系.{0,4}带子/
  };
  const STOP = /不看了|不用了|放弃|走吧|换个话题|回房|赶路|离开|别闹|算了|不玩|别看|跳过|先走|不等|走人|改天|不感兴趣|不舒服|正事|快走|救命|别说了|到此为止/;
  const DIRECT_SHORT = /^(?:继续|然后呢|好呀|好啊|好|行|行啊|嗯|你说|接着看|再看看|等一等|再等一会儿)[。！？…!?]*$/;
  const DIRECT_HEAD = /^(?:好呀|好啊|好|行|嗯|继续|我也|我在旁边|我就在旁边)/;
  const OUTER_REJECT = /没|未|不|别|如果|要是|心想|心里|暗想|腹诽|想说|假装|要不要|据说|说过|听说|转述|她说|他说|默念|暗自|心中|想着|听见|故意说反话|我想|我觉得他/;
  const PRAISE_WORD = /了不起|厉害|聪明|出色|天才|了不得|最棒|骄傲|真棒|最好的|得意|最有本事/;
  const PRAISE_PHRASE = /(?:妮丝|妹妹)(?:真是|可真|可|最|特别|真的|非常|很|真|太|是个|是我的|是|真是个|一直都是)?(?:了不起|厉害|聪明|出色|天才|了不得|最棒|骄傲|真棒|最好的|得意|最有本事)(?:了|的)?/;
  const PRAISE_REV = /(?:最|真|可真|很|特别)?(?:了不起|厉害|聪明|出色|天才|了不得|最棒|骄傲|真棒|最好的|得意|最有本事)(?:的)?(?:小)?(?:妮丝|妹妹)/;
  const DEPART_WHO = /路人|那人|客人|摊主|问话的人|学徒|对方|客商/;
  const DEPART_VERB = /走远|走开|告辞|离去|离开了|转身走了|转身离开|汇入人群|消失在人流|走出了/;
  const DEPART_NEG = /没走|没离开|没有走|未走|还在|尚未|并未|没有离开|还没|等.{0,6}走远/;

  function stripVisible(raw, maxLen) {
    let s = String(raw || '');
    if (!s) return '';
    s = s.replace(CUTAWAY_BLOCK_RE, '\n').replace(HTML_COMMENT_RE, '\n');
    s = s.replace(NON_PROSE_TAG_RE, '\n').replace(WRAPPER_TAG_RE, '');
    s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return (typeof maxLen === 'number' && maxLen > 0 && s.length > maxLen) ? s.slice(-maxLen) : s;
  }

  function matchCast(rule, route, visiblePool, userText) {
    if (Array.isArray(route.present)) return rule.actors.every(function (id) { return route.present.indexOf(id) >= 0; });
    const text = String(userText || '').trim(), pool = String(visiblePool || '');
    const aliases = { c1: '妮丝', c2: '伊丝娜', c3: '奥罗拉', c4: rule.realm === 'r1' ? '古兰|师傅|母亲' : '古兰|老师|教授' };
    return rule.actors.every(function (id) {
      const who = '(?:' + aliases[id] + ')';
      const askRe = new RegExp('^(?:[“「"\'\\s]*)' + who + TITLE_SUFFIX + '[，,！!、：:]');
      const spkRe = new RegExp('(?:^|\\n)[ \\t]*(?:\\*{1,2}|__)?' + who + TITLE_SUFFIX + '(?:\\*{1,2}|__)?(?:\\s*[\\[【][^\\]】\\r\\n]{1,12}[\\]】])?(?:\\*{1,2}|__)?\\s*[：:]');
      return askRe.test(text) || spkRe.test(pool);
    });
  }

  function isDirect(user) {
    if (DIRECT_SHORT.test(user)) return true;
    return user.length <= 24 && DIRECT_HEAD.test(user) && !STOP.test(user);
  }

  function visible(m, maxLen) {
    if (!m || m.audience === 'reader_only') return '';
    return stripVisible(m.content, maxLen === undefined ? 1300 : maxLen);
  }

  function recentVisibleReplies(history, limit) {
    const out = [];
    if (!Array.isArray(history)) return '';
    for (let i = history.length - 1; i >= 0 && out.length < limit; i--) {
      const h = history[i];
      if (h && h.role === 'assistant' && h.audience !== 'reader_only') {
        const v = stripVisible(h.content);
        if (v) out.unshift(v);
      }
    }
    return out.join('\n');
  }

  function start(history) {
    for (let i = history.length - 3; i >= Math.max(0, history.length - 13); i -= 2) {
      const u = history[i], a = history[i + 1];
      if (u.role !== 'user' || a.role !== 'assistant') return -1;
      if (!u.offer || /^follow_/.test(u.phase)) continue;
      if (!Object.prototype.hasOwnProperty.call(OPEN, u.offer)) return -1;
      return OPEN[u.offer].test(visible(a)) ? i : -1;
    }
    return -1;
  }

  function resolveSpec(catalog, st, history, input) {
    const tail = history[history.length - 1];
    if (!tail || tail.role !== 'user' || input !== tail.content) return null;
    const begin = start(history);
    if (begin < 0) return null;
    const spec = catalog.find(function (v) { return v.id === history[begin].offer; });
    if (!spec?.follow || !new RegExp(spec.cue.place).test(st.locationText)) return null;
    return { begin: begin, spec: spec };
  }

  function pick(catalog, st, history, input) {
    const found = resolveSpec(catalog, st, history, input);
    if (!found) return null;
    const ctx = { id: found.spec.id, users: [], replies: [], castLines: [], phases: [], quote: '' };
    const step = { e125: frog, e29: hotel, e01: inventor }[found.spec.id];
    for (let i = found.begin + 2; i < history.length; i += 2) {
      const fullReply = visible(history[i - 1], 0), line = fullReply.slice(-1300), user = visible(history[i]);
      if (!line || !user || STOP.test(user)) return null;
      ctx.replies.push(line);
      ctx.castLines.push(fullReply);
      ctx.users.push(user);
      const key = step(ctx, line, user);
      if (!key) return null;
      if (i === history.length - 1) return makeTurn(found.spec, ctx, key);
      if (history[i].phase && history[i].phase !== 'follow_' + key) return null;
      ctx.phases.push(key);
    }
    return null;
  }

  function makeTurn(spec, ctx, key) {
    const brief = spec.follow[key] || '';
    return {
      spec: spec, visible: ctx.castLines.join('\n'), phase: 'follow_' + key,
      brief: brief.replace('{quote}', function () { return ctx.quote; })
    };
  }

  function evalStallSentence(s, prev) {
    const own = /(?:摊主|老板|小贩|摊贩)/.exec(s);
    if (!own) return prev;
    if (/[吗？?][”」"'\s]*$/.test(s) || /(?:要是|如果|只要|能否|假如|能不能|行不行|可不可以).{0,14}(?:点头|同意|答应|借给|递给)/.test(s)) return 'hold';
    let dec = prev;
    const clauses = s.slice(own.index).split(/[，,；;]+/);
    for (let j = 0; j < clauses.length; j++) {
      const c = clauses[j];
      if (/(?:没|未|不|等).{0,6}(?:点头|同意|答应|借给|递给|递过|交给)/.test(c)) dec = 'hold';
      else if (/(?:摇.{0,2}头|拒绝|不借|不肯|不行|谢绝)/.test(c)) dec = 'declined';
      else if (/(?:点[了点]*头|颔首|答应|同意|推过|塞给|递给|借给|递过|交给|拿去玩|把.{1,20}(?:递|推|塞|交|借))/.test(c)) dec = 'play';
    }
    return dec;
  }

  function evalStallDecision(line) {
    const norm = line.replace(/忍不住|不禁|不由得|止不住/g, '');
    const sents = norm.match(/[^。！？!?\r\n]+[。！？!?]?/g) || [];
    let dec = 'hold';
    for (let i = 0; i < sents.length; i++) dec = evalStallSentence(sents[i].trim(), dec);
    return dec;
  }

  function frog(ctx, line, user) {
    if (/蛙.{0,8}鞠躬|派我来向您|隔壁的客人|玩具.{0,5}还给|伊丝娜走了/.test(line)) return '';
    if (ctx.phases.includes('play')) return frogJoke(ctx, line, user);
    if (ctx.phases.includes('declined')) return '';
    if (!/借|摊主|老板|木蛙|哨子|招揽|玩具|同意|答应|能玩|可以|看看她们|点头/.test(user) && !isDirect(user)) return '';
    return evalStallDecision(line);
  }

  function frogJoke(ctx, line, user) {
    if (ctx.phases.some(function (v) { return v === 'paid' || v === 'guest'; })) return '';
    if (!/木蛙|蛙嘴|蛙开口|旅店老板.{0,8}(?:腔调|声音|口吻)|(?:掌柜|老板).{0,6}腔调/.test(line)) return '';
    if (/还没开口|没出声|没吹响|尚未开口|还在准备/.test(line)) return 'hold';
    if (!/木蛙|小蛙|老板|掌柜|先生|房钱|房费|住宿费|房账|住店的账|结清|付过|我吗|什么事|叫我|凑近|蹲下|走近|靠近|上前|留步|停步|回头|笑/.test(user) && !isDirect(user)) return '';
    const billRe = /房费|房钱|住宿费|住店的账|房账|店账|结清了?账|账.{0,4}(?:付|结)/;
    const paidRe = /(?:房钱|房费|住宿费|住店的账|房账|店账|账)(?:我)?(?:早就|已经|刚才|早|都)?(?:付过|结过|交过|结清|付清|结了|付了)|(?:我|我们)(?:已经|早就|早)?(?:付过|结过|交过|结清了?|付清了?|付了|结了)(?:房钱|房费|住宿费|住店的账|房账|账)/;
    const said = ctx.users.filter(function (u) { return billRe.test(u); }).pop() || '';
    return paidRe.test(said) && !/没|未|假如|要是|如果|吗|[?？]/.test(said) ? 'paid' : 'guest';
  }

  function hotel(ctx, line, user) {
    if (/爹.{0,3}娘|不认识你们|每年.{0,6}(?:初遇|相识)|两人走远|已经离店/.test(line)) return '';
    if (!/他们|那两|邻桌|夫妻|恋人|情侣|私奔|我押|赌|各付|各算|猜|结账|认识|观察|看下去|再看|再等|留下|门口|盯着/.test(user) && !isDirect(user)) return '';
    if (!ctx.phases.includes('wait')) return 'wait';
    if (ctx.phases.includes('reveal')) return '';
    if (/没结账|还没付|尚未结账|没有分开|还没走|并未结账/.test(line)) return 'hold';
    if (!/各自.{0,10}(?:付|结|掏|买单)|各算各|各掏各|各付各|分开.{0,10}(?:结|付|找|买单)|一前一后.{0,10}(?:结|付|买单)|分别.{0,10}(?:结|付|买单)|押哪边|打个赌|你猜|猜猜|早认识.{0,8}才认识/.test(line)) return '';
    return 'reveal';
  }

  function extractQuoteCandidate(user) {
    const qm = /[“「"]([^”」"]{2,64})[”」"]/.exec(user);
    if (qm) {
      const outer = user.slice(0, qm.index) + ' ' + user.slice(qm.index + qm[0].length);
      if (OUTER_REJECT.test(outer.replace(/了不起|了不得/g, ''))) return '';
      return qm[1].trim();
    }
    const clean = user.replace(/了不起|了不得/g, '');
    if (OUTER_REJECT.test(clean) || /[?？]/.test(clean)) return '';
    return user.trim();
  }

  // 只取玩家本人说过的短语，不拼接整段输入，也不从角色台词捡称赞。
  function praise(user) {
    const quote = extractQuoteCandidate(user);
    if (!quote || /[?？]/.test(quote)) return '';
    if (/(?:没夸|不夸|不厉害|不聪明|不算|不算出色|不优秀|没本事|假装|故意说反话|如果|要是)/.test(quote.replace(/了不起|了不得/g, ''))) return '';
    if (!/^[一-龥，。！、…—~～·!,. \t]{2,64}$/.test(quote)) return '';
    if (!/(?:妮丝|妹妹)/.test(quote) || !PRAISE_WORD.test(quote)) return '';
    const name = quote.match(/(?:我们家|我家|咱家|我的)(?:小)?(?:妮丝|妹妹)/);
    if (name) return name[0];
    return quote.match(PRAISE_PHRASE)?.[0] || quote.match(PRAISE_REV)?.[0] || '';
  }

  function departed(line) {
    const clauses = line.split(/[。！？!?，,；;\r\n]+/);
    let seenWho = false, left = false;
    for (let i = 0; i < clauses.length; i++) {
      const c = clauses[i].trim();
      if (!c) continue;
      const hasWho = DEPART_WHO.test(c);
      if (hasWho) seenWho = true;
      else if (/(?:妮丝|妹妹|伊丝娜|奥罗拉|古兰)/.test(c)) { seenWho = false; continue; }
      if (!seenWho) continue;
      if (DEPART_NEG.test(c)) left = false;
      else if (DEPART_VERB.test(c)) left = true;
    }
    return left;
  }

  function afterwards(ctx, user, gone) {
    if (ctx.phases.some(function (p) { return /^(again|self|direct)$/.test(p); })) return '';
    if (!/蝴蝶结|带子|死结|解开|我帮|看她|妮丝|笑|脸红|凑近|扭头|看向|说得|原理|术式|留影/.test(user) && !isDirect(user)) return '';
    const body = ctx.replies.slice(1).join('\n');
    if (ctx.phases.includes('blush') && /死结|打了.{0,4}结/.test(body)) return gone ? 'again' : 'hold';
    if (ctx.phases.includes('explain') && /三秒|术式|原理|讲完/.test(body)) return gone ? 'self' : 'hold';
    return '';
  }

  function inventor(ctx, line, user) {
    if (/再说一遍|自己夸自己|当着我的面/.test(line)) return '';
    const gone = departed(line);
    if (ctx.phases.length) return afterwards(ctx, user, gone);
    if (/你自己讲|你来讲|自己介绍|让妮丝.{0,4}(?:说|讲)|你来说|请她介绍/.test(user)) return 'explain';
    ctx.quote = praise(user);
    return ctx.quote ? (gone ? 'direct' : 'blush') : '';
  }

  NS.sceneFollow = Object.freeze({ pick: pick, stripVisible: stripVisible, matchCast: matchCast, recentVisibleReplies: recentVisibleReplies });
})(typeof globalThis !== 'undefined' ? globalThis : this);
