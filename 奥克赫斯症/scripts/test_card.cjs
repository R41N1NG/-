/**
 * @module      test_card
 * @updated     2026-12-12 10:28
 * @status      active
 * @reason      建立全卡交付门禁测试：校验Spec V2双体量成品卡结构、粉红大象纯西幻零剧透、13项禁用词与修仙串味扫描、开场白状态块解析及IIFE打包脚本在独立VM沙盒中的启动完整性
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PARSE = require('../src/app/hosp_app_parse.js');
const { buildRegexScripts, applyRegexScript } = require('./build_regex.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const BANNED_WORDS = ['极其', '极度', '彻底', '臣服', '献祭', '近乎于', '近乎', '绝对', '尽数', '不可或缺', '顺从', '终极', '神坛']; // BANNED_LIST_DEF
const GENRE_LEAKS = ['灵力', '丹田', '修真', '魔道', '法相', '渡劫', '神识', '坊市', '元婴', '金丹', '筑基', '奥克赫斯']; // LEAK_LIST_DEF
const MODERN_SPOILERS = ['医院', '病房', '特护', '白大褂', '靶向药', '监护仪', '留置针', '护士长', '古兰主任', '检验科', '值班室', '病号服', '神经阻断', '病历库'];
const META_SPOILERS = ['此界', '彼界', '此岸', '彼岸', '双界', '跨界', '破表', /软锁(?!甲)/, '跷跷板', '点击按钮', '悬浮窗'];

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

console.log('=== 《医院》全卡 Spec V2 与防剧透验收测试 ===');

const offlinePath = path.join(DIST, '医院_v1.0_离线完整版.json');
const lightPath = path.join(DIST, '医院_v1.0_图链轻版.json');
const offlineCard = JSON.parse(fs.readFileSync(offlinePath, 'utf8'));
const lightCard = JSON.parse(fs.readFileSync(lightPath, 'utf8'));

test('1. Spec V2 顶层结构、世界书预算与 4 条正则完整性', () => {
  for (const [label, card] of [['离线完整版', offlineCard], ['图链轻版', lightCard]]) {
    assert.equal(card.spec, 'chara_card_v2', label + ' spec 错误');
    assert.equal(card.spec_version, '2.0', label + ' spec_version 错误');
    assert.ok(card.data.description.length > 200 && card.data.description.length <= 4000, label + ' Description 长度超限');
    assert.equal(card.data.character_book.entries.length, 13, label + ' 静态世界书须为 13 条');
    assert.ok(card.data.character_book.token_budget >= 8000, label + ' token_budget 不足');
    assert.equal(card.data.character_book.scan_depth, 4);
    assert.equal(card.data.character_book.recursive_scanning, false);
    assert.equal(card.data.extensions.regex_scripts.length, 4);
    assert.equal(card.data.extensions.tavern_helper.scripts.length, 1);
  }
});

test('2. 粉红大象物理隔离：主卡字段与全部 13 条静态世界书 0 现代剧透、0 出戏词、0 禁用词', () => {
  const d = offlineCard.data;
  const staticTargets = [
    ['name', d.name],
    ['description', d.description],
    ['personality', d.personality],
    ['scenario', d.scenario],
    ['first_mes', d.first_mes],
    ['mes_example', d.mes_example],
    ...d.character_book.entries.map(e => ['worldbook:' + e.comment, e.content])
  ];

  for (const [loc, text] of staticTargets) {
    for (const w of BANNED_WORDS) {
      assert.equal(text.includes(w), false, `[禁用词] ${loc} 命中「${w}」`);
    }
    for (const g of GENRE_LEAKS) {
      assert.equal(text.includes(g), false, `[串味词] ${loc} 命中「${g}」`);
    }
    for (const m of MODERN_SPOILERS) {
      assert.equal(text.includes(m), false, `[现代剧透] ${loc} 提前泄露「${m}」`);
    }
    for (const s of META_SPOILERS) {
      const hit = s instanceof RegExp ? s.test(text) : text.includes(s);
      assert.equal(hit, false, `[出戏/破表剧透] ${loc} 命中「${s}」`);
    }
  }
});

test('3. 开场白与范例状态块零告警通过解析器与对白气泡正则', () => {
  const fm = offlineCard.data.first_mes;
  const parsed = PARSE.parseStatusBlock(fm, 'fantasy');
  assert.equal(parsed.found, true);
  assert.equal(parsed.diagnostics.length, 0, '开场白状态块不应有诊断告警：' + parsed.diagnostics.join(','));
  assert.equal(parsed.patch.loc, 'inn');
  assert.equal(parsed.patch.period, '傍晚');
  assert.equal(parsed.patch.watch, 'normal');

  const snap = PARSE.extractEmbeddedSnapshot(fm);
  assert.ok(snap && snap.r === 'fantasy' && snap.b === 85 && snap.w === 'normal');

  const rx3 = buildRegexScripts()[3];
  const rendered = applyRegexScript(rx3, fm);
  assert.ok(rendered.includes('data-speaker="伊丝娜"') && rendered.includes('data-speaker="妮丝"'));

  const exParsed = PARSE.parseStatusBlock(offlineCard.data.mes_example, 'fantasy');
  assert.equal(exParsed.found, true);
  assert.equal(exParsed.diagnostics.length, 0);
});

test('4. 离线完整版与图链轻版 IIFE 运行库独立 VM 沙盒启动验收', () => {
  for (const [mode, card] of [['offline', offlineCard], ['light', lightCard]]) {
    const scriptCode = card.data.extensions.tavern_helper.scripts[0].content;
    const sandbox = { console, Object, Array, JSON, Math, Number, String, Boolean, RegExp, Error, Date };
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptCode, sandbox, { filename: 'hosp_runtime_' + mode + '.js' });

    for (const sym of [
      'HOSP_CORE_STORE', 'HOSP_APP_DATA', 'HOSP_APP_PARSE', 'HOSP_APP_RULES',
      'HOSP_APP_WORLDBOOK', 'HOSP_APP_LEDGER', 'HOSP_APP_ADAPTER', 'HOSP_APP_HUD',
      'HOSP_ACTIVE_ADAPTER', 'HOSP_ACTIVE_HUD'
    ]) {
      assert.ok(sandbox[sym], `${mode} 运行库缺少全局导出 ${sym}`);
    }
    assert.equal(sandbox.HOSP_PREINJECTED_PACKS.length, 17, '运行库须内嵌 17 组动态世界书与导演台本包');

    const assetKeys = Object.keys(sandbox.HOSP_UI_ASSETS || {});
    if (mode === 'offline') {
      assert.equal(assetKeys.length, 13, '离线版须内嵌全部 13 件 WebP Data URI');
      for (const k of assetKeys) {
        assert.ok(sandbox.HOSP_UI_ASSETS[k].startsWith('data:image/webp;base64,'));
      }
    } else {
      assert.equal(assetKeys.length, 0, '图链轻版不应内嵌 Base64 图像');
      assert.ok(sandbox.HOSP_UI_CDN_BASE.length > 0, '图链轻版须配置 CDN 前缀');
    }

    const ds = sandbox.HOSP_ACTIVE_ADAPTER.getDisplayState('boot_check');
    assert.equal(ds.displayRealm, 'fantasy');
    assert.equal(ds.bond, 85);
    sandbox.HOSP_ACTIVE_HUD.stop();
    sandbox.HOSP_ACTIVE_ADAPTER.stop();
  }
});

console.log(`\nALL ${passed} CARD GATE SUITES PASSED (100% GREEN).`);
