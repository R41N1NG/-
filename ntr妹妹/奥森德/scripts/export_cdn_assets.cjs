'use strict'

/**
 * export_cdn_assets.cjs — 将方案 2 划归图链的 4 大块图片统一导出到 assets/cdn/
 *   1) album/<id>.webp       — 相册与残响 CG（40 张）
 *   2) dossier/<hash>.webp   — 角色档案立绘/剪影/部位特写（按内容去重）
 *   3) map/<key>.webp        — 5 张交互地图与羊皮纸底图
 *   4) opening/opening_art.webp — 开场职业选择插图
 */

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const ROOT = path.resolve(__dirname, '..', '..')
const OKH = path.join(ROOT, '奥森德')
const CDN_DIR = path.join(ROOT, 'assets', 'cdn')

function sha12(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12)
}

function writeIfChanged(filePath, buf) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  if (fs.existsSync(filePath) && fs.readFileSync(filePath).equals(buf)) return
  fs.writeFileSync(filePath, buf)
}

function exportAll() {
  const manifest = { album: {}, dossier: {}, map: {}, scene: {}, opening: '' }

  // 1. 相册与残响 CG
  const albumBase = path.join(OKH, '回忆相册')
  const albumEntries = JSON.parse(fs.readFileSync(path.join(albumBase, '目录.json'), 'utf8'))
  for (const entry of albumEntries) {
    if (!entry.file) continue
    const full = path.resolve(albumBase, entry.file)
    const ext = path.extname(full).toLowerCase() || '.webp'
    const rel = `album/${entry.id}${ext}`
    writeIfChanged(path.join(CDN_DIR, rel), fs.readFileSync(full))
    manifest.album[entry.id] = rel
  }

  // 2. 角色档案（与 build_dossiers.cjs 同一数据源，含 crystal 水晶球缩略图与所有立绘/热区图）
  const preview = fs.readFileSync(path.join(OKH, '角色档案预览/companions-dossier-preview.html'), 'utf8')
  const seenDossier = new Map()
  for (const m of preview.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)) {
    const b64 = m[1]
    if (seenDossier.has(b64)) continue
    const buf = Buffer.from(b64, 'base64')
    const rel = `dossier/${sha12(buf)}.webp`
    writeIfChanged(path.join(CDN_DIR, rel), buf)
    seenDossier.set(b64, rel)
    manifest.dossier[sha12(buf)] = rel
  }

  // 3. 交互地图 5 张
  const mapSources = {
    region: '全域图/regional-art.webp',
    town: '镇内图/town-art.webp',
    ground: '室内图/断剑与麦酒旅店/ground-scene.webp',
    upper: '室内图/断剑与麦酒旅店/upper-scene.webp',
    journal: '手札素材/journal-page.webp'
  }
  for (const [key, relSrc] of Object.entries(mapSources)) {
    const buf = fs.readFileSync(path.join(OKH, '地图预览', relSrc))
    const rel = `map/${key}.webp`
    writeIfChanged(path.join(CDN_DIR, rel), buf)
    manifest.map[key] = rel
  }

  // 4. 地点场景横幅 8 张（从 okh_app_hud.js 提取）
  const hudSrc = fs.readFileSync(path.join(OKH, 'src/app/okh_app_hud.js'), 'utf8')
  const SCENE_KEYS = ['town', 'church', 'inn', 'training_grounds', 'manor', 'casino', 'wilds', 'wilds_camp']
  for (const key of SCENE_KEYS) {
    const sm = hudSrc.match(new RegExp(`\\b${key}:\\s*'data:image/webp;base64,([A-Za-z0-9+/=]+)'`))
    if (!sm) throw new Error('未在 okh_app_hud.js 中找到地点横幅图：' + key)
    const rel = `scene/${key}.webp`
    writeIfChanged(path.join(CDN_DIR, rel), Buffer.from(sm[1], 'base64'))
    manifest.scene[key] = rel
  }

  // 5. 开场职选图
  const openSrc = fs.readFileSync(path.join(OKH, 'src/app/okh_app_opening.js'), 'utf8')
  const om = openSrc.match(/const ART = "data:image\/webp;base64,([A-Za-z0-9+/=]+)"/)
  if (!om) throw new Error('未在 okh_app_opening.js 中找到开场插图')
  const openBuf = Buffer.from(om[1], 'base64')
  const openRel = 'opening/opening_art.webp'
  writeIfChanged(path.join(CDN_DIR, openRel), openBuf)
  manifest.opening = openRel

  fs.writeFileSync(path.join(CDN_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  const counts = {
    album: Object.keys(manifest.album).length,
    dossier: Object.keys(manifest.dossier).length,
    map: Object.keys(manifest.map).length,
    scene: Object.keys(manifest.scene).length,
    opening: 1
  }
  console.log('已导出静态图包至 assets/cdn/：', JSON.stringify(counts))
  return manifest
}

// ---------- 零依赖标准 STORE ZIP 打包（WebP/MP3 本身已压缩，STORE 零耗时且全浏览器免解压库） ----------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    table[i] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function buildStoreZip(entries) {
  const localParts = []
  const centralParts = []
  let offset = 0

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8')
    const crc = crc32(data)
    const size = data.length

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)          // version needed
    local.writeUInt16LE(0x0800, 6)      // UTF-8 filename flag
    local.writeUInt16LE(0, 8)           // compression method: STORE
    local.writeUInt16LE(0, 10)          // mod time
    local.writeUInt16LE(0x5421, 12)     // mod date (deterministic)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(size, 18)
    local.writeUInt32LE(size, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    localParts.push(local, nameBuf, data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)        // version made by
    central.writeUInt16LE(20, 6)        // version needed
    central.writeUInt16LE(0x0800, 8)    // UTF-8 filename flag
    central.writeUInt16LE(0, 10)        // STORE
    central.writeUInt16LE(0, 12)
    central.writeUInt16LE(0x5421, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(size, 20)
    central.writeUInt32LE(size, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, nameBuf)

    offset += local.length + nameBuf.length + size
  }

  const centralBuf = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, centralBuf, eocd])
}

