'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')

const ROOT = path.resolve(__dirname, '../..')
const CDN_RUNTIME = path.join(ROOT, '奥森德/dist/okh_complete_cdn.js')
const OFFLINE_RUNTIME = path.join(ROOT, '奥森德/dist/okh_complete.js')
const LOCAL_ZIP = path.join(ROOT, 'dist/奥克赫斯_本地图包.zip')

function loadBundle(filePath) {
  const store = new Map()
  let blobSeq = 0
  const sb = {
    console: { log() {}, warn() {}, error() {} },
    Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, RegExp, Error, Promise,
    Uint8Array, DataView, ArrayBuffer, TextDecoder, Blob,
    URL: {
      createObjectURL: () => `blob:okh-test-${++blobSeq}`,
      revokeObjectURL: () => {}
    },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    setTimeout, clearTimeout
  }
  sb.globalThis = sb
  sb.window = sb
  vm.createContext(sb)
  vm.runInContext(fs.readFileSync(filePath, 'utf8'), sb)
  return sb
}

test('offline bundle keeps inline data URIs untouched and hides asset-pack UI', () => {
  const sb = loadBundle(OFFLINE_RUNTIME)
  assert.equal(sb.OKH_APP_ASSETS.isEnabled(), false)
  const sample = 'data:image/webp;base64,UklGRh4AAABXRUJQ'
  const res = sb.OKH_APP_ASSETS.resolve(sample)
  assert.equal(res.primary, sample)
  assert.equal(res.fallback, '')
  assert.equal(res.source, 'inline')
})

test('CDN bundle follows IndexedDB -> local dir -> CDN -> placeholder order and unpacks real local ZIP', async () => {
  const sb = loadBundle(CDN_RUNTIME)
  const A = sb.OKH_APP_ASSETS
  assert.equal(A.isEnabled(), true)

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/cdn/manifest.json'), 'utf8'))
  const sampleRel = Object.values(manifest.album)[0]
  assert(sampleRel && sampleRel.startsWith('album/'), 'Manifest contains real album asset path')
  const cdnUrl = `${A.CDN_BASE}/${sampleRel}`

  // 1. Default without IndexedDB cache: tries local dir first, with CDN as fallback
  const rLocal = A.resolve(cdnUrl)
  assert.equal(rLocal.source, 'local')
  assert.equal(rLocal.primary, `/assets/okh/${sampleRel}`)
  assert.equal(rLocal.fallback, cdnUrl)

  // 2. Simulate <img> onerror on local dir -> falls back to CDN and returns true; second error returns false (placeholder)
  const fakeImg = {
    attrs: {
      src: rLocal.primary,
      'data-okh-fallback': rLocal.fallback,
      'data-okh-rel': rLocal.rel
    },
    getAttribute(k) { return this.attrs[k] ?? null },
    setAttribute(k, v) { this.attrs[k] = String(v) },
    removeAttribute(k) { delete this.attrs[k] }
  }
  assert.equal(A.handleError(fakeImg), true, 'First error switches to CDN fallback')
  assert.equal(fakeImg.getAttribute('src'), cdnUrl)
  assert.equal(fakeImg.getAttribute('data-okh-fallback'), null)
  assert.equal(A.handleError(fakeImg), false, 'Second error signals placeholder fallback')

  // Subsequent resolve skips already-failed local path and goes directly to CDN
  const rAfterFail = A.resolve(cdnUrl)
  assert.equal(rAfterFail.source, 'cdn')
  assert.equal(rAfterFail.primary, cdnUrl)

  // 3. Custom local base & empty base (disables local dir probe)
  A.setLocalBase('/user/files/okh/')
  const rCustom = A.resolve(cdnUrl)
  assert.equal(rCustom.source, 'local')
  assert.equal(rCustom.primary, `/user/files/okh/${sampleRel}`)
  A.setLocalBase('')
  assert.equal(A.resolve(cdnUrl).source, 'cdn')
  A.setLocalBase('/assets/okh')

  // 4. Real local ZIP pack unpacks all 128 images cleanly into memory cache and takes top priority
  assert.equal(fs.existsSync(LOCAL_ZIP), true, 'dist/奥克赫斯_本地图包.zip must exist')
  const zipBuf = fs.readFileSync(LOCAL_ZIP)
  const ab = zipBuf.buffer.slice(zipBuf.byteOffset, zipBuf.byteOffset + zipBuf.byteLength)
  const imported = await A.importZipFile({ arrayBuffer: async () => ab })
  assert.equal(imported.imported, 128, 'All 128 static images imported from local ZIP')
  assert.equal(A.getCacheCount(), 128)

  const rIdb = A.resolve(cdnUrl)
  assert.equal(rIdb.source, 'idb')
  assert(rIdb.primary.startsWith('blob:okh-test-'))
  assert.equal(rIdb.fallback, cdnUrl)

  // Map & HUD render with fallback attributes and settings panel in CDN bundle
  const cfg = sb.OKH_APP_CONFIG.buildConfig()
  const w = sb.OKHBackground.init(sb.OKH_APP_CONFIG.buildInitialWorld(), cfg)
  w.flags.arrived_oakhaven = true
  const hudHtml = sb.OKH_APP_HUD.buildHudHtml(w)
  assert(hudHtml.includes('本地图包与图源设置（已缓存 128 项）'), 'HUD shows local asset pack panel with cache count')
  assert(hudHtml.includes('data-okh-fallback="https://'), 'HUD renders fallback CDN attribute for images')
  const mapHtml = sb.OKH_APP_MAP.build(w, 'test')
  assert(mapHtml.includes('data-okh-fallback="https://'), 'Map renders fallback CDN attribute for map artwork')

  // Clear cache restores local-dir priority
  await A.clearCache()
  assert.equal(A.getCacheCount(), 0)
  assert.equal(A.resolve(cdnUrl).source, 'local')
})
