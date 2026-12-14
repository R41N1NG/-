/**
 * build.cjs — 从奥森德/src 的核心与解耦应用模块生成运行合订本与自动启动版
 *
 * 修改任何模块源码后，运行本脚本重新生成：
 *   1) 奥森德/dist/okh_complete.js（纯运行库）
 *   2) 奥森德/dist/okh_complete_autostart.js（附带 autostart.js，可单文件导入酒馆助手）
 *
 * 运行：node 奥森德/scripts/build.cjs
 */

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { loadBubbleAvatars } = require('./build_bubble.cjs')
const { extractPreinjectedPacks } = require('./build_worldbook.cjs')
const { compileDossiers } = require('./build_dossiers.cjs')

const ROOT = path.resolve(__dirname, '..', '..')          // 项目根
const SRC = path.join(ROOT, '奥森德', 'src')
const OUT_DIR = process.env.OKH_BUILD_DIR ? path.resolve(process.env.OKH_BUILD_DIR) : path.join(ROOT, '奥森德', 'dist')
const OUT = path.join(OUT_DIR, 'okh_complete.js')
const OUT_AUTO = path.join(OUT_DIR, 'okh_complete_autostart.js')
const AUTOSTART_FILE = path.join(__dirname, 'autostart.js')

const CORE = [
  'okh_utils',
  'okh_rules',
  'okh_activity',
  'okh_effects',
  'okh_events',
  'okh_nodes',
  'okh_turn',
  'okh_api',
  'okh_adapter'
]

const APP = [
  'okh_app_assets',
  'okh_bubble_side',
  'okh_app_tags',
  'okh_app_skills',
  'okh_app_ruins',
  'okh_app_echo_format',
  'okh_app_echoes',
  'okh_app_data',
  'okh_app_adventure',
  'okh_app_daily',
  'okh_app_rules',
  'okh_app_time',
  'okh_app_migrate',
  'okh_app_album',
  'okh_app_config',
  'okh_app_world',
  'okh_app_worldbook',
  'okh_app_adapter',
  'okh_app_parse',
  'okh_app_hook',
  'okh_app_flags',
  'okh_app_debug',
  'okh_app_map',
  'okh_app_opening',
  'okh_app_hud',
  'okh_app_entry'
]

const EXPECTED = [...CORE, ...APP]
const HEADER = '// GENERATED: 修改 core/、app/ 后重新运行构建，不直接编辑合订本。'