function collectFiles(dir, prefix = '') {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name)
    const rel = prefix ? `${prefix}/${name}` : name
    const stat = fs.statSync(full)
    if (stat.isDirectory()) out.push(...collectFiles(full, rel))
    else out.push({ name: rel, data: fs.readFileSync(full) })
  }
  return out
}

function exportLocalZip() {
  const entries = collectFiles(CDN_DIR).filter(e =>
    /^(?:album|dossier|map|scene|opening)\//.test(e.name) ||
    (/^audio\/.+\.(?:mp3|ogg|m4a|webm)$/i.test(e.name)) ||
    e.name === 'manifest.json'
  )
  const guide = [
    '《奥克赫斯》图链轻版 · 本地图包放置与导入指南',
    '================================================',
    '读取顺序：手札本地导入缓存 → 酒馆本地目录 → 远程图链 → 占位图',
    '（不放图包也能直接走远程图链；配好本地图包后，断网或图链加载慢时也可正常出图）',
    '',
    '【方式一：手札内一键导入（推荐 · TT 酒馆 / 手机端 / 云端酒馆 / 电脑端通用）】',
    '不用找酒馆目录，也不用解压：',
    '1. 把 奥克赫斯_本地图包.zip 保存到手机或电脑任意位置。',
    '2. 进入角色卡，打开顶部手札 → 切到「行囊」页 → 展开最底部的「本地图包与图源设置」。',
    '3. 点击「导入 .zip 本地图包」选中本压缩包即可（部分手机浏览器若不便选 .zip，可解压后点「导入图包文件夹」）。',
    '4. 导入完成后自动缓存于浏览器本地，原压缩包可删；注意不要清理酒馆站点数据/浏览器缓存。',
    '',
    '【方式二：放入酒馆本地静态目录（适合电脑端 / Termux，免占浏览器缓存）】',
    '将本压缩包解压到酒馆目录的 public/assets/okh/ 下：',
    '- 电脑端 SillyTavern（原版 / 整合包）：<你的酒馆目录>/public/assets/okh/',
    '- 安卓 Termux 部署的 SillyTavern：~/SillyTavern/public/assets/okh/',
    '- TT 酒馆 / 移动端封装 App / 云端酒馆：多数客户端不开放服务端 public/ 目录，请直接用上面的「方式一」；',
    '  若是自建/可挂载静态路径的服务端（如 /user/files/okh），解压后在手札「本地图包与图源设置」中修改本地目录路径并保存即可。',
    '',
    '【目录核对标准（注意不要多套一层同名文件夹）】',
    'public/assets/okh/',
    '├─ album/',
    '├─ dossier/',
    '├─ map/',
    '├─ scene/',
    '└─ opening/',
    ''
  ].join('\n')
  entries.push({ name: '使用说明.txt', data: Buffer.from(guide, 'utf8') })

  const zipBuf = buildStoreZip(entries)
  const targets = [
    path.join(ROOT, 'dist', '奥克赫斯_本地图包.zip'),
    path.join(OKH, '最新角色卡', '奥克赫斯_本地图包.zip')
  ]
  for (const t of targets) writeIfChanged(t, zipBuf)
  console.log(`已生成本地图包：${targets[0]} · ${entries.length} 个文件 · ${zipBuf.length} 字节`)
  return { path: targets[0], count: entries.length, bytes: zipBuf.length }
}

if (require.main === module) {
  exportAll()
  exportLocalZip()
}
module.exports = { exportAll, exportLocalZip, CDN_DIR }
