/**
 * @module okh_app_parse
 * @updated 2026-12-15 01:08
 * @status  active
 * @reason  放行绕过马车直接抵镇（由 rules 自动按 ed_declined 承接暗线），并记录玩家移动后的同席互动同伴供后台自动跟行防掉队
 * @deps    OKHBackgroundModules.utils
 * @provides { statusBody, grabTags, parseAttrs, parseDayClock, parseActivity, parseInteract, parseMove, parseStatusBar, buildFront, compareEnd }
 */
(function (root) {
  'use strict';
  const u = root.OKHBackgroundModules?.utils;
  if (!u) throw Error('parse 缺少 utils');

  const PROLOGUE_FLAGS = new Set(['ed_joined', 'ed_declined', 'arrived_oakhaven']);
  const DOSSIER_NPCS = new Set(['gulan', 'isna', 'nise', 'aurora', 'eileen', 'cecilia']);
  const MILESTONE_KINDS = new Set(['promise', 'entrustment', 'shared_experience']);
  const DOSSIER_PARTS = ['head', 'chest', 'hips', 'legs', 'hands'];
  const NON_PENETRATIVE_POS_RE = /口交|吹箫|含弄|手交|指交|乳交|足交|腿交|素股|磨蹭|拥抱|亲吻|接吻|爱抚|抚摸|oral|handjob|paizuri|footjob|kiss|hug|caress|fingering/i;
  function normalizeDossierPart(raw) {
    const p = String(raw || '').trim();
    if (DOSSIER_PARTS.includes(p)) return p;
    if (/^[头脸唇耳颈]|嘴唇/.test(p)) return 'head';
    if (/胸|乳/.test(p)) return 'chest';
    if (/臀|腰|胯|下身|私处|秘处|阴|穴|vagina|waist|ass|pelvis/i.test(p)) return 'hips';
    if (/腿|足|脚|膝/.test(p)) return 'legs';
    if (/手|指/.test(p)) return 'hands';
    return null;
  }

  function dossierText(value, limit) {
    const text = value?.trim();
    if (!text || /[<>\u0000-\u001f\u007f]/u.test(text)) return null;
    return text.length > limit ? text.slice(0, limit) : text;
  }

  function dossierBoolean(value) {
    if (value === undefined) return undefined;
    const norm = String(value).trim().toLowerCase();
    if (norm === 'yes' || norm === 'true' || norm === '1' || norm === '是') return true;
    if (norm === 'no' || norm === 'false' || norm === '0' || norm === '否') return false;
    return null;
  }

  function parseDossierRecord(type, attrs, fromMin, toMin, diagnostics) {
    if (!DOSSIER_NPCS.has(attrs.npc)) {
      diagnostics?.push('忽略无档案入口的角色档案回执：' + (attrs.npc || '未知'));
      return null;
    }
    const at = parseAtAttr(attrs.at, fromMin, toMin);
    const target = { type, npc: attrs.npc, ...(at === undefined ? {} : { at }) };
    if (type === 'milestone') {
      if (!MILESTONE_KINDS.has(attrs.kind)) {
        diagnostics?.push('忽略未知同行经历类别：' + (attrs.kind || '空'));
        return null;
      }
      const note = dossierText(attrs.note, 100);
      if (!note) {
        diagnostics?.push('忽略内容为空或非法的同行经历记录');
        return null;
      }
      return { ...target, kind: attrs.kind, note };
    }
    const requested = attrs.parts ? attrs.parts.split(/[,，、/\s]+/).map(part => part.trim()).filter(Boolean) : [];
    const mapped = new Set();
    const unknownParts = [];
    for (const part of requested) {
      const norm = normalizeDossierPart(part);
      if (norm) mapped.add(norm);
      else unknownParts.push(part);
    }
    if (unknownParts.length) diagnostics?.push('忽略未登记的档案部位：' + unknownParts.join(','));
    const parts = DOSSIER_PARTS.filter(part => mapped.has(part));
    let penetrative = dossierBoolean(attrs.penetrative);
    let internal = dossierBoolean(attrs.internal);
    if (penetrative === null || internal === null) {
      diagnostics?.push('忽略布尔值非法的亲密档案回执');
      return null;
    }
    const position = attrs.position === undefined ? undefined : (dossierText(attrs.position, 24) ?? undefined);
    let volumeMl;
    if (attrs.volume_ml !== undefined) {
      const cleanVol = String(attrs.volume_ml).trim().replace(/\s*ml$/i, '');
      if (/^\d{1,6}(?:\.\d{1,3})?$/.test(cleanVol)) {
        const volNum = Number(cleanVol);
        if (internal === undefined && penetrative !== false && volNum > 0) internal = true;
        if (internal === true) volumeMl = volNum;
        else diagnostics?.push('忽略未满足内射前提或格式非法的容量字段：' + attrs.volume_ml);
      } else {
        diagnostics?.push('忽略未满足内射前提或格式非法的容量字段：' + attrs.volume_ml);
      }
    }
    // 内射或明确插入体位（且未显式标明 penetrative="no"）自动推断为插入破处，避免模型漏写 penetrative 导致前端误显仍为处女
    if (penetrative === undefined) {
      if (internal === true || (position && !NON_PENETRATIVE_POS_RE.test(position))) penetrative = true;
    }
    if (penetrative === true && !parts.length) parts.push('hips');
    return { ...target, parts, ...(position === undefined ? {} : { position }),
      ...(penetrative === undefined ? {} : { penetrative }), ...(internal === undefined ? {} : { internal }),
      ...(volumeMl === undefined ? {} : { volumeMl }) };
  }

  const COT_RE = /<(thinking|thought|think|cot|reasoning|scratchpad|analysis|思考|构思|推演|(?:ta|tw)_(?:plan|hub|choices|record|npc_inner|status|resolve))\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
  const STATUS_CLOSED_RE = /<status_bar\b[^>]*>((?:(?!<status_bar\b)[\s\S])*?)<\/status_bar\s*>/gi;
  const STATUS_OPEN_RE = /<status_bar\b/gi;
  const KNOWN_TAGS = new Set([
    'time', 'move', 'interact', 'focus', 'room', 'bond', 'event_resolve',
    'combat_temper', 'story_item', 'economy', 'activity', 'milestone',
    'prologue_step', 'encounter', 'reveal_delivered'
  ]);
  const STATUS_TAG_ALT = 'status_bar|time|move|interact|focus|room|bond|event_resolve|combat_temper|story_item|economy|activity|milestone|prologue_step|encounter|reveal_delivered';
  const ESCAPED_STATUS_RE = new RegExp(
    '(?:&(?:amp;)*lt;|＜|<)(\\/?(?:' + STATUS_TAG_ALT + ')\\b(?:(?!(?:&(?:amp;)*lt;|＜|<)).)*?)(?:&(?:amp;)*gt;|＞|>)',
    'gi'
  );

  function stripCot(text) {
    return String(text || '').replace(COT_RE, '');
  }

  // 兼容 TRANS-AM / 双马尾等预设环境中原始消息出现 &lt;status_bar&gt; 或全角 ＜status_bar＞ 的情况
  function normalizeStatusBrackets(text) {
    return String(text || '').replace(ESCAPED_STATUS_RE, (full, inner) => {
      if (full.startsWith('<') && full.endsWith('>') && !/&(?:amp;)*(?:quot|apos);/i.test(inner)) return full;
      return '<' + inner.replace(/&(?:amp;)*quot;/gi, '"').replace(/&(?:amp;)*apos;/gi, "'") + '>';
    });
  }

  function extractStatusBody(text, options = {}) {
    const tolerant = options?.tolerant === true;
    const diagnostics = [];
    const stripped = stripCot(text);
    const cleaned = tolerant ? normalizeStatusBrackets(stripped) : stripped;
    const outside = cleaned
      .replace(/```[\s\S]*?```/g, '')
      .replace(/<content\b[^>]*>[\s\S]*?<\/content\s*>/gi, '')
      .replace(/<details\b[^>]*>[\s\S]*?<\/details\s*>/gi, '');
    const outMatches = [...outside.matchAll(STATUS_CLOSED_RE)];
    const outStarts = (outside.match(STATUS_OPEN_RE) || []).length;

    if (!tolerant) {
      if (outStarts > 0 || outMatches.length > 0) {
        u.check(outStarts === outMatches.length, 'status_bar 未闭合');
        u.check(outMatches.length <= 1, '每轮只能有一个 status_bar');
        return { body: outMatches[0]?.[1] ?? null, diagnostics };
      }
    } else if (outMatches.length > 0) {
      if (outMatches.length > 1 || outStarts > outMatches.length) {
        diagnostics.push('检测到多个或未闭合的 status_bar，已容错采用最后一个完整闭合块');
      }
      return { body: outMatches[outMatches.length - 1][1], diagnostics };
    }

    // 兜底 1：兼容预设把 <status_bar> 包进 ```xml ... ``` 代码块（仍排除正文与 details）
    const withoutContent = cleaned
      .replace(/<content\b[^>]*>[\s\S]*?<\/content\s*>/gi, '')
      .replace(/<details\b[^>]*>[\s\S]*?<\/details\s*>/gi, '');
    const fencedMatches = [...withoutContent.matchAll(STATUS_CLOSED_RE)];
    if (fencedMatches.length > 0) {
      if (!tolerant) u.check(fencedMatches.length <= 1, '每轮只能有一个 status_bar');
      diagnostics.push('已兼容提取代码块内包装的 status_bar');
      return { body: fencedMatches[fencedMatches.length - 1][1], diagnostics };
    }

    // 兜底 2：兼容创世回廊 / 双马尾等预设将 <status_bar> 误包进 <content> 或 <details> 内部
    const nestedMatches = [...cleaned.matchAll(STATUS_CLOSED_RE)];
    if (nestedMatches.length > 0) {
      if (!tolerant) u.check(nestedMatches.length <= 1, '每轮只能有一个 status_bar');
      diagnostics.push('已兼容提取预设容器内包装的 status_bar');
      return { body: nestedMatches[nestedMatches.length - 1][1], diagnostics };
    }

    // 兜底 3（仅前台容错模式）：若尾部因截断或双马尾丢失闭合标签 </status_bar>，但已输出合法状态标签则抢救提取
    if (tolerant) {
      const tailMatch = /<status_bar\b[^>]*>((?:(?!<status_bar\b)[\s\S])+)$/i.exec(cleaned);
      if (tailMatch && /<(?:time|move|interact|focus|room|bond|event_resolve|combat_temper|story_item|economy|activity|milestone|prologue_step|encounter|reveal_delivered)\b/i.test(tailMatch[1])) {
        diagnostics.push('status_bar 尾部未闭合，已容错抢救已输出标签');
        return { body: tailMatch[1], diagnostics };
      }
    }

    return { body: null, diagnostics };
  }

  function statusBody(text, options = {}) {
    return extractStatusBody(text, options).body;
  }

  function parseAttrs(raw, options = {}) {
    const tolerant = options?.tolerant === true;
    const normalized = tolerant
      ? String(raw || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
      : String(raw || '');
    const attrs = {};
    const remaining = normalized.replace(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (_, name, a, b) => {
      u.check(u.id(name) && !u.own(attrs, name), '重复或非法标签属性：' + name);
      attrs[name] = a ?? b;
      return '';
    });
    u.check(!remaining.trim(), '标签属性必须使用引号');
    return attrs;
  }

  function rawTags(body, options = {}) {
    const tolerant = options?.tolerant === true;
    const diagnostics = options?.diagnostics;
    const cleanBody = String(body || '').replace(/<!--[\s\S]*?-->/g, '');
    const out = [];
    // 兼容标准自闭合 <tag .../>，并对已知状态栏标签兼容省略斜杠的 <tag ...> / <tag ...></tag>
    const re = /<([a-z_][\w-]*)\b((?:"[^"]*"|'[^']*'|“[^”]*”|‘[^’]*’|[^'"“”‘’<>/])*)(\/?)\s*>/gi;
    let match;
    while ((match = re.exec(cleanBody)) !== null) {
      const name = match[1].toLowerCase();
      const selfClosing = match[3] === '/';
      if (!selfClosing && !KNOWN_TAGS.has(name)) continue;
      if (tolerant) {
        try {
          out.push({ name, attrs: parseAttrs(match[2], { tolerant: true }) });
        } catch (error) {
          diagnostics?.push('忽略属性格式异常的 ' + name + ' 标签：' + error.message);
        }
      } else {
        out.push({ name, attrs: parseAttrs(match[2], { tolerant: false }) });
      }
    }
    return out;
  }

  function grabTags(text, tagName, options = {}) {
    return rawTags(statusBody(text, options), options).filter(t => t.name === tagName).map(t => t.attrs);
  }

  function parseDayClock(raw) {
    if (typeof raw !== 'string') return null;
    const match = /^(\d+)日\s*(\d{1,2}):(\d{2})$/.exec(raw.trim());
    if (!match) return null;
    const day = Number(match[1]), hour = Number(match[2]), min = Number(match[3]);
    if (day < 1 || hour >= 24 || min >= 60) return null;
    const value = (day - 1) * 1440 + hour * 60 + min;
    return u.minute(value) ? value : null;
  }

  function parseAtAttr(rawAt, fromMin, toMin) {
    if (rawAt === undefined) return undefined;
    if (rawAt === 'start' || rawAt === 'end') return rawAt;
    const value = parseDayClock(rawAt);
    u.check(value !== null && value >= fromMin && value <= toMin, '标签时间 at 非法或超出本轮区间：' + rawAt);
    return value;
  }

  function toMinute(spec, fallback, fromMin, toMin) {
    if (spec === undefined) return fallback;
    if (spec === 'start') return fromMin;
    if (spec === 'end') return toMin;
    return spec;
  }

  function parseStatusBar(text, options = {}) {
    const tolerant = options?.tolerant === true;
    const { body, diagnostics } = extractStatusBody(text, { tolerant });
    const tags = rawTags(body, { tolerant, diagnostics });
    const times = tags.filter(t => t.name === 'time');
    if (times.length > 1) {
      if (!tolerant) u.check(false, '状态栏只能有一个 time');
      diagnostics.push('检测到多个 time 标签，已沿用最后一项');
    }
    const time = times[times.length - 1]?.attrs;
    let elapsed = null, endMin = null;
    if (time?.elapsed !== undefined) {
      const value = Number(time.elapsed);
      if (/^\d+$/.test(time.elapsed) && Number.isSafeInteger(value) && value <= 1440) elapsed = value;
      else diagnostics.push('elapsed 非法，按缺失时间处理；不截断小数');
    }
    if (time?.end) {
      endMin = parseDayClock(time.end);
      if (endMin === null) diagnostics.push('end 格式非法，不能校验落幕时间');
    }
    const confirmations = tags.filter(t => t.name === 'reveal_delivered');
    let revealDeliveryId = null;
    if (confirmations.length === 1 && u.id(confirmations[0].attrs.id)) {
      const plainReply = stripCot(text)
        .replace(/```[\s\S]*?```/g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(STATUS_CLOSED_RE, '');
      const contentScenes = [...plainReply.matchAll(/<content\b[^>]*>([\s\S]*?)<\/content\s*>/gi)].map(match => match[1]);
      const scenes = contentScenes.length ? contentScenes : [plainReply];
      const depictsReveal = scenes.some(scene => scene.split(/[。！？!?\r\n]/).some(sentence =>
        /[爱艾]德/.test(sentence) &&
        /真身|原形|古龙|巨龙|恶龙|龙躯|龙形/.test(sentence) &&
        /显露|显出|显化|现出|露出|变成|化成|化为|化作|就是|正是|竟是|原来是|实为|现身/.test(sentence) &&
        !/(?:没有|尚未|仍未|未曾|不曾)\s*(?:显露|显出|显化|现出|露出|变成|化成|化为|化作|现身)/.test(sentence)));
      if (depictsReveal) revealDeliveryId = confirmations[0].attrs.id;
    }
    return { elapsed, end: time?.end || null, endMin, diagnostics, hasStatus: body !== null, revealDeliveryId };
  }

  function inferEventNpcId(world, config, eventId, rawNpc) {
    if (rawNpc) return rawNpc;
    const def = (config.events || []).find(item => item.id === eventId);
    if (def?.scope === 'world') return null;
    if (def?.targets?.length === 1) return def.targets[0];
    const pendingQ = (world.bg?.queue || []).find(q => q.definitionId === eventId && q.status === 'pending');
    if (pendingQ) return pendingQ.npcId ?? null;
    return null;
  }

  function collectPrologueSteps(tags, world, now, diagnostics, tolerant = false) {
    const steps = [];
    const seen = new Set();
    let arrivedAtMin = world.flags?.arrived_oakhaven ? -Infinity : Infinity;
    let edResolvedNow = Boolean(world.flags?.ed_joined || world.flags?.ed_declined);

    for (const { name, attrs } of tags) {
      if (name !== 'milestone' && name !== 'prologue_step') continue;
      // 同伴档案 <milestone npc="..." kind="..." note="..." /> 归入档案记录，不与旅途进展 <milestone flag="..." /> 混用
      if (name === 'milestone' && attrs.flag === undefined && (attrs.npc !== undefined || attrs.kind !== undefined)) continue;
      if (!PROLOGUE_FLAGS.has(attrs.flag)) {
        if (!tolerant) u.check(false, '未知旅途进展标记：' + attrs.flag);
        diagnostics?.push('忽略未知旅途进展标记：' + attrs.flag);
        continue;
      }
      let at;
      try {
        at = parseAtAttr(attrs.at, world.timeMin, now);
      } catch (error) {
        if (!tolerant) throw error;
        diagnostics?.push('忽略时间非法的旅途进展标记：' + error.message);
        continue;
      }
      if (attrs.flag === 'ed_joined' || attrs.flag === 'ed_declined') edResolvedNow = true;
      if (attrs.flag === 'arrived_oakhaven') {
        arrivedAtMin = Math.min(arrivedAtMin, toMinute(at, now, world.timeMin, now));
      }
      if (!seen.has(attrs.flag)) {
        seen.add(attrs.flag);
        steps.push(at === undefined ? attrs.flag : { flag: attrs.flag, at });
      }
    }
    return { steps, arrivedAtMin };
  }

  function parseActivityTag(a, ctx) {
    const { world, known, patch, location, relocate, diagnostics, virtual, config, now, token } = ctx;
    if (!known(a.npc)) return;
    u.check(['start', 'finish', 'cancel'].includes(a.op), 'activity op 非法');
    const at = parseAtAttr(a.at, world.timeMin, now);
    if (!u.own(virtual, a.npc)) virtual[a.npc] = world.npcs[a.npc].activity;
    const cur = virtual[a.npc];
    let change;
    if (a.op === 'start') {
      const kind = a.kind || 'ordinary';
      u.check(['ordinary', 'important', 'special'].includes(kind) && a.label?.trim(), '活动必须有合法 kind 和 label');
      const same = cur && cur.kind === kind && cur.label.trim() === a.label.trim();
      const id = a.id || (same ? cur.id : 'act:' + a.npc + ':' + token + ':' + ctx.index++);
      u.check(u.id(id), '活动 ID 非法');
      change = { op: 'start', id, kind, label: a.label.trim(), source: 'narrative' };
      if (a.replace === 'true') change.replace = true;
      if (a.rule) {
        u.check(kind !== 'ordinary' && u.own(config.releaseRules || {}, a.rule), '活动解除规则未知或不适用');
        change.releaseRule = a.rule;
      } else if (same && cur.releaseRule) change.releaseRule = cur.releaseRule;
      if (kind !== 'ordinary') u.check(change.releaseRule, 'important/special 必须申报 rule');
      virtual[a.npc] = { ...change, startedAt: same ? cur.startedAt : toMinute(at, now, world.timeMin, now) };
    } else {
      if (!cur) { diagnostics.push('忽略无当前活动的 ' + a.op + '：' + a.npc); return; }
      change = { op: a.op, id: a.id || cur.id };
      virtual[a.npc] = null;
    }
    if (at !== undefined) change.at = at;
    (patch(a.npc).activities ||= []).push(change);

    if (a.to !== undefined) {
      const to = location(a.to);
      if (relocate(world.npcs[a.npc], to, a.npc, at)) {
        const npcPatch = patch(a.npc);
        if (npcPatch.location !== undefined || npcPatch.moves) {
          if (!npcPatch.moves) {
            npcPatch.moves = [{ to: npcPatch.location, ...(npcPatch.locationAt !== undefined ? { at: npcPatch.locationAt } : {}) }];
            delete npcPatch.location;
            delete npcPatch.locationAt;
          }
          npcPatch.moves.push({ to, ...(at !== undefined ? { at } : {}) });
        } else {
          npcPatch.location = to;
          if (at !== undefined) npcPatch.locationAt = at;
        }
      }
    }
  }

  function readStoryItem(attrs, narrative) {
    const name = attrs.name?.trim()
    const evidence = attrs.evidence?.trim()
    const rawCount = attrs.count ?? '1'
    if (!name || !/^[\p{L}\p{N} ·—-]{1,32}$/u.test(name) ||
        !evidence || evidence.length > 120 || !narrative.includes(evidence) ||
        !/^[1-9][0-9]?$/.test(rawCount)) return null
    const catalog = root.OKH_APP_DATA.ITEM_CATALOG;
    if (Object.hasOwn(catalog, name) || Object.values(catalog).some(item => item.name === name)) return null
    // Match a completed player acquisition in the quoted clause, without inference from the tag alone.
    const names = [...new Set([root.OKH_APP_WORLD?.playerName(''), '{{user}}', '玩家', '你', '我'].filter(Boolean))]
    const subject = names.map(value => value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')
    const acquisition = new RegExp('(?:' + subject + ')' + String.raw`[^，。！？；、\n]{0,16}?(?:获得(?:了)?|拿到(?:了)?|接过(?:了)?|收下(?:了)?|捡到(?:了)?|拾起(?:了)?|收入(?:了)?背包|放进(?:了)?行囊)([^，。！？；、\n]{0,60})`)
    const match = acquisition.exec(evidence)
    const itemAt = match?.[1].indexOf(name) ?? -1
    if (itemAt < 0 || /未|没|试图|打算|想要|假如|如果|准备|也许|可能|可以|并非|误以为/.test(match[0].slice(0, match[0].length - match[1].length + itemAt))) return null
    const beforeName = match[1].slice(0, itemAt)
    const numeral = beforeName.match(/([0-9]+|[一二两三四五六七八九十]{1,3})\s*[件份枚把袋瓶块张条个本卷]\s*$/)?.[1]
    const digit = value => '一二三四五六七八九'.indexOf(value) + 1;
    const statedCount = !numeral ? 1 : /^\d/.test(numeral) ? Number(numeral) : numeral === '两' ? 2 :
      numeral.includes('十') ? (digit(numeral.split('十')[0]) || 1) * 10 + digit(numeral.split('十')[1]) : digit(numeral);
    if (statedCount !== Number(rawCount)) return null;
    return { op: 'story_item', name, evidence, count: Number(rawCount) }
  }

  function buildFront(text, now, world, options = {}) {
    const tolerant = options?.tolerant === true;
    const extracted = extractStatusBody(text, { tolerant });
    const diagnostics = [...extracted.diagnostics];
    const tags = rawTags(extracted.body, { tolerant, diagnostics });
    const npcs = {}, virtual = {}, playerMoves = [];
    const storyItems = new Set();
    const plain = stripCot(text).replace(/```[\s\S]*?```/g, '').replace(STATUS_CLOSED_RE, '');
    const blocks = [...plain.matchAll(/<content\b[^>]*>([\s\S]*?)<\/content\s*>/gi)];
    const narrative = blocks.length ? blocks.map(match => match[1]).join('\n') : plain;
    const front = { interactingIds: [] }, interacting = new Set();
    const token = options.token || String(now), config = options.config || {};
    const canMoveFn = typeof options.canMove === 'function' ? options.canMove : config.canMove;
    const { steps: prologueSteps, arrivedAtMin } = collectPrologueSteps(tags, world, now, diagnostics, tolerant);
    if (prologueSteps.length) front.prologueSteps = prologueSteps;

    const known = id => u.own(world.npcs, id) ? true : (diagnostics.push('忽略未知角色：' + id), false);
    const patch = id => npcs[id] ||= {};
    const location = value => {
      u.check(u.id(value) && (!options.locations || u.own(options.locations, value)), '未知地点：' + value);
      return value;
    };
    let simPlayerLoc = world.playerLocation;
    const relocate = (npc, to, label, atSpec) => {
      if (!canMoveFn) return true;
      const moveMin = toMinute(atSpec, now, world.timeMin, now);
      const unlocked = arrivedAtMin <= moveMin;
      const nextFlags = unlocked && !world.flags?.arrived_oakhaven
        ? { ...(world.flags || {}), arrived_oakhaven: true }
        : world.flags;
      const simWorld = { ...world, playerLocation: simPlayerLoc, flags: nextFlags };
      if (canMoveFn(simWorld, to, npc)) return true;
      const prefix = !simWorld.flags?.arrived_oakhaven ? '前传未抵镇前阻止移动：' : '当前阶段禁止移动：';
      diagnostics.push(prefix + to + (label ? '（' + label + '）' : ''));
      return false;
    };

    const counts = { focus: 0, room: 0 };
    let seenPlayerMove = false;
    const followNpcIds = new Set();
    const actCtx = { world, known, patch, location, relocate, diagnostics, virtual, config, now, token, index: 0 };

    for (const { name, attrs: a } of tags) {
      try {
      if (name === 'move') {
        const to = location(a.to);
        const at = parseAtAttr(a.at, world.timeMin, now);
        if (a.npc) {
          if (known(a.npc) && relocate(world.npcs[a.npc], to, a.npc, at)) {
            const p = patch(a.npc);
            if (p.location !== undefined || p.moves) {
              if (!p.moves) {
                p.moves = [{ to: p.location, ...(p.locationAt !== undefined ? { at: p.locationAt } : {}) }];
                delete p.location;
                delete p.locationAt;
              }
              p.moves.push({ to, ...(at !== undefined ? { at } : {}) });
            } else {
              p.location = to;
              if (at !== undefined) p.locationAt = at;
            }
          }
        } else if (relocate(null, to, 'player', at)) {
          seenPlayerMove = true;
          simPlayerLoc = to;
          playerMoves.push({ to, ...(at !== undefined ? { at } : {}) });
        }
      } else if (name === 'interact') {
        if (known(a.npc)) {
          interacting.add(a.npc);
          if (seenPlayerMove) followNpcIds.add(a.npc);
        }
      } else if (name === 'focus') {
        if (++counts.focus > 1) diagnostics.push('检测到多个 focus，沿用最后一项');
        if (known(a.npc)) front.focusNpcId = a.npc;
      } else if (name === 'room') {
        u.check(++counts.room === 1 && (a.state === 'together' || a.state === 'separate'), 'room 申报非法');
        if (a.state === 'together') {
          u.check(a.npc && u.own(world.npcs, a.npc), 'room together 需要已知 npc');
          interacting.add(a.npc);
        }
        const at = parseAtAttr(a.at, world.timeMin, now);
        front.room = { npc: a.npc || null, state: a.state, ...(at !== undefined ? { at } : {}) };
      } else if (name === 'bond') {
        u.check(a.delta === undefined && a.value === undefined && a.add === undefined, 'bond 只能申报事实，禁止携带数值字段');
        u.check(u.id(a.kind) && typeof a.npc === 'string' && a.npc.trim(), 'bond 缺少合法 npc 或 kind');
        const at = parseAtAttr(a.at, world.timeMin, now);
        let item;
        if (a.item !== undefined) {
          item = typeof a.item === 'string' ? a.item.trim() : '';
          u.check(item.length > 0 && item.length <= 24, 'bond 的 item 必须为 1~24 字非空短词');
        }
        if (known(a.npc)) {
          (front.bonds ||= []).push({
            npc: a.npc,
            kind: a.kind,
            ...(item !== undefined ? { item } : {}),
            ...(at !== undefined ? { at } : {})
          });
        }
      } else if (name === 'event_resolve') {
        u.check(u.id(a.id) && u.id(a.outcome), 'event_resolve 缺少合法 id 或 outcome');
        if (a.npc && !known(a.npc)) continue;
        const at = parseAtAttr(a.at, world.timeMin, now);
        const npcId = inferEventNpcId(world, config, a.id, a.npc);
        (front.resolveEvents ||= []).push({ eventId: a.id, npcId, outcome: a.outcome, ...(at !== undefined ? { at } : {}) });
      } else if (name === 'combat_temper') {
        const romanMap = { i: 1, ii: 2, iii: 3, iv: 4 };
        const rawTier = String(a.enemy_tier ?? '').trim();
        const tierNum = /^[1-4]$/.test(rawTier) ? Number(rawTier) : (romanMap[rawTier.toLowerCase()] ?? 0);
        if (tierNum >= 1 && tierNum <= 4) {
          front.combatTemper = front.combatTemper === undefined ? tierNum : Math.max(front.combatTemper, tierNum);
        } else {
          diagnostics.push('忽略非法的实战磨砺阶位：' + rawTier);
        }
      } else if (name === 'story_item') {
        const item = readStoryItem(a, narrative);
        if (item && storyItems.size < 8 && !storyItems.has(item.name)) {
          storyItems.add(item.name);
          (front.economies ||= []).push(item);
        } else diagnostics.push('忽略未被正文确认或重复的剧情物品。');
      } else if (name === 'economy') {
        u.check(
          a.amount === undefined && a.delta === undefined && a.value === undefined && a.add === undefined && a.gold === undefined,
          'economy 只能申报枚举事实，禁止携带数值金额字段'
        );
        u.check(['work', 'repay', 'donate', 'buy_supply', 'clear_casino', 'sell', 'earn'].includes(a.op), 'economy op 非法');
        const at = parseAtAttr(a.at, world.timeMin, now);
        let tier = a.tier;
        let count;
        let sellItem;
        if (a.op === 'work') {
          u.check(['odd', 'guild_normal', 'guild_high', 'church_paid', 'church_volunteer'].includes(tier), 'economy work tier 非法');
        } else if (a.op === 'repay') {
          u.check(['aurora', 'nise'].includes(a.npc), 'economy repay npc 非法');
          tier = tier || 'part';
          u.check(['part', 'all'].includes(tier), 'economy repay tier 非法');
        } else if (a.op === 'clear_casino') {
          u.check(!a.npc || a.npc === 'nise', 'economy clear_casino 仅适用于妮丝');
        } else if (a.op === 'sell') {
          if (a.item !== undefined && String(a.item).trim()) {
            sellItem = String(a.item).trim().slice(0, 64);
            const rawCount = a.count === undefined ? '1' : String(a.count).trim();
            const parsedCount = Number(rawCount);
            u.check(/^\d+$/.test(rawCount) && Number.isSafeInteger(parsedCount) && parsedCount >= 1 && parsedCount <= 99,
              'economy sell count 必须为 1~99 的整数');
            count = parsedCount;
          } else {
            tier = tier || 'small';
            u.check(['small', 'medium', 'large'].includes(tier), 'economy sell tier 非法');
          }
        } else if (a.op === 'earn') {
          tier = tier || 'small';
          u.check(['small', 'medium', 'large'].includes(tier), 'economy earn tier 非法');
        } else if (a.op === 'donate') {
          u.check(a.npc === 'cecilia', 'economy donate npc 非法');
          tier = tier || 'small';
          u.check(['small', 'large'].includes(tier), 'economy donate tier 非法');
        } else if (a.op === 'buy_supply') {
          const rawCount = a.count === undefined ? '1' : String(a.count).trim();
          const parsedCount = Number(rawCount);
          // 99 = 单次购入补给份数上限，防止误报或异常大额单笔刷单
          u.check(/^\d+$/.test(rawCount) && Number.isSafeInteger(parsedCount) && parsedCount >= 1 && parsedCount <= 99,
            'economy buy_supply count 必须为 1~99 的整数');
          count = parsedCount;
        }
        (front.economies ||= []).push({
          op: a.op,
          ...(tier !== undefined ? { tier } : {}),
          ...(count !== undefined ? { count } : {}),
          ...(sellItem !== undefined ? { item: sellItem } : {}),
          ...(a.npc ? { npc: a.npc } : {}),
          ...(at !== undefined ? { at } : {})
        });
      } else if (name === 'activity') {
        parseActivityTag(a, actCtx);
      } else if (name === 'milestone' || name === 'encounter') {
        if (name === 'milestone' && a.flag !== undefined && a.npc === undefined) continue;
        if (known(a.npc)) {
          const rec = parseDossierRecord(name, a, world.timeMin, now, diagnostics);
          if (rec) {
            (front.dossierRecords ||= []).push(rec);
            if (name === 'encounter') interacting.add(a.npc);
          }
        }
      }
      } catch (error) {
        if (!tolerant) throw error;
        diagnostics.push('忽略异常标签 <' + name + '>：' + error.message);
      }
    }

    if (playerMoves.length === 1) {
      front.playerLocation = playerMoves[0].to;
      if (playerMoves[0].at !== undefined) front.playerLocationAt = playerMoves[0].at;
    } else if (playerMoves.length > 1) {
      front.playerMoves = playerMoves;
    }

    for (const [id, data] of Object.entries(npcs)) {
      if (data.activities?.some(a => a.op === 'start')) interacting.delete(id);
      if (data.activities?.length === 1) { data.activity = data.activities[0]; delete data.activities; }
    }
    if (Object.keys(npcs).length) front.npcs = npcs;
    if (followNpcIds.size) front.followNpcIds = [...followNpcIds];
    front.interactingIds = [...interacting];
    Object.defineProperty(front, 'diagnostics', { value: diagnostics, enumerable: false });
    return front;
  }

  function parseActivity(text, now, world, options) { return buildFront(text, now, world, options).npcs || {}; }
  function parseInteract(text, options = {}) { return [...new Set(grabTags(text, 'interact', options).map(a => a.npc).filter(Boolean))]; }
  function parseMove(text, options = {}) { return grabTags(text, 'move', options).find(a => !a.npc)?.to || null; }
  function compareEnd(parsed, expectedMin) {
    return {
      expectedMin,
      reportedEnd: parsed.end,
      reportedMin: parsed.endMin,
      ok: parsed.endMin === null ? null : parsed.endMin === expectedMin,
      deviationMin: parsed.endMin === null ? null : parsed.endMin - expectedMin
    };
  }

  root.OKH_APP_PARSE = Object.freeze({
    statusBody, grabTags, parseAttrs, parseDayClock, parseActivity, parseInteract,
    parseMove, parseStatusBar, buildFront, compareEnd
  });
})(globalThis);