const UI_ASSET_MAP = [
  ['__OKH_UI_JOURNAL_BG__', 'assets/ui/journal_bg_1.webp', 'image/webp'],
  ['__OKH_UI_DARK_PARCHMENT__', 'assets/ui/dark_parchment_bg.webp', 'image/webp'],
  ['__OKH_UI_FOOTER_ACCENT__', 'assets/ui/footer_accent.png', 'image/png'],
  ['__OKH_UI_WAX_SEAL__', 'assets/ui/wax_seal_3d.svg', 'image/svg+xml'],
  ['__OKH_HUD_COVER_BG__', 'assets/ui/okh-hud/opt/cover_bg.webp', 'image/webp'],
  ['__OKH_HUD_PAGE_BG__', 'assets/ui/okh-hud/opt/page_bg.webp', 'image/webp'],
  ['__OKH_HUD_FRAME_9SLICE__', 'assets/ui/okh-hud/opt/frame_9slice.webp', 'image/webp'],
  ['__OKH_HUD_DIVIDER__', 'assets/ui/okh-hud/opt/divider.webp', 'image/webp'],
  ['__OKH_HUD_SEAL_WAX__', 'assets/ui/okh-hud/opt/seal_wax.webp', 'image/webp'],
  ['__OKH_HUD_SEAL_ECHO__', 'assets/ui/okh-hud/opt/seal_echo.webp', 'image/webp'],
  ['__OKH_HUD_ICON_HOURGLASS__', 'assets/ui/okh-hud/opt/icon_hourglass.webp', 'image/webp'],
  ['__OKH_HUD_ICON_COINS__', 'assets/ui/okh-hud/opt/icon_coins.webp', 'image/webp'],
  ['__OKH_HUD_ICON_COMPASS__', 'assets/ui/okh-hud/opt/icon_compass.webp', 'image/webp'],
  ['__OKH_HUD_ICON_JOURNAL__', 'assets/ui/okh-hud/opt/icon_journal.webp', 'image/webp'],
  ['__OKH_HUD_ICON_PERSON__', 'assets/ui/okh-hud/opt/icon_person.webp', 'image/webp'],
  ['__OKH_HUD_ICON_CRYSTAL__', 'assets/ui/okh-hud/opt/icon_crystal.webp', 'image/webp'],
  ['__OKH_HUD_ICON_GOBLET__', 'assets/ui/okh-hud/opt/icon_goblet.webp', 'image/webp'],
  ['__OKH_HUD_ORB_OUTER__', 'assets/ui/okh-hud/opt/orb_ring_outer.webp', 'image/webp'],
  ['__OKH_HUD_ORB_INNER__', 'assets/ui/okh-hud/opt/orb_ring_inner.webp', 'image/webp'],
  ['__OKH_HUD_PORTRAIT_FRAME__', 'assets/ui/okh-hud/opt/portrait_frame.webp', 'image/webp'],
  ['__OKH_HUD_PORTRAIT_PH__', 'assets/ui/okh-hud/opt/portrait_placeholder.webp', 'image/webp'],
  ['__OKH_HUD_DARK_PAGE_BG__', 'assets/ui/okh-hud/opt/dark_page_bg.webp', 'image/webp'],
  ['__OKH_HUD_DOSSIER_HEADER__', 'assets/ui/okh-hud/opt/dossier_header.webp', 'image/webp'],
  ['__OKH_HUD_BTN_PLAQUE__', 'assets/ui/okh-hud/opt/btn_plaque.webp', 'image/webp'],
  ['__OKH_HUD_PROGRESS_FRAME__', 'assets/ui/okh-hud/opt/progress_frame.webp', 'image/webp'],
  ['__OKH_HUD_ICON_SWORDS__', 'assets/ui/okh-hud/opt/icon_swords.webp', 'image/webp'],
  ['__OKH_HUD_ICON_BAG__', 'assets/ui/okh-hud/opt/icon_bag.webp', 'image/webp'],
  ['__OKH_HUD_ICON_LOCK__', 'assets/ui/okh-hud/opt/icon_lock.webp', 'image/webp'],
  ['__OKH_HUD_ICON_EYE__', 'assets/ui/okh-hud/opt/icon_eye.webp', 'image/webp'],
  ['__OKH_HUD_ICON_SCROLL__', 'assets/ui/okh-hud/opt/icon_scroll.webp', 'image/webp'],
  ['__OKH_HUD_ICON_HEART__', 'assets/ui/okh-hud/opt/icon_heart.webp', 'image/webp'],
  ['__OKH_HUD_ICON_WARN__', 'assets/ui/okh-hud/opt/icon_warn.webp', 'image/webp'],
  ['__OKH_HUD_ICON_CHECK__', 'assets/ui/okh-hud/opt/icon_check.webp', 'image/webp'],
  ['__OKH_HUD_ORB_CALM__', 'assets/ui/okh-hud/opt/orb_core_calm.webp', 'image/webp'],
  ['__OKH_HUD_ORB_CORRUPT__', 'assets/ui/okh-hud/opt/orb_core_corrupt.webp', 'image/webp'],
  ['__OKH_HUD_ORB_MIST__', 'assets/ui/okh-hud/opt/orb_mist_layer.webp', 'image/webp'],
  ['__OKH_HUD_ORB_ECHO__', 'assets/ui/okh-hud/opt/orb_echo_layer.webp', 'image/webp'],
  ['__OKH_HUD_BADGE_NOVICE__', 'assets/ui/okh-hud/opt/badge_guild_novice.webp', 'image/webp'],
  ['__OKH_HUD_BADGE_BRONZE__', 'assets/ui/okh-hud/opt/badge_guild_bronze.webp', 'image/webp'],
  ['__OKH_HUD_BADGE_SILVER__', 'assets/ui/okh-hud/opt/badge_guild_silver.webp', 'image/webp'],
  ['__OKH_HUD_BADGE_GOLD__', 'assets/ui/okh-hud/opt/badge_guild_gold.webp', 'image/webp'],
  ['__OKH_HUD_BADGE_MITHRIL__', 'assets/ui/okh-hud/opt/badge_guild_mithril.webp', 'image/webp']
]

const MAP_ASSET_MAP = [
  ['__OKH_MAP_REGION__', '全域图/regional-art.webp', 'image/webp', 'region'],
  ['__OKH_MAP_TOWN__', '镇内图/town-art.webp', 'image/webp', 'town'],
  ['__OKH_MAP_GROUND__', '室内图/断剑与麦酒旅店/ground-scene.webp', 'image/webp', 'ground'],
  ['__OKH_MAP_UPPER__', '室内图/断剑与麦酒旅店/upper-scene.webp', 'image/webp', 'upper'],
  ['__OKH_MAP_JOURNAL__', '手札素材/journal-page.webp', 'image/webp', 'journal'],
  ['__OKH_MAP_INK_FONT__', '字体/map-ink.woff', 'font/woff', null]
]

