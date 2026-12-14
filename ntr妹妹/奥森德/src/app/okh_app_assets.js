/**
 * @module okh_app_assets
 * @updated 2026-12-05 11:16
 * @status active
 * @reason 统一管理本地图包（IndexedDB 导入缓存 + 酒馆本地目录）→ 图链 → 占位四级读取顺序，覆盖五类静态外链图与残响音频
 * @deps 无
 * @provides { CDN_BASE, DEFAULT_LOCAL_BASE, extractRel, getLocalBase, setLocalBase, isEnabled, resolve, resolveUrl, imgAttrs, handleError, applyToImg, patchElement, observeImages, importFiles, importZipFile, clearCache, getCacheCount, ready, onChange, resetFailedLocal }
 */
(function (root) {
  'use strict'

  const CDN_BASE = '__OKH_ASSETS_CDN_BASE__'.replace(/\/+$/, '')
  const DEFAULT_LOCAL_BASE = '/assets/okh'
  const LOCAL_BASE_KEY = 'okh_local_asset_base'
  const DB_NAME = 'okh_local_asset_pack_v1'
  const STORE_NAME = 'assets'
  const REL_RE = /(?:^|\/)((?:album|dossier|map|scene|opening|audio)\/[^?#\s'"]+)$/i
  const MIME_MAP = Object.freeze({
    webp: 'image/webp',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    avif: 'image/avif',
    svg: 'image/svg+xml',
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
    webm: 'audio/webm'
  })

  const blobMap = new Map()
  const failedLocal = new Set()
  const listeners = new Set()
  let dbPromise = null
  let readyPromise = null

  function escAttr(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch])
  }

  function guessMime(rel) {
    const ext = String(rel || '').split('.').pop().toLowerCase()
    return MIME_MAP[ext] || 'application/octet-stream'
  }

  function normalizeBase(base) {
    const s = String(base ?? '').trim()
    if (!s) return ''
    return s.replace(/\/+$/, '')
  }

  /** 读取已配置的酒馆本地静态目录前缀（空字符串表示禁用目录探测） */
  function getLocalBase() {
    try {
      const saved = root.localStorage?.getItem(LOCAL_BASE_KEY)
      if (saved !== null && saved !== undefined) return normalizeBase(saved)
    } catch (_) { /* 沙盒或无存储权限时回退默认值 */ }
    return DEFAULT_LOCAL_BASE
  }

  /** 保存酒馆本地静态目录前缀并清空旧的本地探测失败记录 */
  function setLocalBase(base) {
    const clean = normalizeBase(base)
    try { root.localStorage?.setItem(LOCAL_BASE_KEY, clean) } catch (_) { /* 忽略写入异常 */ }
    failedLocal.clear()
    notify()
    return clean
  }

  function resetFailedLocal() {
    failedLocal.clear()
  }

  function isEnabled() {
    return Boolean(CDN_BASE && !CDN_BASE.startsWith('__OKH_'))
  }

  /**
   * 从完整图链或相对路径中提取标准资产相对键（如 album/gulan_clothed.webp）
   * @param {string} src 原始图片或音频地址
   * @returns {string}
   */
  function extractRel(src) {
    if (typeof src !== 'string' || !src || src.startsWith('data:') || src.startsWith('blob:')) return ''
    const clean = src.split(/[?#]/)[0]
    if (isEnabled() && clean.startsWith(CDN_BASE + '/')) {
      return clean.slice(CDN_BASE.length + 1)
    }
    const m = clean.match(REL_RE)
    return m ? m[1] : ''
  }

  function buildCdnUrl(rel, originalSrc) {
    if (typeof originalSrc === 'string' && /^https?:\/\//i.test(originalSrc)) return originalSrc
    if (isEnabled() && rel) return `${CDN_BASE}/${rel}`
    return typeof originalSrc === 'string' ? originalSrc : ''
  }

  /**
   * 按「IndexedDB 本地缓存 → 酒馆本地目录 → 图链」解析首选地址与降级地址
   * @param {string} src 原始资源地址（data: / https: / 相对路径）
   * @returns {{ primary: string, fallback: string, rel: string, source: string }}
   */
  function resolve(src) {
    const raw = String(src || '')
    if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) {
      return { primary: raw, fallback: '', rel: '', source: raw.startsWith('data:') ? 'inline' : 'blob' }
    }
    const rel = extractRel(raw)
    if (!rel) return { primary: raw, fallback: '', rel: '', source: 'direct' }

    const cdnUrl = buildCdnUrl(rel, raw)
    // 1. 优先读取浏览器 IndexedDB 本地导入图包
    const cachedBlob = blobMap.get(rel)
    if (cachedBlob) {
      return { primary: cachedBlob, fallback: cdnUrl, rel, source: 'idb' }
    }
    // 2. 其次读取酒馆本地静态目录（若已配置且本会话尚未 404）
    const localBase = getLocalBase()
    if (localBase && !failedLocal.has(rel)) {
      const localUrl = `${localBase}/${rel}`
      return { primary: localUrl, fallback: cdnUrl && cdnUrl !== localUrl ? cdnUrl : '', rel, source: 'local' }
    }
    // 3. 再次读取远程图链
    return { primary: cdnUrl, fallback: '', rel, source: 'cdn' }
  }

  function resolveUrl(src) {
    return resolve(src).primary
  }

  /** 生成带降级属性的 HTML 片段（用于模板字符串拼接 <img>） */
  function imgAttrs(src) {
    const info = resolve(src)
    const parts = [`src="${escAttr(info.primary)}"`]
    if (info.fallback) parts.push(`data-okh-fallback="${escAttr(info.fallback)}"`)
    if (info.rel) parts.push(`data-okh-rel="${escAttr(info.rel)}"`)
    return parts.join(' ')
  }

  /**
   * <img> 加载失败时触发降级：本地失败自动切图链并返回 true；图链也失败返回 false 由调用方切占位
   * @param {HTMLImageElement} img 触发 onerror 的图片元素
   * @returns {boolean} true=已切换到降级图链继续加载；false=已无可用图源，应显示占位
   */
  function handleError(img) {
    if (!img) return false
    const fb = img.getAttribute('data-okh-fallback')
    const rel = img.getAttribute('data-okh-rel') || ''
    if (fb) {
      if (rel && !String(img.getAttribute('src') || '').startsWith('blob:')) {
        failedLocal.add(rel)
      }
      img.removeAttribute('data-okh-fallback')
      img.setAttribute('src', fb)
      return true
    }
    return false
  }

  /** 给 DOM <img> 绑定四级解析与失败降级回调 */
  function applyToImg(img, src, onFinalFail) {
    if (!img) return
    const info = resolve(src)
    img.dataset.okhManaged = '1'
    if (info.rel) img.setAttribute('data-okh-rel', info.rel)
    else img.removeAttribute('data-okh-rel')
    if (info.fallback) img.setAttribute('data-okh-fallback', info.fallback)
    else img.removeAttribute('data-okh-fallback')
    img.onerror = function () {
      if (handleError(this)) return
      if (typeof onFinalFail === 'function') onFinalFail(this)
    }
    img.setAttribute('src', info.primary)
  }

  /** 批量改写容器内所有指向图链的 <img>（用于档案面板与正文残响图） */
  function patchElement(container, onFinalFail) {
    if (!container?.querySelectorAll) return
    const imgs = container.querySelectorAll('img')
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i]
      const rawSrc = img.getAttribute('src') || ''
      const rel = extractRel(rawSrc)
      if (!rel) continue
      const info = resolve(rawSrc)
      if (info.primary === rawSrc && !info.fallback) continue
      applyToImg(img, rawSrc, onFinalFail)
    }
  }

  /** 监听容器内动态切换的 <img src>（如档案部位/表情切图），自动套用本地→图链→占位 */
  function observeImages(container, onFinalFail) {
    if (!container || typeof root.MutationObserver !== 'function') return null
    patchElement(container, onFinalFail)
    const obs = new root.MutationObserver(mutations => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.target?.tagName === 'IMG') {
          const img = m.target
          const raw = img.getAttribute('src') || ''
          // 跳过已解析成的 blob/本地地址，仅拦截新写入的图链地址
          if (!raw || raw.startsWith('blob:') || raw.startsWith('data:')) continue
          const localBase = getLocalBase()
          if (localBase && raw.startsWith(localBase + '/')) continue
          if (extractRel(raw)) applyToImg(img, raw, onFinalFail)
        }
      }
    })
    obs.observe(container, { attributes: true, attributeFilter: ['src'], subtree: true })
    return obs
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.add(fn)
    return () => listeners.delete(fn)
  }

  function notify() {
    for (const fn of listeners) {
      try { fn({ cacheCount: blobMap.size, localBase: getLocalBase() }) } catch (_) { /* 单个订阅者异常不阻断其余 */ }
    }
  }

  // ---------- IndexedDB 本地缓存持久化 ----------

  function openDb() {
    if (dbPromise) return dbPromise
    if (typeof root.indexedDB === 'undefined') return Promise.resolve(null)
    dbPromise = new Promise((resolveDb) => {
      try {
        const req = root.indexedDB.open(DB_NAME, 1)
        req.onupgradeneeded = () => {
          const db = req.result
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
        }
        req.onsuccess = () => resolveDb(req.result)
        req.onerror = () => resolveDb(null)
      } catch (_) {
        resolveDb(null)
      }
    })
    return dbPromise
  }

  function hydrateFromDb() {
    if (readyPromise) return readyPromise
    readyPromise = openDb().then(db => {
      if (!db || typeof root.URL?.createObjectURL !== 'function') return 0
      return new Promise(resolveCount => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly')
          const store = tx.objectStore(STORE_NAME)
          const req = store.openCursor()
          let loaded = 0
          req.onsuccess = () => {
            const cur = req.result
            if (!cur) {
              if (loaded > 0) notify()
              resolveCount(loaded)
              return
            }
            const rel = String(cur.key || '')
            const blob = cur.value
            if (rel && blob && !blobMap.has(rel)) {
              blobMap.set(rel, root.URL.createObjectURL(blob))
              loaded++
            }
            cur.continue()
          }
          req.onerror = () => resolveCount(loaded)
        } catch (_) {
          resolveCount(0)
        }
      })
    })
    return readyPromise
  }

  async function saveEntries(entries) {
    const db = await openDb()
    let imported = 0
    if (db) {
      await new Promise((resolveTx, rejectTx) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        for (const { rel, blob } of entries) {
          store.put(blob, rel)
        }
        tx.oncomplete = () => resolveTx()
        tx.onerror = () => rejectTx(tx.error || new Error('本地缓存写入失败'))
      })
    }
    for (const { rel, blob } of entries) {
      const old = blobMap.get(rel)
      if (old && typeof root.URL?.revokeObjectURL === 'function') {
        try { root.URL.revokeObjectURL(old) } catch (_) { /* 忽略释放异常 */ }
      }
      if (typeof root.URL?.createObjectURL === 'function') {
        blobMap.set(rel, root.URL.createObjectURL(blob))
      }
      failedLocal.delete(rel)
      imported++
    }
    if (imported > 0) notify()
    return imported
  }

  /** 从文件夹选择器（FileList）导入本地图包到 IndexedDB */
  async function importFiles(fileList) {
    const files = Array.from(fileList || [])
    const entries = []
    let skipped = 0
    for (const file of files) {
      const pathStr = String(file.webkitRelativePath || file.name || '').replace(/\\/g, '/')
      const m = pathStr.match(REL_RE)
      if (!m) { skipped++; continue }
      const rel = m[1]
      const blob = file.type ? file : new Blob([await file.arrayBuffer()], { type: guessMime(rel) })
      entries.push({ rel, blob })
    }
    const imported = entries.length ? await saveEntries(entries) : 0
    return { imported, skipped, total: blobMap.size }
  }

  // ---------- 零依赖浏览器端 ZIP 解包（支持 STORE=0 与 DEFLATE=8） ----------

  async function inflateRaw(bytes) {
    if (typeof root.DecompressionStream !== 'function') {
      throw new Error('当前浏览器不支持解压 deflate 压缩包，请使用未压缩的官方本地图包或解压后按文件夹导入')
    }
    const ds = new root.DecompressionStream('deflate-raw')
    const writer = ds.writable.getWriter()
    writer.write(bytes)
    writer.close()
    const buf = await new Response(ds.readable).arrayBuffer()
    return new Uint8Array(buf)
  }

  async function parseZipEntries(arrayBuffer) {
    const view = new DataView(arrayBuffer)
    const bytes = new Uint8Array(arrayBuffer)
    const decoder = new TextDecoder('utf-8')
    // 从文件尾向前回溯查找 End of Central Directory 签名 0x06054b50
    let eocd = -1
    const minOff = Math.max(0, bytes.length - 65557)
    for (let i = bytes.length - 22; i >= minOff; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break }
    }
    if (eocd < 0) throw new Error('无效的 ZIP 图包文件')

    const totalEntries = view.getUint16(eocd + 10, true)
    let off = view.getUint32(eocd + 16, true)
    const entries = []
    let skipped = 0

    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(off, true) !== 0x02014b50) break
      const method = view.getUint16(off + 10, true)
      const compSize = view.getUint32(off + 20, true)
      const nameLen = view.getUint16(off + 28, true)
      const extraLen = view.getUint16(off + 30, true)
      const commentLen = view.getUint16(off + 32, true)
      const localOff = view.getUint32(off + 42, true)
      const name = decoder.decode(bytes.subarray(off + 46, off + 46 + nameLen)).replace(/\\/g, '/')
      off += 46 + nameLen + extraLen + commentLen

      const m = name.match(REL_RE)
      if (!m || name.endsWith('/')) { skipped++; continue }
      const rel = m[1]
      if (view.getUint32(localOff, true) !== 0x04034b50) { skipped++; continue }
      const lNameLen = view.getUint16(localOff + 26, true)
      const lExtraLen = view.getUint16(localOff + 28, true)
      const dataStart = localOff + 30 + lNameLen + lExtraLen
      const slice = bytes.subarray(dataStart, dataStart + compSize)
      let payload
      if (method === 0) payload = slice.slice()
      else if (method === 8) payload = await inflateRaw(slice)
      else { skipped++; continue }
      entries.push({ rel, blob: new Blob([payload], { type: guessMime(rel) }) })
    }
    return { entries, skipped }
  }

  /** 从 .zip 文件导入本地图包到 IndexedDB */
  async function importZipFile(file) {
    if (!file) return { imported: 0, skipped: 0, total: blobMap.size }
    const buf = await file.arrayBuffer()
    const { entries, skipped } = await parseZipEntries(buf)
    const imported = entries.length ? await saveEntries(entries) : 0
    return { imported, skipped, total: blobMap.size }
  }

  /** 清空 IndexedDB 中的本地图包缓存 */
  async function clearCache() {
    for (const url of blobMap.values()) {
      if (typeof root.URL?.revokeObjectURL === 'function') {
        try { root.URL.revokeObjectURL(url) } catch (_) { /* 忽略释放异常 */ }
      }
    }
    blobMap.clear()
    failedLocal.clear()
    const db = await openDb()
    if (db) {
      await new Promise(resolveTx => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite')
          tx.objectStore(STORE_NAME).clear()
          tx.oncomplete = () => resolveTx()
          tx.onerror = () => resolveTx()
        } catch (_) {
          resolveTx()
        }
      })
    }
    notify()
    return 0
  }

  function getCacheCount() {
    return blobMap.size
  }

  // 启动时静默预载浏览器已导入的本地图包
  hydrateFromDb()

  root.OKH_APP_ASSETS = Object.freeze({
    CDN_BASE,
    DEFAULT_LOCAL_BASE,
    extractRel,
    getLocalBase,
    setLocalBase,
    isEnabled,
    resolve,
    resolveUrl,
    imgAttrs,
    handleError,
    applyToImg,
    patchElement,
    observeImages,
    importFiles,
    importZipFile,
    clearCache,
    getCacheCount,
    ready: hydrateFromDb,
    onChange,
    resetFailedLocal
  })

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.OKH_APP_ASSETS
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)
