/**
 * @module      okh_ui_scene
 * @updated     2026-12-25 19:22
 * @status      active
 * @reason      加固多模型与多预设场景/时钟提取：剥离 Claude/DeepSeek/Gemini 各类思考块（含流式未闭合）与代码围栏并解包 content，防思考区地名时间污染怀表场景
 * @provides    { SCENES, listScenes, getScene, registerDynamicScenes, clearDynamicScenes, glowDataUri, detectSingleText, detectSingleTextInRealm, detectSceneFromTexts, detectInlayOverride, extractClockFromText }
 */
OKH.scene = (function () {
  'use strict';

  const SCENES = Object.freeze({
    s01: {
      id: 's01', realm: 'r1', place: '霜叶谷', period: '初雪', label: '初雪上午', dialTime: '09:15',
      outdoor: true, snow: true, night: false, focus: 38, inlay: 'i01', tile: '',
      tint: 'rgba(24,44,74,.18)',
      rim: 'linear-gradient(180deg,rgba(205,222,255,.9),rgba(140,160,200,.42) 50%,rgba(30,45,80,.78))',
      rimA: 0.42, activity: '在霜叶谷松林空地配合妮丝调试延时留影晶片。',
      weather: '初雪微风', todo: '在霜叶谷协助妮丝完成延时留影术试拍', glow: null
    },
    s02: {
      id: 's02', realm: 'r1', place: '旅店大堂', period: '雪夜', label: '谷口驿镇', dialTime: '18:45',
      outdoor: false, snow: false, night: true, focus: 39, inlay: 'i07', tile: 't07',
      tint: 'rgba(6,14,30,.42)',
      rim: 'linear-gradient(90deg,rgba(255,150,60,.95),rgba(255,175,100,.38) 38%,rgba(25,35,75,.72) 85%)',
      rimA: 0.58, activity: '在谷口驿镇石木旅店一层大堂炉火旁歇脚。',
      weather: '雪夜风清', todo: '在石木旅店大堂炉火旁歇脚，同伙伴休整叙话',
      glow: [[385, 640, 250, 1], [440, 365, 80, 0.7], [70, 290, 120, 0.8], [1475, 300, 120, 0.8]]
    },
    s03: {
      id: 's03', realm: 'r1', place: '旅店客房', period: '夜深', label: '旅店二楼', dialTime: '21:08',
      outdoor: false, snow: false, night: true, focus: 49, inlay: 'i07', tile: 't07',
      // .54 = 客房母版墙面明度较高（41.89%），单独加深夜间叠层使光线聚焦于床头油灯与壁炉余烬
      tint: 'rgba(6,14,30,.54)',
      rim: 'linear-gradient(100deg,rgba(255,165,80,.9),rgba(140,100,80,.35) 40%,rgba(20,28,60,.82))',
      rimA: 0.56, activity: '在石木旅店二楼闩好木闩的客房内休整。',
      weather: '夜雪渐歇', todo: '在旅店二楼客房休整行装，查看留影晶片与笔记',
      glow: [[312, 470, 170, 1], [1490, 665, 230, 0.9]]
    },
    s04: {
      id: 's04', realm: 'r1', place: '谷口驿镇', period: '清晨', label: '青石街早集', dialTime: '08:10',
      outdoor: true, snow: false, night: false, focus: 59, inlay: 'i13', tile: 't13',
      tint: 'rgba(24,44,74,.18)',
      rim: 'linear-gradient(180deg,rgba(215,228,255,.85),rgba(120,140,180,.38) 50%,rgba(35,50,85,.72))',
      rimA: 0.38, activity: '在谷口驿镇顺山势铺开的青石主街与商摊间穿行。',
      weather: '冬晨晴冷', todo: '在谷口驿镇青石街市打听行情、添置旅途所需', glow: null
    },
    s05: {
      id: 's05', realm: 'r1', place: '家中', period: '雪夜', label: '炉火旁', dialTime: '19:26',
      outdoor: false, snow: false, night: true, focus: 47, inlay: 's05', tile: '',
      tint: 'rgba(6,14,30,.42)',
      rim: 'linear-gradient(270deg,rgba(255,170,90,.9),rgba(150,115,95,.35) 45%,rgba(55,85,150,.68))',
      rimA: 0.54, activity: '在家中暖灯与壁炉旁同家人伙伴相聚。',
      weather: '雪夜暖炉', todo: '在家中壁炉旁同家人伙伴相聚闲谈',
      glow: [[1065, 430, 170, 1], [75, 355, 100, 0.8]]
    }
  });

  const ORDER = ['s01', 's02', 's03', 's04', 's05'];
  let dynamicScenes = {};
  let dynamicOrder = [];

  function registerDynamicScenes(sceneMap) {
    dynamicScenes = {};
    dynamicOrder = [];
    if (!sceneMap || typeof sceneMap !== 'object') return;
    const keys = Object.keys(sceneMap);
    for (let i = 0; i < keys.length; i++) {
      const id = keys[i];
      const def = sceneMap[id];
      if (!def || typeof def !== 'object') continue;
      dynamicScenes[id] = Object.assign({}, def, { id: id });
      dynamicOrder.push(id);
    }
  }

  function clearDynamicScenes() {
    dynamicScenes = {};
    dynamicOrder = [];
  }

  function listScenes(realm) {
    if (realm === 'r2' && dynamicOrder.length) {
      return dynamicOrder.map(function (id) { return dynamicScenes[id]; });
    }
    return ORDER.map(function (id) { return SCENES[id]; });
  }

  function getScene(id, realm) {
    if (realm === 'r2') {
      if (dynamicScenes[id]) return dynamicScenes[id];
      if (dynamicOrder.length) return dynamicScenes[dynamicOrder[0]];
    }
    if (dynamicScenes[id]) return dynamicScenes[id];
    return SCENES[id] || SCENES.s01;
  }

  function glowDataUri(glowPoints) {
    if (!Array.isArray(glowPoints) || !glowPoints.length) return 'none';
    const circles = glowPoints.map(function (pt) {
      return '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="' + pt[2] + '" fill="url(#g)" opacity="' + pt[3] + '"/>';
    }).join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" viewBox="0 0 1536 1024">' +
      '<defs><radialGradient id="g"><stop offset="0" stop-color="#ffb565"/>' +
      '<stop offset=".45" stop-color="#ff9445" stop-opacity=".35"/>' +
      '<stop offset="1" stop-color="#ff8030" stop-opacity="0"/></radialGradient></defs>' +
      circles + '</svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  }

  const THOUGHT_TAGS_RE = /<(wave_plan|wave_weather|think|thinking|antThinking|thought|reasoning|scratchpad|inner_monologue|reflection|cot|details|Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
  const FENCED_THOUGHT_RE = /(?:\x60{3}|~{3})(?:think|thinking|thought|reasoning|cot|plan|json|xml|yaml|js|javascript|status|var|update)\b[\s\S]*?(?:\x60{3}|~{3}|$)/gi;
  const WRAPPER_TAG_RE = /<\/?(?:content|response|story|output)\b[^>]*>/gi;
  const PROSE_FENCE_RE = /(?:\x60{3}|~{3})(?:markdown|md|text)[ \t]*\r?\n([\s\S]*?)\r?\n(?:\x60{3}|~{3})/gi;
  const GENERIC_FENCE_RE = /~{3}[\s\S]*?(?:~{3}|$)|\x60{3}[\s\S]*?(?:\x60{3}|$)/g;

  function _narrationOnly(raw) {
    return String(raw || '')
      .replace(THOUGHT_TAGS_RE, ' ')
      .replace(FENCED_THOUGHT_RE, ' ')
      .replace(WRAPPER_TAG_RE, '\n')
      .replace(PROSE_FENCE_RE, '$1')
      .replace(GENERIC_FENCE_RE, ' ')
      .replace(/\x3c!--[\s\S]*?(?:--\x3e|$)/g, ' ')
      .replace(/“[^”\n]*”/g, ' ')
      .replace(/"[^"\n]*"/g, ' ')
      .replace(/「[^」\n]*」/g, ' ')
      .replace(/『[^』\n]*』/g, ' ')
      .trim();
  }

  function _matchHeaderLoc(loc) {
    if (/客房|二楼房间|卧房/.test(loc)) return 's03';
    if (/大堂|旅店|客栈|酒馆/.test(loc)) return 's02';
    if (/驿镇|主街|集市|早集|工坊|面包铺/.test(loc)) return 's04';
    if (/家中|家里|宅邸|小院/.test(loc)) return 's05';
    if (/霜叶谷|松林|雪谷|冰湖|溪木桥/.test(loc)) return 's01';
    return null;
  }

  function _lastMatchIndex(text, globalRe) {
    globalRe.lastIndex = 0;
    let last = -1;
    let hit = null;
    while ((hit = globalRe.exec(text)) !== null) {
      last = hit.index + hit[0].length;
      if (!hit[0].length) globalRe.lastIndex++;
    }
    return last;
  }

  function detectSingleText(rawText) {
    const cleaned = _narrationOnly(rawText);
    if (!cleaned.trim()) return null;

    const headerMatches = cleaned.slice(0, 320).match(/[｜|]\s*([^\s\n｜|→，。]{2,22})/g);
    if (headerMatches && headerMatches.length) {
      for (let idx = headerMatches.length - 1; idx >= 0; idx--) {
        const hit = _matchHeaderLoc(headerMatches[idx]);
        if (hit) return hit;
      }
    }

    const withoutFuture = cleaned
      .replace(/(?:通往|前往|赶往|去往|准备回|打算回|等回|回到?了?[^，。！？\n]{0,4}之前|离|距离)[^，。！？\n]{0,12}/g, ' ')
      .replace(/(?:走出|离开|迈出|退回|辞别)[^，。！？\n]{0,8}(?:客房|大堂|旅店|客栈|驿镇|家中)/g, ' ')
      .replace(/推开[^，。！？\n]{0,6}客房[^，。！？\n]{0,6}(?:走出|下楼|离开)/g, ' ');

    const rules = [
      ['s03', /(?:推开|走进|回到|上到|踏入|身处|坐在|躺在)[^，。！？\n]{0,12}客房|客房[^，。！？\n]{0,16}(?:木闩|床头|床边|油灯|厚窗帘)|插(?:上|好)[^，。！？\n]{0,8}木闩/g],
      ['s02', /(?:推开|走进|踏入|回到|下到|坐在)[^，。！？\n]{0,10}(?:石木)?(?:旅店|客栈|大堂|一层大堂)|(?:旅店|客栈)一层|(?:大堂)[^，。！？\n]{0,16}(?:壁炉|长木桌|麦酒|松柴)/g],
      ['s04', /(?:走在|穿过|踏上|来到|站在)[^，。！？\n]{0,10}(?:谷口)?(?:驿镇|青石主街|早集|集市)|青石(?:主)?街两侧|商摊棚布/g],
      ['s05', /(?:回到|走进|坐在)[^，。！？\n]{0,6}家中|家中的(?:壁炉|餐桌)/g],
      ['s01', /(?:霜叶谷|谷底松林|冰湖岸边|采晶小道)[^，。！？\n]{0,20}(?:新雪|积雪|树桩|山风|冷杉|松杉)|蹲在[^，。！？\n]{0,8}树桩旁/g]
    ];

    let bestScene = null;
    let bestPos = -1;
    for (let idx = 0; idx < rules.length; idx++) {
      const pos = _lastMatchIndex(withoutFuture, rules[idx][1]);
      if (pos > bestPos) {
        bestPos = pos;
        bestScene = rules[idx][0];
      }
    }
    return bestScene;
  }

  function detectSingleTextInRealm(rawText, realm) {
    if (realm !== 'r2') return detectSingleText(rawText);
    const cleaned = _narrationOnly(rawText);
    if (!cleaned.trim() || !dynamicOrder.length) return null;
    let bestId = null;
    let bestPos = -1;
    for (let i = 0; i < dynamicOrder.length; i++) {
      const def = dynamicScenes[dynamicOrder[i]];
      if (!def || !def.pattern) continue;
      try {
        const pos = _lastMatchIndex(cleaned, new RegExp(def.pattern, 'g'));
        if (pos > bestPos) { bestPos = pos; bestId = def.id; }
      } catch (err) { /* ignore */ }
    }
    return bestId;
  }

  /**
   * D78 全 21 幅怀表内盖情境路由：在 r1 五大舞台场景之外细分面包铺/溪木桥/温泉/庆典/学院/灯塔/研究室/公会/教堂/营地；
   * 庆典散场或恢复日常时自动退回日常地点景，不滞留节日画面
   */
  const R1_INLAY_RULES = [
    ['i02', 't02', /面包铺|烤炉边|面包店|出炉的面包/g],
    ['i03', 't03', /溪木桥|木桥上|跨过小溪/g],
    ['i04', 't04', /雪夜温泉|露天温泉|温泉池/g],
    ['i05', 't05', /冬日庆典|庆典广场|庆典彩灯|焰火广场/g],
    ['i06', 't06', /魔法学院|学院塔楼|学院回廊/g],
    ['i08', 't08', /海边灯塔|灯塔下|海岸礁石|暖海港/g],
    ['i09', 't09', /术式研究室|法术研究室|实验桌案/g],
    ['i10', 't10', /冒险者公会|公会大厅|委托木板/g],
    ['i11', 't11', /教堂|礼拜堂|彩窗钟楼/g],
    ['i12', 't12', /林间营地|篝火营地|野外扎营/g]
  ];
  const FESTIVAL_ENDED_RE = /庆典(?:已经|早已)?(?:结束|散场|落幕)|撤掉(?:了)?彩灯|恢复(?:了)?往常|平日的广场/;

  function detectInlayOverride(rawText, sceneObj, realm) {
    if (realm === 'r2') return null;
    const cleaned = _narrationOnly(rawText);
    if (!cleaned.trim()) return null;
    let best = null;
    let bestPos = -1;
    for (let i = 0; i < R1_INLAY_RULES.length; i++) {
      const rule = R1_INLAY_RULES[i];
      if (rule[0] === 'i05' && FESTIVAL_ENDED_RE.test(cleaned)) continue;
      const pos = _lastMatchIndex(cleaned, rule[2]);
      if (pos > bestPos) {
        bestPos = pos;
        best = { inlay: rule[0], tile: rule[1] };
      }
    }
    return best;
  }

  function detectSceneFromTexts(texts, fallbackId, realm) {
    const defFallback = (realm === 'r2' && dynamicOrder.length) ? dynamicOrder[0] : (SCENES[fallbackId] ? fallbackId : 's01');
    let current = defFallback;
    if (!Array.isArray(texts)) return current;
    for (const txt of texts) {
      const hit = detectSingleTextInRealm(txt, realm || 'r1');
      if (hit) current = hit;
    }
    return current;
  }

  function extractClockFromText(rawText) {
    const head = _narrationOnly(rawText).slice(0, 320);
    const endMatch = /(?:止[：:\s]*|→)[^\n→]*?(?:^|[^\d])([01]?\d|2[0-3])[：:]([0-5]\d)(?:[：:][0-5]\d)?(?!\d)/.exec(head);
    if (endMatch) return endMatch[1].padStart(2, '0') + ':' + endMatch[2];
    const clockTag = /(?:🕰|⏰|时间[：:]|(?:霜月|\d{1,2}月)[^，。\n]{1,8}日|[【\[][^】\]\n]{0,24})[^\n]*?(?:^|[^\d])([01]?\d|2[0-3])[：:]([0-5]\d)(?:[：:][0-5]\d)?(?!\d)/.exec(head);
    if (clockTag) return clockTag[1].padStart(2, '0') + ':' + clockTag[2];
    return '';
  }

  return {
    SCENES: SCENES,
    listScenes: listScenes,
    getScene: getScene,
    registerDynamicScenes: registerDynamicScenes,
    clearDynamicScenes: clearDynamicScenes,
    glowDataUri: glowDataUri,
    detectSingleText: detectSingleText,
    detectSingleTextInRealm: detectSingleTextInRealm,
    detectSceneFromTexts: detectSceneFromTexts,
    detectInlayOverride: detectInlayOverride,
    extractClockFromText: extractClockFromText
  };
})();