const DEFAULT_CDN_BASE = (process.env.OKH_CDN_BASE || 'https://raw.githubusercontent.com/R41N1NG/-/main/ntr%E5%A6%B9%E5%A6%B9/assets/cdn').replace(/\/+$/, '')

// 自动扫描 assets/cdn/audio/ 下所有残响音频（始终走外链，不内嵌进 JSON）
function scanEchoAudioMap(cdnBase) {
  const dir = path.join(ROOT, 'assets', 'cdn', 'audio')
  const map = {}
  if (!fs.existsSync(dir)) return map
  for (const name of fs.readdirSync(dir).sort()) {
    const ext = path.extname(name).toLowerCase()
    if (!['.mp3', '.ogg', '.m4a', '.webm'].includes(ext)) continue
    const id = path.basename(name, ext)
    map[id] = `${cdnBase}/audio/${encodeURIComponent(name)}`
  }
  return map
}

function inlineUiAssets(text) {
  let result = text
  for (const [token, relPath, mime] of UI_ASSET_MAP) {
    const full = path.join(ROOT, relPath)
    if (!fs.existsSync(full)) {
      // 上传源码不含旧 UI 纹理：沿用 HUD 相对资源回退，不阻止地图运行库构建。
      console.warn('未提供可选 HUD 素材，保留相对路径：' + relPath)
      result = result.split(token).join(relPath)
      continue
    }
    const b64 = fs.readFileSync(full).toString('base64')
    result = result.split(token).join(`data:${mime};base64,${b64}`)
  }
  return result
}

function inlineMapAssets(text, cdnBase = '') {
  let result = text
  for (const [token, relPath, mime = 'image/webp', cdnKey] of MAP_ASSET_MAP) {
    if (cdnBase && cdnKey) {
      result = result.split(token).join(`${cdnBase}/map/${cdnKey}.webp`)
      continue
    }
    const full = path.join(ROOT, '奥森德', '地图预览', relPath)
    if (!fs.existsSync(full)) throw new Error('缺少地图素材：' + full)
    result = result.split(token).join('data:' + mime + ';base64,' + fs.readFileSync(full).toString('base64'))
  }
  return result
}

function read(dir, name, cdnBase = '') {
  const f = path.join(SRC, dir, name + '.js')
  if (!fs.existsSync(f)) throw new Error('缺少模块：' + f)
  const raw = fs.readFileSync(f, 'utf8')
  if (name === 'okh_app_assets') {
    return raw.replace("'__OKH_ASSETS_CDN_BASE__'", () => JSON.stringify(cdnBase || ''))
  }
  if (name === 'okh_bubble_side') {
    const { images } = loadBubbleAvatars(path.join(ROOT, '奥森德'))
    return raw.replace('/* __OKH_BUBBLE_AVATARS__ */ {}', () => JSON.stringify(images))
  }
  if (name === 'okh_app_album') return raw.replace("'__OKH_ALBUM_CATALOG__'", () => JSON.stringify(JSON.stringify(require('./build_album.cjs').buildCatalog(path.join(ROOT, '奥森德'), cdnBase ? { cdnBase } : {}))))
  if (name === 'okh_app_worldbook') {
    return raw.replace('/* __OKH_PREINJECTED_WORLDBOOK__ */ []', () => JSON.stringify(extractPreinjectedPacks()))
  }
  if (name === 'okh_app_hud') {
    const audioMap = scanEchoAudioMap(cdnBase || DEFAULT_CDN_BASE)
    let hudOut = inlineUiAssets(raw)
      .replace('/* __OKH_DOSSIER_PANELS__ */ {}', () => compileDossiers(path.join(ROOT, '奥森德'), cdnBase ? { cdnBase } : {}))
      .replace('/* __OKH_ECHO_AUDIO_MAP__ */ {}', () => JSON.stringify(audioMap))
    if (cdnBase) {
      for (const key of ['town', 'church', 'inn', 'training_grounds', 'manor', 'casino', 'wilds', 'wilds_camp']) {
        hudOut = hudOut.replace(
          new RegExp(`(\\b${key}:\\s*')data:image/webp;base64,[A-Za-z0-9+/=]+(')`),
          `$1${cdnBase}/scene/${key}.webp$2`
        )
      }
    }
    return hudOut
  }
  if (name === 'okh_app_opening' && cdnBase) {
    return raw.replace(/const ART = "data:image\/webp;base64,[A-Za-z0-9+/=]+"/, () => `const ART = "${cdnBase}/opening/opening_art.webp"`)
  }
  return name === 'okh_app_map' ? inlineMapAssets(raw, cdnBase) : raw
}

