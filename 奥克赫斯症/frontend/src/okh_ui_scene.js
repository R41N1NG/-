/**
 * @module      okh_ui_scene
 * @updated     2026-12-24 20:10
 * @status      active
 * @reason      为五处场景补充默认天象与行程基准文案，供怀表状态栏在无外部天气标签时呈现完整的天象与行程信息
 * @provides    { SCENES, listScenes, getScene, glowDataUri, detectSingleText, detectSceneFromTexts, extractClockFromText }
 */
OKH.scene = (function () {
  'use strict';

  // 五景参数严格对齐第一幕四景试演定稿；坐标基于 1536×1024 母版画布
  const SCENES = Object.freeze({
    s01: {
      id: 's01',
      place: '霜叶谷',
      period: '初雪',
      label: '初雪上午',
      dialTime: '09:15',
      outdoor: true,
      snow: true,
      night: false,
      focus: 38,
      inlay: 'i01',
      tile: '',
      tint: 'rgba(24,44,74,.18)',
      rim: 'linear-gradient(180deg,rgba(205,222,255,.9),rgba(140,160,200,.42) 50%,rgba(30,45,80,.78))',
      rimA: 0.42,
      activity: '在霜叶谷松林空地配合妮丝调试延时留影晶片。',
      weather: '初雪微风',
      todo: '在霜叶谷协助妮丝完成延时留影术试拍',
      glow: null
    },
    s02: {
      id: 's02',
      place: '旅店大堂',
      period: '雪夜',
      label: '谷口驿镇',
      dialTime: '18:45',
      outdoor: false,
      snow: false,
      night: true,
      focus: 39,
      inlay: 'i07',
      tile: 't07',
      tint: 'rgba(6,14,30,.42)',
      rim: 'linear-gradient(90deg,rgba(255,150,60,.95),rgba(255,175,100,.38) 38%,rgba(25,35,75,.72) 85%)',
      rimA: 0.58,
      activity: '在谷口驿镇石木旅店一层大堂炉火旁歇脚。',
      weather: '雪夜风清',
      todo: '在石木旅店大堂炉火旁歇脚，同伙伴休整叙话',
      glow: [[385, 640, 250, 1], [440, 365, 80, 0.7], [70, 290, 120, 0.8], [1475, 300, 120, 0.8]]
    },
    s03: {
      id: 's03',
      place: '旅店客房',
      period: '夜深',
      label: '旅店二楼',
      dialTime: '21:08',
      outdoor: false,
      snow: false,
      night: true,
      focus: 49,
      inlay: 'i07',
      tile: 't07',
      // .54 = 客房母版墙面明度较高（41.89%），单独加深夜间叠层使光线聚焦于床头油灯与壁炉余烬
      tint: 'rgba(6,14,30,.54)',
      rim: 'linear-gradient(100deg,rgba(255,165,80,.9),rgba(140,100,80,.35) 40%,rgba(20,28,60,.82))',
      rimA: 0.56,
      activity: '在石木旅店二楼闩好木闩的客房内休整。',
      weather: '夜雪渐歇',
      todo: '在旅店二楼客房休整行装，查看留影晶片与笔记',
      glow: [[312, 470, 170, 1], [1490, 665, 230, 0.9]]
    },
    s04: {
      id: 's04',
      place: '谷口驿镇',
      period: '清晨',
      label: '青石街早集',
      dialTime: '08:10',
      outdoor: true,
      snow: false,
      night: false,
      focus: 59,
      inlay: 'i13',
      tile: 't13',
      tint: 'rgba(24,44,74,.18)',
      rim: 'linear-gradient(180deg,rgba(215,228,255,.85),rgba(120,140,180,.38) 50%,rgba(35,50,85,.72))',
      rimA: 0.38,
      activity: '在谷口驿镇顺山势铺开的青石主街与商摊间穿行。',
      weather: '冬晨晴冷',
      todo: '在谷口驿镇青石街市打听行情、添置旅途所需',
      glow: null
    },
    s05: {
      id: 's05',
      place: '家中',
      period: '雪夜',
      label: '炉火旁',
      dialTime: '19:26',
      outdoor: false,
      snow: false,
      night: true,
      focus: 47,
      inlay: 's05',
      tile: '',
      tint: 'rgba(6,14,30,.42)',
      rim: 'linear-gradient(270deg,rgba(255,170,90,.9),rgba(150,115,95,.35) 45%,rgba(55,85,150,.68))',
      rimA: 0.54,
      activity: '在家中暖灯与壁炉旁同家人伙伴相聚。',
      weather: '雪夜暖炉',
      todo: '在家中壁炉旁同家人伙伴相聚闲谈',
      glow: [[1065, 430, 170, 1], [75, 355, 100, 0.8]]
    }
  });

  const ORDER = ['s01', 's02', 's03', 's04', 's05'];

  function listScenes() {
    return ORDER.map(function (id) { return SCENES[id]; });
  }

  function getScene(id) {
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

  /**
   * 剥除 HTML 注释、思维链与所有引号内台词，仅保留客观旁白用于地点识别（落实 D77“提及地名不换景”）
   */
  function _narrationOnly(raw) {
    return String(raw || '')
      .replace(/\x3c!--[\s\S]*?--\x3e/g, ' ')
      .replace(/<(?:wave_plan|wave_weather|think|thinking|Memory|status_bar)\b[\s\S]*?<\/(?:wave_plan|wave_weather|think|thinking|Memory|status_bar)>/gi, ' ')
      .replace(/“[^”\n]*”/g, ' ')
      .replace(/"[^"\n]*"/g, ' ')
      .replace(/「[^」\n]*」/g, ' ')
      .replace(/『[^』\n]*』/g, ' ');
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

  /**
   * 检查单段旁白中是否出现明确的当场空间锚点；未命中返回 null 以维持上一楼所在场景
   * @param {string} rawText
   * @returns {string|null}
   */
  function detectSingleText(rawText) {
    const cleaned = _narrationOnly(rawText);
    if (!cleaned.trim()) return null;

    // 1. 优先识别显式状态头：从右向左扫描“｜ 片段”，使“→ 止：… ｜ 地点”胜过起点，且不被末尾“｜ 小雪/常态”干扰
    const headerMatches = cleaned.slice(0, 320).match(/[｜|]\s*([^\s\n｜|→，。]{2,22})/g);
    if (headerMatches && headerMatches.length) {
      for (let idx = headerMatches.length - 1; idx >= 0; idx--) {
        const hit = _matchHeaderLoc(headerMatches[idx]);
        if (hit) return hit;
      }
    }

    // 2. 旁白到场锚点：排除远指计划句与“离开/走出某处”离场句，并按同楼叙事先后取最后抵达的地点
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

  /**
   * 沿有效消息列表顺序推算当前阅读楼层所处场景
   * @param {string[]} texts  从第 0 楼到当前阅读楼层的旁白原文本
   * @param {string} [fallbackId='s01']
   * @returns {string}
   */
  function detectSceneFromTexts(texts, fallbackId) {
    let current = SCENES[fallbackId] ? fallbackId : 's01';
    if (!Array.isArray(texts)) return current;
    for (const txt of texts) {
      const hit = detectSingleText(txt);
      if (hit) current = hit;
    }
    return current;
  }

  /**
   * 从消息头部提取明确的故事时刻（如 09:42 或 10:18:00）；正文未声明具体钟点时返回空串，绝不凭空编造数字时刻
   * @param {string} rawText
   * @returns {string}
   */
  function extractClockFromText(rawText) {
    // 先剥除台词引号与注释块，确保角色台词提及“09:15”不会误改怀表钟点
    const head = _narrationOnly(rawText).slice(0, 320);
    // 1. 若状态头含“止：…”或“→ …”，优先取箭头/止点后的落幕时刻（兼容半角与全角冒号）
    const endMatch = /(?:止[：:\s]*|→)[^\n→]*?(?:^|[^\d])([01]?\d|2[0-3])[：:]([0-5]\d)(?:[：:][0-5]\d)?(?!\d)/.exec(head);
    if (endMatch) return endMatch[1].padStart(2, '0') + ':' + endMatch[2];
    // 2. 匹配显式时钟标记或带月日/竖线的顶部状态头
    const clockTag = /(?:🕰|⏰|时间[：:]|(?:霜月|\d{1,2}月)[^，。\n]{1,8}日|[【\[][^】\]\n]{0,24})[^\n]*?(?:^|[^\d])([01]?\d|2[0-3])[：:]([0-5]\d)(?:[：:][0-5]\d)?(?!\d)/.exec(head);
    if (clockTag) return clockTag[1].padStart(2, '0') + ':' + clockTag[2];
    return '';
  }

  return {
    SCENES: SCENES,
    listScenes: listScenes,
    getScene: getScene,
    glowDataUri: glowDataUri,
    detectSingleText: detectSingleText,
    detectSceneFromTexts: detectSceneFromTexts,
    extractClockFromText: extractClockFromText
  };
})();
