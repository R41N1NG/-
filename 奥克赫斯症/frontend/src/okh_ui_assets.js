/**
 * @module      okh_ui_assets
 * @updated     2026-12-24 20:06
 * @status      active
 * @reason      补齐四位角色开局好感基准、关系阶段标签推算接口 stageLabel 与完整基准档案兜底，支撑原版状态栏核心人物状态融入剧场面板
 * @provides    { createAssetIndex }
 */
OKH.assets = (function () {
  'use strict';

  function _cssStr(raw) {
    return String(raw).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  /**
   * 将去语义素材包包装为只读查询器
   * @param {Object|null} bundle  ui_assets.json 对象；缺失时安全退化为空串而不阻塞正文阅读
   * @returns {Object}
   */
  function createAssetIndex(bundle) {
    const data = bundle || {};
    const chars = Array.isArray(data.chars) ? data.chars : [];
    const byCode = {};
    const aliasToCode = {};
    const fuzzyPairsByCode = {};
    for (const item of chars) {
      byCode[item.code] = item;
      aliasToCode[item.code] = item.code;
      if (item.name) aliasToCode[String(item.name).trim()] = item.code;
      if (Array.isArray(item.aliases)) {
        for (const al of item.aliases) {
          if (al) aliasToCode[String(al).trim()] = item.code;
        }
      }
      const table = (data.emoAlias && data.emoAlias[item.code]) || {};
      // 预排 ≥2 字的中文神情词根（长词优先），供模型写出“有些害羞”“挑眉坏笑”等复合描写时宽进归一
      fuzzyPairsByCode[item.code] = Object.entries(table)
        .filter(function (pair) { return pair[0].length >= 2 && /[\u4e00-\u9fa5]/.test(pair[0]); })
        .sort(function (a, b) { return b[0].length - a[0].length; });
    }

    function emoKey(who, raw) {
      if (!raw) return '';
      const table = (data.emoAlias && data.emoAlias[who]) || {};
      const trimmed = String(raw).trim();
      const direct = table[trimmed] || table[trimmed.toLowerCase()];
      if (direct) return direct;
      const fuzzy = fuzzyPairsByCode[who] || [];
      for (let idx = 0; idx < fuzzy.length; idx++) {
        if (trimmed.indexOf(fuzzy[idx][0]) >= 0) return fuzzy[idx][1];
      }
      return '';
    }
    function avatar(who, key) {
      const set = (data.avatars && data.avatars[who]) || {};
      const fallback = byCode[who] ? byCode[who].defaultEmo : '';
      return set[key] || set[fallback] || '';
    }
    function emoName(who, key) {
      const aliasMap = (data.emoAlias && data.emoAlias[who]) || {};
      for (const [alias, target] of Object.entries(aliasMap)) {
        if (target === key && /[\u4e00-\u9fa5]/.test(alias)) return alias;
      }
      return '';
    }
    function pose(who, poseKey) {
      const set = (data.poses && data.poses[who]) || {};
      return set[poseKey] || set.daily || '';
    }
    function poseAction(who, poseKey) {
      const set = (data.poseActions && data.poseActions[who]) || {};
      return set[poseKey] || set.daily || '';
    }
    function poseOf(who, key) {
      const table = (data.poseOfEmo && data.poseOfEmo[who]) || {};
      return table[key] || null;
    }
    function info(who) {
      return byCode[who] || {
        code: who, name: who, fullName: who, rank: '', figure: '', color: '#f7d8a3', pairScale: 1,
        relation: '同行伙伴', recordTitle: '随身记录', initBond: 60, bondTrack: 'peer',
        outfit: '旅途常服', gear: '', vitalLabel: '当前状态', vitalState: '状态平稳',
        vitalDesc: '气息平稳如常。', initRecords: []
      };
    }
    /**
     * 按角色关系轨道与当前好感值映射通俗自然的关系阶段标签（遵循 D29/D75：100 以下不预告破限，越过 100 后自然转越界标签）
     * @param {string} who
     * @param {number} bondVal
     * @returns {string}
     */
    function stageLabel(who, bondVal) {
      const val = Number(bondVal);
      const track = (byCode[who] && byCode[who].bondTrack) || 'peer';
      if (!Number.isFinite(val)) return '同行相伴';
      if (track === 'kin') {
        if (val >= 111) return '死生同心';
        if (val > 100) return '越界相守';
        if (val === 100) return '满弦临界';
        if (val >= 85) return '偏爱相依';
        if (val >= 70) return '亲近依赖';
        return '心存芥蒂';
      }
      if (track === 'mentor') {
        if (val >= 90) return '生死相托';
        if (val >= 60) return '慈严养母';
        return '严师长辈';
      }
      if (val >= 80) return who === 'c3' ? '情意深笃' : '倾心相许';
      if (val >= 60) return who === 'c3' ? '信赖伙伴' : '熟稔伙伴';
      if (val >= 40) return '投缘同行';
      return '礼貌相待';
    }
    function watchLayer(name) {
      return (data.watch && data.watch[name]) || '';
    }
    function sceneBg(sceneId) {
      const map = data.scenes || {};
      return map[sceneId] || map[data.defaultScene] || '';
    }
    function inlay(inlayId) {
      if (!inlayId) return '';
      const map = data.inlays || {};
      if (map[inlayId]) return map[inlayId];
      // 家中场景无独立圆形叶框原画，沿用试演规则直接圆裁该场景底画
      const scenes = data.scenes || {};
      return scenes[inlayId] || '';
    }
    function tile(tileId) {
      return (tileId && data.tiles && data.tiles[tileId]) || '';
    }
    function decor(name) {
      return (data.decor && data.decor[name]) || '';
    }
    function zeroBundle() {
      return data.zero || null;
    }
    function speakerCodeOf(rawName) {
      if (!rawName) return '';
      const key = String(rawName).replace(/^\*+|\*+$/g, '').trim();
      return aliasToCode[key] || '';
    }

    /**
     * 在宿主挂载期动态生成对白头像与金叶纸纹 CSS，避免在脚本源码里静态复制一份 2MB 的头像 Base64
     * @returns {string}
     */
    function buildDynamicCss() {
      const rules = [];
      const grainUri = decor('grain');
      const leafUri = decor('leaf');
      const rootVars = [];
      if (grainUri) rootVars.push('--okh-grain:url("' + grainUri + '")');
      if (leafUri) rootVars.push('--okh-leaf:url("' + leafUri + '")');
      if (rootVars.length) rules.push(':root{' + rootVars.join(';') + '}');

      for (const ch of chars) {
        const set = (data.avatars && data.avatars[ch.code]) || {};
        const baseSel = '.custom-okh-line[data-who="' + ch.code + '"] .custom-okh-ava';
        if (set[ch.defaultEmo]) {
          rules.push(baseSel + '{background-image:url("' + set[ch.defaultEmo] + '")}');
        }
        const aliasesByKey = {};
        const aliasMap = (data.emoAlias && data.emoAlias[ch.code]) || {};
        for (const [alias, targetKey] of Object.entries(aliasMap)) {
          (aliasesByKey[targetKey] = aliasesByKey[targetKey] || []).push(alias);
        }
        for (const [key, uri] of Object.entries(set)) {
          if (key === ch.defaultEmo) continue;
          const list = aliasesByKey[key] || [key];
          const selectors = list.map(function (alias) {
            return '.custom-okh-line[data-who="' + ch.code + '"][data-emo="' + _cssStr(alias) + '"] .custom-okh-ava';
          });
          selectors.push('.custom-okh-line[data-who="' + ch.code + '"][data-emo-key="' + _cssStr(key) + '"] .custom-okh-ava');
          rules.push(selectors.join(',') + '{background-image:url("' + uri + '")}');
        }
      }
      return rules.join('\n');
    }

    return {
      ready: Boolean(bundle),
      codes: chars.map(function (ch) { return ch.code; }),
      defaultScene: data.defaultScene || 's01',
      emoKey: emoKey,
      emoName: emoName,
      avatar: avatar,
      pose: pose,
      poseAction: poseAction,
      poseOf: poseOf,
      info: info,
      stageLabel: stageLabel,
      watchLayer: watchLayer,
      sceneBg: sceneBg,
      inlay: inlay,
      tile: tile,
      decor: decor,
      zeroBundle: zeroBundle,
      speakerCodeOf: speakerCodeOf,
      buildDynamicCss: buildDynamicCss
    };
  }

  return { createAssetIndex: createAssetIndex };
})();