// Hashes and generated JSON are identical across Windows and Linux checkouts.
const EOL = '\n'
const SEP = EOL + ';' + EOL

const coreText = CORE.map(n => read('core', n).replace(/\r?\n/g, EOL)).join(SEP)
const appText  = APP.map(n => read('app', n).replace(/\r?\n/g, EOL)).join(SEP)
const output = HEADER + EOL + coreText + SEP + appText
if (/__OKH_UI_[A-Z_]+__/.test(output)) throw new Error('存在未内联的 HUD 素材占位符')
if (/__OKH_MAP_[A-Z_]+__/.test(output)) throw new Error('存在未内联的地图素材占位符')
if (output.includes('__OKH_BUBBLE_AVATARS__')) throw new Error('存在未内联的对白头像占位符')
if (output.includes('__OKH_PREINJECTED_WORLDBOOK__')) throw new Error('存在未内联的预注入世界书占位符')
if (output.includes('__OKH_DOSSIER_PANELS__')) throw new Error('存在未内联的角色档案占位符')

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, output, 'utf8')

// ---------- 自检 ----------
const back = fs.readFileSync(OUT, 'utf8')
if (back !== output) throw new Error('写入回读不一致')

const parts = back.slice((HEADER + EOL).length).split(/(?=\/\*\*\r?\n \* @module )/)
const names = parts.map(p => (p.match(/@module\s+(\S+)/) || [])[1]).filter(Boolean)

if (names.length !== EXPECTED.length) throw new Error('模块数不对：' + names.length + ' !== ' + EXPECTED.length)
if (names.join(',') !== EXPECTED.join(',')) throw new Error('模块顺序不对')

const sha = crypto.createHash('sha256').update(output, 'utf8').digest('hex').toUpperCase()
console.log('已生成：' + OUT)
console.log('模块：' + names.length + ' 个（core ' + CORE.length + ' / app ' + APP.length + '）')
console.log('换行：' + (EOL === '\r\n' ? 'CRLF' : 'LF') + ' · 大小：' + Buffer.byteLength(output, 'utf8') + ' 字节 · SHA-256：' + sha)

if (fs.existsSync(AUTOSTART_FILE)) {
  const autostart = fs.readFileSync(AUTOSTART_FILE, 'utf8').replace(/\r?\n/g, EOL)
  const autoOutput = output + SEP + autostart
  fs.writeFileSync(OUT_AUTO, autoOutput, 'utf8')
  if (fs.readFileSync(OUT_AUTO, 'utf8') !== autoOutput) throw new Error('autostart 版写入回读不一致')
  const autoSha = crypto.createHash('sha256').update(autoOutput, 'utf8').digest('hex').toUpperCase()
  console.log('已生成：' + OUT_AUTO)
  console.log('自动启动版大小：' + Buffer.byteLength(autoOutput, 'utf8') + ' 字节 · SHA-256：' + autoSha)
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'dist', 'okh_complete.js'), output, 'utf8')
  require('./build_card.cjs').buildCard({ runtimePath: OUT_AUTO })
  // 方案 2：同步导出静态图包并生成图链轻版（保留 UI + 物品 + 237 张气泡头像 + 地图字体内嵌，相册/档案/地图/开场走本地→图链→占位）
  const cdnExporter = require('./export_cdn_assets.cjs')
  cdnExporter.exportAll()
  cdnExporter.exportLocalZip()
  const cdnAppText = APP.map(n => read('app', n, DEFAULT_CDN_BASE).replace(/\r?\n/g, EOL)).join(SEP)
  const cdnOutput = HEADER + EOL + coreText + SEP + cdnAppText
  const cdnAutoOutput = cdnOutput + SEP + autostart
  const OUT_CDN = path.join(OUT_DIR, 'okh_complete_cdn.js')
  const OUT_CDN_AUTO = path.join(OUT_DIR, 'okh_complete_autostart_cdn.js')
  fs.writeFileSync(OUT_CDN, cdnOutput, 'utf8')
  fs.writeFileSync(OUT_CDN_AUTO, cdnAutoOutput, 'utf8')
  console.log('已生成图链轻版运行库：' + OUT_CDN + ' · 大小：' + Buffer.byteLength(cdnOutput, 'utf8') + ' 字节')
  require('./build_card.cjs').buildCard({
    runtimePath: OUT_CDN_AUTO,
    outName: '奥克赫斯_图链轻版.json',
    distRuntimeName: 'okh_complete_autostart_cdn.js',
    cdnBase: DEFAULT_CDN_BASE
  })
  require('./build_card_preview.cjs')
  require('./build_album_preview.cjs')
  require('./build_hud_preview.cjs')
}
