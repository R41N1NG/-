/**
 * @module      build_pipeline
 * @updated     2026-12-23 22:56
 * @status      active
 * @reason      串联 W09 候选世界书编译、Python Pillow WebP 去语义五级封包与 Spec V2 PNG 封面角色卡封装，一键生成可直接导入酒馆的带封面测试卡与防剧透图包
 * @deps        png_card_codec, build_w09
 * @provides    { runAssetAndCardPipeline, DEFAULT_OUT_DIR }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const { encodePngCard } = require('./png_card_codec.cjs');
const { buildW09, compileW09Artifacts } = require('../../讨论归档/世界书重构/W09/build_w09.cjs');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_OUT_DIR = path.join(PROJECT_ROOT, 'dist-tmp', 'v02_art_pack');
const PYTHON_EXE = 'C:\\WINDOWS\\py.exe';
const PNG_CARD_FILENAME = '霜叶谷的初雪_W09_测试卡.png';

const _sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

/**
 * 执行完整美术 WebP 去语义分包与 Spec V2 PNG 角色卡合成
 * @param {string} [outDir=DEFAULT_OUT_DIR]
 * @returns {Object} 构建摘要清单
 */
function runAssetAndCardPipeline(outDir = DEFAULT_OUT_DIR) {
  // 1. 先确保 W09 静态候选卡与动态反向注入包处于最新编译状态
  const w09Manifest = buildW09();
  const { staticCard, dynamicBundle } = compileW09Artifacts();

  // 2. 调用 Python Pillow 编译 255 件正式运行 WebP、去语义 CDN 目录、OKHPK001 单文件图包与缩放封面底图
  const pyScript = path.join(__dirname, 'encode_assets.py');
  const stdout = execFileSync(PYTHON_EXE, [pyScript, outDir], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024
  }).trim();
  const artSummary = JSON.parse(stdout.split(/\r?\n/).pop());

  // 3. 将 W09 静态基座角色卡 JSON 写入封面 PNG 的 tEXt(chara) 数据块，产出带正式封面的酒馆可导入 PNG 卡
  const coverBaseBuf = fs.readFileSync(path.join(outDir, artSummary.cover.file));
  const cardPngBuf = encodePngCard(coverBaseBuf, staticCard);
  const cardPngPath = path.join(outDir, PNG_CARD_FILENAME);
  fs.writeFileSync(cardPngPath, cardPngBuf);

  // 同步拷贝一份动态反向注入包至同目录，供后续前端与状态机运行时同源读取
  fs.writeFileSync(
    path.join(outDir, '动态反向注入包_W09.json'),
    JSON.stringify(dynamicBundle, null, 2) + '\n',
    'utf8'
  );

  const report = {
    version: staticCard.data.character_version,
    outDir,
    pngCard: {
      file: PNG_CARD_FILENAME,
      bytes: cardPngBuf.length,
      sha256: _sha256(cardPngBuf),
      w09StaticJsonSha256: w09Manifest.staticCard.sha256
    },
    artPack: artSummary
  };
  fs.writeFileSync(path.join(outDir, 'build_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  return report;
}

if (require.main === module) {
  const report = runAssetAndCardPipeline();
  console.log(
    'Pipeline OK:',
    report.pngCard.file, '(' + (report.pngCard.bytes / 1024).toFixed(1) + ' KB) |',
    report.artPack.packFile, '(' + (report.artPack.packBytes / (1024 * 1024)).toFixed(2) + ' MB,',
    report.artPack.totalCompiledAssets, 'WebP assets)'
  );
}

module.exports = {
  DEFAULT_OUT_DIR,
  PNG_CARD_FILENAME,
  runAssetAndCardPipeline
};
