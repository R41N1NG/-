/**
 * @module      hosp_app_parse
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      实现宽进严算中文状态块解析器：严拦未闭合、多块及越权数值篡改，宽容归一化别名并软隔离跨界误填字段，兼管楼层不可变快照注释读写
 * @deps        HOSP_APP_DATA
 * @provides    { parseStatusBlock, extractEmbeddedSnapshot, upsertEmbeddedSnapshot }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  var OPEN_TAG_RE = /<hospStatus>/g;
  var CLOSE_TAG_RE = /<\/hospStatus>/g;
  var BLOCK_RE = /<hospStatus>([\s\S]*?)<\/hospStatus>/;
  var SNAPSHOT_RE = /<!--HOSP:(\{[^\r\n]*?\})-->/;

  // 严算红线：拦截 AI 私自申报好感/体征/警觉数值增减或英文数值作弊属性
  var CHEAT_KEY_RE = /^(好感|好感度|羁绊|羁绊值|依存|依存度|安定|魔力|元气|稳定|稳定度|警觉|警觉度|上限|阶段|bond|vital|stable|alert|delta|value|add)$/i;
  var CHEAT_ATTR_RE = /\b(delta|value|add|bond|vital|stable|alert)\s*=\s*["']?[+-]?\d+/i;

  function _cleanLine(line) {
    return String(line || '').replace(/^```[a-zA-Z]*$/, '').trim();
  }

  function _matchLocation(rawVal) {
    var text = String(rawVal || '').trim();
    if (!text) return null;
    var locKeys = Object.keys(DATA.LOCATIONS);
    for (var i = 0; i < locKeys.length; i++) {
      var loc = DATA.LOCATIONS[locKeys[i]];
      for (var j = 0; j < loc.aliases.length; j++) {
        if (text.indexOf(loc.aliases[j]) >= 0) return loc;
      }
    }
    return null;
  }

  function _matchWatch(rawVal) {
    var text = String(rawVal || '').trim();
    var watchKeys = Object.keys(DATA.WATCH_STATES);
    for (var i = 0; i < watchKeys.length; i++) {
      var item = DATA.WATCH_STATES[watchKeys[i]];
      for (var j = 0; j < item.aliases.length; j++) {
        if (text.indexOf(item.aliases[j]) >= 0) return item.id;
      }
    }
    return null;
  }

  function _matchCastId(rawName) {
    var text = String(rawName || '').trim();
    var ids = Object.keys(DATA.CAST_PROFILES);
    for (var i = 0; i < ids.length; i++) {
      var profile = DATA.CAST_PROFILES[ids[i]];
      if (profile.aliases.indexOf(text) >= 0) return profile.id;
    }
    return null;
  }

  function _parseBoolArchive(rawVal) {
    var text = String(rawVal || '').trim().toLowerCase();
    if (/^(已查|是|true|yes|1|已探查|已翻阅)$/.test(text)) return true;
    if (/^(未查|否|false|no|0|无)$/.test(text)) return false;
    return null;
  }

  function _validateStructure(replyText) {
    var opens = (replyText.match(OPEN_TAG_RE) || []).length;
    var closes = (replyText.match(CLOSE_TAG_RE) || []).length;
    if (opens === 0 && closes === 0) return false;
    if (opens !== closes || opens > 1) {
      throw new Error('HOSP_PARSE_STRUCTURE_ERROR: <hospStatus> 未闭合或单楼多块（open=' + opens + ', close=' + closes + '）');
    }
    return true;
  }

  function _applyField(key, val, currentRealm, patch, diagnostics) {
    if (CHEAT_KEY_RE.test(key) || CHEAT_ATTR_RE.test(key + ':' + val)) {
      throw new Error('HOSP_PARSE_CHEAT_ERROR: 禁止在状态块内直接篡改数值字段「' + key + '」');
    }

    if (key === '时间' || key === '时段') {
      var p = DATA.PERIOD_ALIASES[val];
      if (p) patch.period = p;
      else diagnostics.push('ignored_period:' + val);
      return;
    }
    if (key === '地点' || key === '位置') {
      var loc = _matchLocation(val);
      if (!loc) { diagnostics.push('ignored_loc:' + val); return; }
      // 防止纯西幻期或现代期 AI 误填另一侧地名引发意外串界
      if (currentRealm && loc.realm !== currentRealm) {
        diagnostics.push('cross_realm_loc_ignored:' + loc.id);
        return;
      }
      patch.loc = loc.id;
      return;
    }
    if (key === '怀表') {
      var w = _matchWatch(val);
      if (w) patch.watch = w;
      else diagnostics.push('ignored_watch:' + val);
      return;
    }
    if (key === '互动') {
      var inter = DATA.INTERACT_ALIASES[val];
      if (inter) patch.interact = inter;
      else diagnostics.push('ignored_interact:' + val);
      return;
    }
    if (key === '进度' || key === '节点') {
      var ms = DATA.MILESTONE_ALIASES[val];
      if (ms) patch.milestone = ms;
      else diagnostics.push('ignored_milestone:' + val);
      return;
    }
    if (key === '给药' || key === '用药') {
      if (currentRealm !== DATA.REALMS.MODERN) {
        diagnostics.push('fantasy_med_ignored:' + val);
        return;
      }
      var med = DATA.MED_ALIASES[val];
      if (med) patch.med = med;
      else diagnostics.push('ignored_med:' + val);
      return;
    }
    if (key === '档案') {
      if (currentRealm !== DATA.REALMS.MODERN) {
        diagnostics.push('fantasy_archive_ignored:' + val);
        return;
      }
      var arch = _parseBoolArchive(val);
      if (arch !== null) patch.archiveChecked = arch;
      else diagnostics.push('ignored_archive:' + val);
      return;
    }
    diagnostics.push('ignored_unknown_key:' + key);
  }

  /**
   * 解析 AI 回复末尾的 <hospStatus> 中文状态块（宽进严算，无副作用）
   * @param {string} replyText AI 完整回复文本
   * @param {string} [currentRealm='fantasy'] 当前所处现实层
   */
  function parseStatusBlock(replyText, currentRealm) {
    var text = String(replyText || '');
    var hasBlock = _validateStructure(text);
    if (!hasBlock) {
      return { found: false, patch: null, castNotes: {}, diagnostics: ['no_status_block'] };
    }

    var match = text.match(BLOCK_RE);
    var body = match ? match[1] : '';
    var lines = body.replace(/\r\n/g, '\n').split('\n');
    var patch = {
      period: null,
      loc: null,
      watch: null,
      interact: 'none',
      milestone: 'none',
      med: 'none',
      archiveChecked: null
    };
    var castNotes = {};
    var diagnostics = [];
    var activeCast = null;

    for (var i = 0; i < lines.length; i++) {
      var line = _cleanLine(lines[i]);
      if (!line) continue;

      var headerMatch = line.match(/^【([^】]+)】$/);
      if (headerMatch) {
        activeCast = _matchCastId(headerMatch[1]);
        if (!activeCast) diagnostics.push('ignored_unknown_cast:' + headerMatch[1]);
        else if (!castNotes[activeCast]) castNotes[activeCast] = { thought: '', outfit: '' };
        continue;
      }

      var kv = line.match(/^([^：:]+)[：:]\s*(.*)$/);
      if (!kv) {
        diagnostics.push('ignored_malformed_line:' + line.slice(0, 24));
        continue;
      }
      var key = kv[1].trim();
      var val = kv[2].trim();

      if (activeCast) {
        if (CHEAT_KEY_RE.test(key) || CHEAT_ATTR_RE.test(line)) {
          throw new Error('HOSP_PARSE_CHEAT_ERROR: 禁止在角色块内直接篡改数值字段「' + key + '」');
        }
        if (key === '想法' || key === '心声') {
          // 80 = 心声展示最大字符截断，防长段落撑破状态栏卡片
          castNotes[activeCast].thought = val.slice(0, 80);
        } else if (key === '穿着' || key === '服装') {
          castNotes[activeCast].outfit = val.slice(0, 80);
        } else {
          diagnostics.push('ignored_cast_field:' + activeCast + '.' + key);
        }
        continue;
      }

      _applyField(key, val, currentRealm || DATA.REALMS.FANTASY, patch, diagnostics);
    }

    return {
      found: true,
      patch: patch,
      castNotes: castNotes,
      diagnostics: diagnostics
    };
  }

  /**
   * 从楼层正文提取后台不可变渲染快照 <!--HOSP:{...}-->
   */
  function extractEmbeddedSnapshot(text) {
    var m = String(text || '').match(SNAPSHOT_RE);
    if (!m) return null;
    try {
      return JSON.parse(m[1]);
    } catch (_) {
      return null;
    }
  }

  /**
   * 将后台渲染快照写入或更新至楼层末尾（不破坏正文与状态块）
   */
  function upsertEmbeddedSnapshot(text, snapshot) {
    var raw = String(text || '');
    var tag = '<!--HOSP:' + JSON.stringify(snapshot) + '-->';
    if (SNAPSHOT_RE.test(raw)) return raw.replace(SNAPSHOT_RE, tag);
    return raw.trimEnd() + '\n' + tag;
  }

  var api = Object.freeze({
    parseStatusBlock: parseStatusBlock,
    extractEmbeddedSnapshot: extractEmbeddedSnapshot,
    upsertEmbeddedSnapshot: upsertEmbeddedSnapshot
  });

  root.HOSP_APP_PARSE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
