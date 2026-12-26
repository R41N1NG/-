/**
 * @module      sm_scene_follow
 * @updated     2026-12-26 17:15
 * @status      active
 * @reason      用当前可见分支核实借物、观察与称赞，复原最多六次回应中的现场进度
 * @deps        none
 * @provides    { pick }
 */
(function (root) {
  'use strict';
  const NS = root.OKH_SM || (root.OKH_SM = {});
  const OPEN = {
    e125: /木蛙|玩具蛙/,
    e29: /桌.{0,6}下.{0,18}(牵|握|扣|勾|拉).{0,7}(手|指)/,
    e01: /蝴蝶结|发带|系.{0,4}带子/
  };
  const STOP = /不看了|不用了|放弃|走吧|换个话题|回房|赶路|离开|别闹|算了|不玩|别看|跳过|先走|不等|走人|改天|不感兴趣|不舒服|正事|快走|救命|别说了|到此为止/;
  const DIRECT = /^(继续|然后呢|好呀|好啊|好|行|嗯|你说|接着看|再看看|等一等|再等一会儿)[。！？…!?]*$/;

  function visible(m) {
    if (!m || m.audience === 'reader_only') return '';
    return String(m.content || '').split(/<(?:Memory|UpdateVariable|okh_|think|wave_plan)|\x3c!--/i)[0]
      .replace(/<([a-z_]+)[^>]*>[\s\S]*?<\/\1>/gi, '').trim().slice(-1300);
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

  function pick(catalog, st, history, input) {
    const tail = history[history.length - 1];
    if (!tail || tail.role !== 'user' || input !== tail.content) return null;
    const begin = start(history);
    if (begin < 0) return null;
    const spec = catalog.find(function (v) { return v.id === history[begin].offer; });
    if (!spec?.follow || !new RegExp(spec.cue.place).test(st.locationText)) return null;
    const ctx = { id: spec.id, users: [], replies: [], phases: [], quote: '' };
    const step = {e125: frog, e29: hotel, e01: inventor}[spec.id];
    for (let i = begin + 2; i < history.length; i += 2) {
      const line = visible(history[i - 1]), user = visible(history[i]);
      if (!line || !user || STOP.test(user)) return null;
      ctx.replies.push(line);
      ctx.users.push(user);
      const key = step(ctx, line, user);
      if (!key) return null;
      if (i === history.length - 1) return makeTurn(spec, ctx, key);
      if (history[i].phase && history[i].phase !== 'follow_' + key) return null;
      ctx.phases.push(key);
    }
    return null;
  }

  function makeTurn(spec, ctx, key) {
    const brief = spec.follow[key] || '';
    return { spec: spec, visible: ctx.replies.slice(-2).join('\n'), phase: 'follow_' + key,
      brief: brief.replace('{quote}', function () { return ctx.quote; }) };
  }

  function frog(ctx, line, user) {
    if (/蛙.{0,8}鞠躬|派我来向您|隔壁的客人|玩具.{0,5}还给|伊丝娜走了/.test(line)) return '';
    if (ctx.phases.includes('play')) return frogJoke(ctx, line, user);
    if (ctx.phases.includes('declined')) return '';
    if (!/借|摊主|老板|木蛙|哨子|招揽|玩具|同意|答应|能玩|可以|看看她们|点头/.test(user) && !DIRECT.test(user)) return '';
    if (/(没|未|不|等|要是|如果|只要|能否|假如).{0,6}(点头|同意|答应|借给|递给)|(?:点头|答应了|借给).{0,5}[吗？?]/.test(line)) return 'hold';
    if (/(摊主|老板|小贩)[^。！？]{0,12}(摇.{0,2}头|拒绝|不借|不肯|不行)/.test(line)) return 'declined';
    if (/(?:摊主|老板|小贩)[^。！？]{0,12}(?:点[了点]*头|答应了|同意了|递给|借给|递过|交给|把.{1,10}递|拿去玩)/.test(line)) return 'play';
    return 'hold';
  }

  function frogJoke(ctx, line, user) {
    if (ctx.phases.some(function (v) { return v === 'paid' || v === 'guest'; })) return '';
    if (!/木蛙|蛙嘴|蛙开口|旅店老板的.{0,4}(腔调|声音)/.test(line)) return '';
    if (/还没开口|没出声|没吹响|尚未开口|还在准备/.test(line)) return 'hold';
    if (!/木蛙|小蛙|老板|先生|房钱|房费|我吗|什么事|叫我|凑近|蹲下|走近|靠近|上前|留步/.test(user) && !DIRECT.test(user)) return '';
    const said = ctx.users.filter(function (u) { return /房费|房钱|住宿费/.test(u); }).pop() || '';
    const paid = /(?:房钱|房费|住宿费)(?:我)?(?:早就|已经|刚才|早|都)?(?:付过|结过|交过|结清|付清|结了|付了)|(?:我|我们)(?:已经|早就|早)?(?:付过|结过|交过|付了|结了)(?:房钱|房费)/;
    return paid.test(said) && !/没|未|假如|要是|如果|吗|[?？]/.test(said) ? 'paid' : 'guest';
  }

  function hotel(ctx, line, user) {
    if (/爹.{0,3}娘|不认识你们|每年.{0,6}(初遇|相识)|两人走远|已经离店/.test(line)) return '';
    if (!/他们|那两|邻桌|夫妻|恋人|情侣|私奔|我押|赌|各付|猜|结账|认识|观察|看下去|再看|再等|留下|门口|盯着/.test(user) && !DIRECT.test(user)) return '';
    if (/没结账|还没付|尚未结账|没有分开|还没走|并未结账/.test(line)) return 'hold';
    if (!ctx.phases.includes('wait')) return 'wait';
    if (ctx.phases.includes('reveal')) return '';
    if (!/各自.{0,7}(付|结|掏)|分开.{0,6}(结|付|找)|一前一后.{0,6}结|分别.{0,6}(结|付)|押哪边/.test(line)) return '';
    return 'reveal';
  }

  // 只取玩家本人说过的短语，不拼接整段输入，也不从角色台词捡称赞。
  function praise(user) {
    if (/没|不|别|如果|要是|心想|心里|暗想|腹诽|想说|假装|要不要|[?？]|据说|说过|听说|转述|她说|他说|默念|暗自|心中|想着|听见|故意说反话|我想|我觉得他/.test(user.replace(/了不起|了不得/g, ''))) return '';
    const direct = user.match(/^[“「"]([^”」"]{1,60})[”」"]$|^我(?:笑着|认真地|对.{1,6})?(?:说|回答|介绍道|夸道)[，：:]?[“「"]([^”」"]{1,60})[”」"]$/);
    const quote = direct ? direct[1] || direct[2] : user;
    if (!/^[一-龥，。！、]{2,48}$/.test(quote)) return '';
    if (!/(?:妮丝|妹妹)/.test(quote) || !/了不起|厉害|聪明|出色|天才|了不得|最棒|骄傲|真棒|最好的|得意|最有本事/.test(quote)) return '';
    const name = quote.match(/(?:我们家|我家|咱家|我的)(?:小)?(?:妮丝|妹妹)/);
    if (name) return name[0];
    return quote.match(/(?:妮丝|妹妹)(?:真是|可真|可|最|特别|真的|非常|很|真|太|是个|是|真是个)?(?:了不起|厉害|聪明|出色|天才|了不得|最棒|真棒)(?:了|的)?/)?.[0] || '';
  }

  function departed(line) {
    if (/没走|没离开|没有走|未走|还在|尚未|并未|没有离开|还没|等.{0,6}走远/.test(line)) return false;
    return /(?:路人|那人|客人|摊主|问话的人|学徒|对方|客商).{0,10}(?:走远|走开|告辞|离去|离开了|转身走了)/.test(line);
  }

  function afterwards(ctx, user, gone) {
    if (ctx.phases.some(function (p) { return /^(again|self|direct)$/.test(p); })) return '';
    if (!/蝴蝶结|带子|死结|解开|我帮|看她|妮丝|笑|脸红|凑近|扭头|看向|说得|原理|术式|留影/.test(user) && !DIRECT.test(user)) return '';
    const body = ctx.replies.slice(1).join('\n');
    if (ctx.phases.includes('blush') && /死结|打了.{0,4}结/.test(body)) return gone ? 'again' : 'hold';
    if (ctx.phases.includes('explain') && /三秒|术式|原理|讲完/.test(body)) return gone ? 'self' : 'hold';
    return '';
  }

  function inventor(ctx, line, user) {
    if (/再说一遍|自己夸自己|当着我的面/.test(line)) return '';
    const gone = departed(line);
    if (ctx.phases.length) return afterwards(ctx, user, gone);
    if (/你自己讲|你来讲|自己介绍|让妮丝.{0,4}(说|讲)|你来说|请她介绍/.test(user)) return 'explain';
    ctx.quote = praise(user);
    return ctx.quote ? (gone ? 'direct' : 'blush') : '';
  }

  NS.sceneFollow = Object.freeze({ pick: pick });
})(typeof globalThis !== 'undefined' ? globalThis : this);
