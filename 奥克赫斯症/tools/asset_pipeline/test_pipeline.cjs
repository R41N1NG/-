/**
 * @module      test_pipeline
 * @updated     2026-12-24 12:18
 * @status      active
 * @reason      怀表 21 景内盖原图已解压入库 assets/怀表/，同步更新资产期望计数至 276 件（255 + 21 景怀表内盖，待接入槽位清零）
 * @deps        png_card_codec, build_pipeline, build_w09
 * @provides    { runPipelineTests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const { decodePngCard } = require('./png_card_codec.cjs');
const { DEFAULT_OUT_DIR, PNG_CARD_FILENAME, runAssetAndCardPipeline } = require('./build_pipeline.cjs');
const { compileW09Artifacts } = require('../../讨论归档/世界书重构/W09/build_w09.cjs');

const SPOILER_FILENAME_OR_INDEX_RE = /西幻|现代|医院|病房|圣白桦|住院|康复|母亲|公主|童年|车祸|守夜|退稿|妮丝|伊丝娜|奥罗拉|古兰|游泳课/;

function runPipelineTests() {
  const report = runAssetAndCardPipeline(DEFAULT_OUT_DIR);
  const { staticCard } = compileW09Artifacts();

  // 1. PNG 角色卡 CRC32 与 Spec V2 JSON 往返无损解码核验
  const pngPath = path.join(DEFAULT_OUT_DIR, PNG_CARD_FILENAME);
  const decodedCard = decodePngCard(fs.readFileSync(pngPath));
  assert.deepEqual(decodedCard, staticCard, '从 PNG tEXt(chara) 解码出的角色卡对象必须与 W09 静态候选 JSON 逐字段一致');

  // 2. 资产计数与备选/限定参考剔除核验（135 衣橱原画剔除 9 备选 + 2 限定参考 = 124 正式图；加 24 姿态 + 107 头像 = 255 件）
  assert.equal(report.artPack.byKind.pose, 24, '西幻常服六姿态应为 24 件');
  assert.equal(report.artPack.byKind.avatar, 107, '西幻气泡表情头像应为 107 件');
  assert.equal(report.artPack.byKind.outfit, 123, '四人正式衣橱主图应为 123 件（已剔除 9 备选 + 2 限定参考）');
  assert.equal(report.artPack.byKind.cg, 1, '共用双人彩蛋 CG 应为 1 件');
  assert.equal(report.artPack.byKind.watch, 21, '两界 21 景怀表内盖应全部入库编入');
  assert.equal(report.artPack.excludedReferenceAndAlternates, 11, '必须自动隔离 11 张备选稿与画风限定参考稿');
  assert.equal(report.artPack.totalCompiledAssets, 276, '当前已入库正式运行美术应为 276 件');
  assert.equal(report.artPack.pendingWatchSlotsCount, 0, '21 景怀表内盖入库后待接入槽位应清零');

  // 3. D27/D28 去语义防剧透核验：CDN 文件名与运行期索引全文零中文角色名、零现代/病房/康复/身世剧透词
  const cdnFiles = fs.readdirSync(path.join(DEFAULT_OUT_DIR, 'cdn_webp'));
  assert.equal(cdnFiles.length, 276);
  for (const fname of cdnFiles) {
    assert.match(fname, /^k_[0-9a-f]{12}\.webp$/, '对外图链文件名必须为去语义短哈希: ' + fname);
  }
  const runtimeIndexRaw = fs.readFileSync(path.join(DEFAULT_OUT_DIR, 'runtime_asset_index.json'), 'utf8');
  assert.doesNotMatch(runtimeIndexRaw, SPOILER_FILENAME_OR_INDEX_RE, '运行期美术索引不得包含角色中文名或现代/住院/康复/身世剧透词');

  // 4. 五级可见域分级核验：古兰 H01-H05 童年与妮丝 M22 康复照必须被锁在最高的 tier 5，第一幕 tier 1 绝无 w1（现代）资源
  const runtimeIndex = JSON.parse(runtimeIndexRaw);
  for (const [slot, meta] of Object.entries(runtimeIndex.slots)) {
    if (meta.tier <= 2) {
      assert.equal(meta.world, 'w0', 'Tier 1-2 前期可见资源严禁混入现代(w1)资产: ' + slot);
    }
  }
  assert.equal(runtimeIndex.slots['outfit.w0.c4.h01'].tier, 5, '古兰母亲 H01 必须锁定在 tier 5');
  assert.equal(runtimeIndex.slots['outfit.w1.c1.m22'].tier, 5, '妮丝康复纪念 M22 必须锁定在 tier 5');
  assert.equal(runtimeIndex.slots['outfit.w1.c1.m18'].tier, 3, '现代住院常服 M18 应归入第二幕后解锁的 tier 3');
  assert.equal(runtimeIndex.slots['avatar.w0.c1.dazed_a'].tier, 2, '19A 特殊近景头像不应进入第一幕默认 tier 1 常规表情池');

  // 5. OKHPK001 单文件二进制容器魔数头与 O(1) 字节切片逐字节还原核验
  const packBuf = fs.readFileSync(path.join(DEFAULT_OUT_DIR, 'okh_media_v1.dat'));
  assert.equal(packBuf.subarray(0, 8).toString('ascii'), 'OKHPK001', '单文件本地图包必须以 OKHPK001 非图片魔数开头');
  const tocLen = packBuf.readUInt32BE(8);
  const tocObj = JSON.parse(packBuf.subarray(12, 12 + tocLen).toString('utf8'));
  assert.equal(tocObj.count, 276);

  for (const sampleSlot of ['pose.w0.c1.daily', 'avatar.w0.c2.wink', 'outfit.w0.c1.w13', 'outfit.w1.c4.m01', 'cg.w1.cg01']) {
    const meta = runtimeIndex.slots[sampleSlot];
    assert.ok(meta, '缺少关键抽样槽位: ' + sampleSlot);
    const sliced = packBuf.subarray(meta.dataOffset, meta.dataOffset + meta.length);
    const cdnBytes = fs.readFileSync(path.join(DEFAULT_OUT_DIR, 'cdn_webp', meta.token + '.webp'));
    assert.equal(sliced.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(sliced.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(sliced.equals(cdnBytes), '单文件图包 O(1) 切片结果必须与独立 WebP 文件逐字节一致: ' + sampleSlot);
  }

  return report;
}

if (require.main === module) {
  const report = runPipelineTests();
  console.log(
    'Asset & PNG Card Pipeline 5/5 suites PASS:',
    report.pngCard.file, '(' + Math.round(report.pngCard.bytes / 1024) + ' KB) +',
    report.artPack.packFile, '(' + (report.artPack.packBytes / (1024 * 1024)).toFixed(2) + ' MB, 276 WebP, 5 tiers)'
  );
}

module.exports = { runPipelineTests };
