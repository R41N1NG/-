/**
 * @module      test_v05
 * @updated     2026-12-25 13:48
 * @status      active
 * @reason      验收 v0.5 演出与美术闭环：双体量打包与去语义 .okhp 图包、D78 全 21 幅怀表内盖与庆典退日常、D104 第三人最多两立绘、双侧按需密封切换与回退卸载、无图/断图安全降级
 * @deps        build_ui_card, png_card_codec
 * @provides    { runV05Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const { OUT, CARD_BASENAME, LITE_CARD_BASENAME, OKHP_FILENAME } = require('./build_ui_card.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(__dirname, 'src');
const DIST_DIR = path.join(ROOT, 'card', 'dist');

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const BANNED_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;

function _sha256Buf(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function _loadFrontendPure(files) {
  const sandbox = {
    OKH: {},
    Object: Object, Array: Array, String: String, Number: Number, Boolean: Boolean,
    RegExp: RegExp, Math: Math, Set: Set, Map: Map, Promise: Promise,
    Uint8Array: Uint8Array, TextDecoder: TextDecoder, encodeURIComponent: encodeURIComponent
  };
  vm.createContext(sandbox);
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    vm.runInContext(fs.readFileSync(path.join(SRC_DIR, file), 'utf8'), sandbox, { filename: file });
  }
  return sandbox.OKH;
}

function _createMiniDoc() {
  function _makeClassList() {
    const set = new Set();
    return {
      add: function () { for (let i = 0; i < arguments.length; i++) set.add(arguments[i]); },
      remove: function () { for (let i = 0; i < arguments.length; i++) set.delete(arguments[i]); },
      toggle: function (cls, force) {
        if (force === undefined) { if (set.has(cls)) { set.delete(cls); return false; } set.add(cls); return true; }
        if (force) set.add(cls); else set.delete(cls);
        return Boolean(force);
      },
      contains: function (cls) { return set.has(cls); }
    };
  }
  function _makeStyle() {
    const map = {};
    return {
      setProperty: function (k, v) { map[k] = String(v); },
      removeProperty: function (k) { delete map[k]; },
      getPropertyValue: function (k) { return map[k] || ''; },
      cssText: ''
    };
  }
  function _createEl(tag) {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      className: '',
      classList: _makeClassList(),
      dataset: {},
      style: _makeStyle(),
      attrs: {},
      children: [],
      hidden: false,
      textContent: '',
      innerHTML: '',
      setAttribute: function (k, v) { el.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(el.attrs, k) ? el.attrs[k] : null; },
      appendChild: function (c) { el.children.push(c); return c; },
      replaceChildren: function () { el.children.length = 0; },
      remove: function () {},
      querySelector: function (sel) {
        if (sel === 'img.on') {
          return el.children.find(function (c) { return c.tagName === 'IMG' && c.classList.contains('on'); }) || null;
        }
        return null;
      }
    };
    return el;
  }
  return {
    documentElement: _createEl('html'),
    body: _createEl('body'),
    createElement: _createEl
  };
}

async function runV05Tests() {
  // ── 组 1：双体量产物（离线完整版 + <4.5MB 图包轻版 + 去语义 .okhp）与零剧透校验 ──
  const fullPngPath = path.join(DIST_DIR, CARD_BASENAME + '.png');
  const litePngPath = path.join(DIST_DIR, LITE_CARD_BASENAME + '.png');
  const okhpPath = path.join(DIST_DIR, OKHP_FILENAME);
  const manifestPath = path.join(DIST_DIR, 'manifest_v04_ui.json');

  assert.ok(fs.existsSync(fullPngPath), '缺少离线完整版 PNG');
  assert.ok(fs.existsSync(litePngPath), '缺少图包轻版 PNG');
  assert.ok(fs.existsSync(okhpPath), '缺少去语义离线图包 .okhp');

  const fullPngBuf = fs.readFileSync(fullPngPath);
  const litePngBuf = fs.readFileSync(litePngPath);
  const okhpBuf = fs.readFileSync(okhpPath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.match(manifest.version, /^(?:0\.8\.0-v05|1\.0\.0-v0[7-9]|1\.1\.0)$/);
  assert.equal(manifest.pngSha256, _sha256Buf(fullPngBuf));
  assert.equal(manifest.litePngSha256, _sha256Buf(litePngBuf));
  assert.equal(manifest.okhpSha256, _sha256Buf(okhpBuf));
  assert.ok(litePngBuf.length < 4.5 * 1024 * 1024, '图包轻版 PNG 应小于 4.5 MB，实测: ' + litePngBuf.length);

  // 去语义 .okhp 核验：固定魔数、不可在文件管理器中直接解析出任何 WEBP/PNG 或明文剧透词
  assert.equal(okhpBuf.subarray(0, 6).toString('binary'), 'OKHP1\x00', '.okhp 魔数须为 OKHP1\\0');
  assert.equal(okhpBuf.includes(Buffer.from('WEBP')), false, '.okhp 二进制体不得裸露 WEBP 头');
  assert.equal(okhpBuf.includes(Buffer.from('\x89PNG')), false, '.okhp 二进制体不得裸露 PNG 头');
  assert.equal(okhpBuf.includes(Buffer.from('第七特护病房', 'utf8')), false, '.okhp 二进制体不得裸露中文地点明文');

  const fullCard = decodePngCard(fullPngBuf);
  const liteCard = decodePngCard(litePngBuf);
  assert.equal(fullCard.data.character_version, manifest.version);
  assert.equal(liteCard.data.character_version, manifest.version);
  assert.equal(fullCard.data.extensions.okh_ui.packMode, 'full');
  assert.equal(liteCard.data.extensions.okh_ui.packMode, 'lite');

  const fullJsonText = fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8');
  const liteJsonText = fs.readFileSync(path.join(OUT, LITE_CARD_BASENAME + '.json'), 'utf8');
  assert.equal(SPOILER_RE.exec(fullJsonText), null, '完整版卡面 JSON 严禁出现任何剧透词');
  assert.equal(SPOILER_RE.exec(liteJsonText), null, '轻版卡面 JSON 严禁出现任何剧透词');
  assert.equal(BANNED_RE.exec(fullJsonText), null, '完整版卡面 JSON 严禁出现禁用词');
  assert.equal(BANNED_RE.exec(liteJsonText), null, '轻版卡面 JSON 严禁出现禁用词');
  console.log('1/6 双体量（完整版 ' + (fullPngBuf.length / 1048576).toFixed(2) + ' MB / 轻版 ' + (litePngBuf.length / 1048576).toFixed(2) + ' MB < 4.5 MB）与去语义 .okhp 防剧透核验通过');

  // ── 组 2：D78 全 21 幅怀表内盖与庆典散场回退日常景 ──
  const OKH = _loadFrontendPure(['okh_ui_shot.js', 'okh_ui_scene.js', 'okh_ui_assets.js', 'okh_ui_stage.js']);
  const fullAssets = OKH.assets.createAssetIndex(fullCard.data.extensions.okh_ui.assets, null);

  for (let i = 1; i <= 13; i++) {
    const id = 'i' + String(i).padStart(2, '0');
    assert.ok(fullAssets.inlay(id).startsWith('data:image/webp;base64,'), '缺少 r1 怀表内盖: ' + id);
  }
  for (let i = 2; i <= 13; i++) {
    const tid = 't' + String(i).padStart(2, '0');
    assert.ok(fullAssets.tile(tid).startsWith('data:image/webp;base64,'), '缺少 r1 怀表底纹: ' + tid);
  }
  const inlayCases = [
    ['清晨拐进街角面包铺买热腾腾的面包。', 'i02'],
    ['两人踩着积雪走上松林溪木桥。', 'i03'],
    ['傍晚在雪夜温泉池边暖手。', 'i04'],
    ['冬日庆典广场挂满彩灯。', 'i05'],
    ['妮丝说起王都魔法学院的塔楼。', 'i06'],
    ['远眺暖海港边的海边灯塔。', 'i08'],
    ['摊开草稿走进术式研究室。', 'i09'],
    ['推门走进冒险者公会大厅看委托木板。', 'i10'],
    ['雪后阳光穿过教堂彩窗。', 'i11'],
    ['夜里在林间营地生起篝火。', 'i12']
  ];
  for (const [txt, expectedInlay] of inlayCases) {
    const ov = OKH.scene.detectInlayOverride(txt, OKH.scene.getScene('s04', 'r1'), 'r1');
    assert.ok(ov && ov.inlay === expectedInlay, '怀表内盖情境路由失败: ' + txt);
  }
  const afterFestival = OKH.scene.detectInlayOverride('冬日庆典已经结束，广场撤掉了彩灯，恢复了往常的青石路面。', OKH.scene.getScene('s04', 'r1'), 'r1');
  assert.equal(afterFestival, null, 'D78 庆典散场后应退回日常地点内盖，不滞留庆典图');
  console.log('2/6 D78 第一生活侧全部 13 幅内盖、12 幅底纹路由及庆典散场回退核验通过');

  // ── 组 3：D104 第三人插话同屏最多 2 张立绘与说话人高亮 ──
  const fourWay = [
    { who: 'c1', emo: 'smile' },
    { who: 'c2', emo: 'smirk' },
    { who: 'c3', emo: 'reassure' },
    { who: 'c4', emo: 'neutral' },
    { who: 'c1', emo: 'pout' }
  ];
  const shots = OKH.shot.computeShots(fourWay, fullAssets.poseOf);
  for (let i = 0; i < shots.length; i++) {
    assert.ok(shots[i].slots.length >= 1 && shots[i].slots.length <= 2, '任意对白同屏立绘数不得超过 2');
    assert.ok(shots[i].slots.includes(shots[i].active), '当前说话人须在舞台槽位中');
  }
  assert.deepEqual(Array.from(shots[2].slots), ['c3', 'c2'], '第三人插话应替换未发声槽位而非堆三立绘');
  console.log('3/6 D104 四人轮番插话始终最多 2 张立绘且当前说话人准确高亮核验通过');

  // ── 组 4：r1 -> r2 -> r1 双侧密封解码、8 景 8 内盖 24 肖像切换与回退零残留 ──
  assert.equal(fullAssets.getActiveRealm(), 'r1');
  assert.equal(fullAssets.isFramedMode(), false);
  assert.equal(fullAssets.getR2SceneDefs(), null, 'r1 未激活时不得暴露 r2 场景定义');
  assert.equal(fullAssets.inlay('i14'), '', 'r1 未激活时不得返回 r2 内盖');

  const r2Defs = fullAssets.setActiveRealm('r2');
  assert.ok(r2Defs && Object.keys(r2Defs).length === 8, 'r2 激活后须解码出 8 处场景定义');
  OKH.scene.registerDynamicScenes(r2Defs);
  assert.equal(fullAssets.isFramedMode(), false, 'r2 现已升级为与西幻同规格的 24 张真透明底立绘，不再套画框卡');
  assert.equal(OKH.scene.listScenes('r2').length, 8);
  for (let i = 14; i <= 21; i++) {
    const sid = 's' + i;
    const iid = 'i' + i;
    const tid = 't' + i;
    assert.ok(fullAssets.sceneBg(sid).startsWith('data:image/webp;base64,'), '缺少 r2 场景底画: ' + sid);
    assert.ok(fullAssets.inlay(iid).startsWith('data:image/webp;base64,'), '缺少 r2 怀表内盖: ' + iid);
    assert.ok(fullAssets.tile(tid).startsWith('data:image/webp;base64,'), '缺少 r2 底纹: ' + tid);
  }
  for (const who of ['c1', 'c2', 'c3', 'c4']) {
    for (const pk of ['daily', 'playful', 'shy', 'serious', 'displeased', 'downcast']) {
      assert.ok(fullAssets.pose(who, pk).startsWith('data:image/webp;base64,'), '缺少 r2 肖像: ' + who + '/' + pk);
    }
    assert.notEqual(fullAssets.info(who).rank, fullCard.data.extensions.okh_ui.assets.chars.find(c => c.code === who).rank, 'r2 身份职称应自动切换');
  }
  assert.notEqual(fullAssets.userRank('二阶正规冒险者'), '二阶正规冒险者');
  assert.equal(OKH.scene.detectSingleTextInRealm('深秋午后，两人沿着雨夜车站站台屋檐走去。', 'r2'), 's18');
  assert.equal(OKH.scene.detectSingleTextInRealm('周六下午逛进老街旧书店翻看笔记。', 'r2'), 's20');

  // 换版/回退回第一幕：立即卸载 r2 动态场景与状态，零残留
  fullAssets.setActiveRealm('r1');
  OKH.scene.clearDynamicScenes();
  assert.equal(fullAssets.isFramedMode(), false);
  assert.equal(fullAssets.inlay('i14'), '', '退回 r1 后不得再返回 r2 内盖');
  assert.equal(fullAssets.hasOutfit('c1', 'winter'), true, '退回 r1 后妮丝冬装须完好可用');
  assert.equal(OKH.scene.listScenes('r2').every(s => s.realm === 'r1'), true, '清理动态场景后不再残留 r2 场景');
  console.log('4/6 r1 -> r2 -> r1 密封解码（8 景 + 8 内盖 + 24 肖像 + 身份切装）及回退零残留核验通过');

  // ── 组 5：图包轻版无图安全降级 + .okhp 一键导入还原 + 坏包拦截 + 缓存清除 ──
  const liteAssets = OKH.assets.createAssetIndex(liteCard.data.extensions.okh_ui.assets, null);
  assert.equal(liteAssets.packStatus().mode, 'lite');
  assert.equal(liteAssets.packStatus().loaded, false);
  assert.equal(liteAssets.pose('c1', 'daily'), '', '轻版未导入图包前立绘应为空以触发安全占位');
  assert.equal(liteAssets.sceneBg('s01'), '', '轻版未导入图包前场景大图应为空');
  assert.ok(liteAssets.avatar('c1', 'smile').startsWith('data:image/webp;base64,'), '轻版须保留全部气泡头像');
  assert.ok(liteAssets.watchLayer('shell').startsWith('data:image/webp;base64,'), '轻版须保留怀表壳体');

  const badRes = await liteAssets.importExternalPack(new Uint8Array([1, 2, 3, 4]));
  assert.equal(badRes.ok, false, '非法图包文件须安全拒绝且不抛错');

  const okRes = await liteAssets.importExternalPack(new Uint8Array(okhpBuf));
  assert.equal(okRes.ok, true, '合法 .okhp 离线图包导入须成功');
  assert.equal(liteAssets.packStatus().loaded, true);
  assert.ok(liteAssets.pose('c1', 'daily').startsWith('data:image/webp;base64,'));
  assert.ok(liteAssets.pose('c1', 'daily', 'winter').startsWith('data:image/webp;base64,'));
  assert.ok(liteAssets.inlay('i05').startsWith('data:image/webp;base64,'));
  const liteR2 = liteAssets.setActiveRealm('r2');
  assert.ok(liteR2 && Object.keys(liteR2).length === 8 && liteAssets.pose('c4', 'serious').startsWith('data:image/webp;base64,'));

  await liteAssets.clearCachedPack();
  liteAssets.setActiveRealm('r1');
  assert.equal(liteAssets.packStatus().loaded, false);
  assert.equal(liteAssets.pose('c1', 'daily'), '', '清除图包缓存后应洁净退回轻版占位态');
  console.log('5/6 图包轻版无图安全降级、坏包拒绝、.okhp 完整还原与缓存清除闭环核验通过');

  // ── 组 6：舞台断图 onerror 安全降级与画框肖像模式（data-framed）闭环 ──
  const doc = _createMiniDoc();
  const stage = OKH.stage.createStage(doc, fullAssets, {});
  stage.applyScene(OKH.scene.getScene('s01', 'r1'), '09:42', false, '初雪');
  stage.render({ slots: ['c1'], active: 'c1', poses: { c1: 'daily' } }, { hasPrev: false, hasNext: true }, { c1: 'winter' });
  const c1Box = stage.root.children.find(c => c.className === 'okh-actors').children[0];
  assert.equal(c1Box.dataset.framed, '0');
  assert.equal(c1Box.dataset.outfit, 'winter');
  assert.equal(c1Box.classList.contains('is-fallback'), false);

  // 模拟图片加载失败触发断图兜底
  assert.equal(stage.simulateBrokenImage('c1'), true);
  assert.equal(c1Box.classList.contains('is-fallback'), true, '图片加载失败应自动切为文字/头像占位，零裂图');

  // 切入 r2 后验证已升级为真透明全身立绘（data-framed="0" 且保留透明通道受光遮罩）
  const r2Defs2 = fullAssets.setActiveRealm('r2');
  OKH.scene.registerDynamicScenes(r2Defs2);
  stage.applyScene(OKH.scene.getScene('s14', 'r2'), '10:15', false, '深秋');
  stage.render({ slots: ['c1', 'c3'], active: 'c1', poses: { c1: 'daily', c3: 'daily' } }, { hasPrev: true, hasNext: false }, {});
  assert.equal(c1Box.dataset.framed, '0', 'r2 24 张真透明立绘须启用 data-framed="0" 与西幻一致的无框立绘舞台');
  assert.ok(c1Box.style.getPropertyValue('--okh-src').indexOf('data:image/webp;base64,') >= 0, '真透明模式应挂载 --okh-src 受光遮罩');
  fullAssets.setActiveRealm('r1');
  OKH.scene.clearDynamicScenes();
  stage.destroy();
  console.log('6/6 舞台断图 onerror 柔和降级与双侧全透明立绘舞台切换核验通过');
}

if (require.main === module) {
  runV05Tests().catch(function (err) {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runV05Tests: runV05Tests };
