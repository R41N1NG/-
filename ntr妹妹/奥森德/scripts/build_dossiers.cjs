'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

// The offline preview also supplies the card's artwork, markup and interactions.
function compileDossiers(root, options = {}) {
  const cdnBase = options.cdnBase ? String(options.cdnBase).replace(/\/+$/, '') : ''
  const preview = fs.readFileSync(path.join(root, '角色档案预览/companions-dossier-preview.html'), 'utf8')
  const sharedStyle = preview.match(/<style>[\s\S]*?<\/style>/)?.[0]
  const crystal = preview.match(/data-module="orb"[^>]*>\s*<img src="(data:image\/webp;base64,[\w+/=]+)"/)?.[1]
  const portraits = new Map([...preview.matchAll(/<button type="button" data-character="(\w+)"><img src="(data:image\/webp;base64,[\w+/=]+)"/g)]
    .map(([, id, src]) => [id, src]))
  const panels = new Map()
  for (const [, markup, id, code] of preview.matchAll(/(<div id="okh-[^"]+-dossier-unified-light"[^>]+data-character-panel="(\w+)" hidden>[\s\S]*?)<script>([\s\S]*?)<\/script>\s*<\/div>/g)) {
    const fields = [...markup.matchAll(/<dt>([^<]+)<\/dt>/g)].slice(0, 4).map(match => match[1])
    if (fields.join('/') !== '所在/近况/羁绊/专长' || /<dt>(年龄|身高)<\/dt>/.test(markup)) {
      throw Error('角色档案字段不一致：' + id)
    }
    if (!portraits.has(id)) throw Error('角色档案缺少名册头像：' + id)
    const liveMarkup = markup.replace(
      /<details class="okh-fold" data-dossier-demo>\s*<summary>同行经历<\/summary>[\s\S]*?<\/details>/,
      '<details class="okh-fold"><summary>同行经历</summary><div data-dossier-journey></div></details>'
    )
    if (liveMarkup === markup) throw Error('角色档案缺少同行经历区：' + id)
    const fieldsByLabel = {
      '是否处女': 'virginity',
      '最近一周性行为次数': 'recent',
      '最后一次性行为的体位': 'position',
      '被内射次数': 'internal',
      '精液总容量': 'volume'
    }
    const recordMarkup = liveMarkup
      .replace(/(<button[^>]*data-module="(?:orb|sigil)"[^>]*>)[\s\S]*?(<\/button>)/g, (m, open, close) =>
        open + m.slice(open.length, m.length - close.length).replace(/<img\b[^>]*>/g, '') + close)
      .replace(/<dt>([^<]+)<\/dt><dd(?: data-total-volume)?>未记录<\/dd>/g,
        (match, label) => fieldsByLabel[label]
          ? `<dt>${label}</dt><dd data-dossier-stat="${fieldsByLabel[label]}"${fieldsByLabel[label] === 'volume' ? ' data-total-volume' : ''}>未记录</dd>`
          : match)
      .replace(
        '<div><dt>最近一周性行为次数</dt><dd data-dossier-stat="recent">未记录</dd></div>',
        '<div><dt>最近一周性行为次数</dt><dd data-dossier-stat="recent">未记录</dd></div>\n                <div><dt>累计性行为次数</dt><dd data-dossier-stat="total">未记录</dd></div>'
      )
    const activityInit = 'const activity = { totalVolumeMl: null, encountersByPart: {} };'
    if (!code.includes(activityInit)) throw Error('角色档案缺少部位记录：' + id)
    const liveCode = code.replace(activityInit, activityInit + `
      root.addEventListener("okh:encounters", ({ detail }) => {
        activity.encountersByPart = detail.encountersByPart;
        root.querySelectorAll("[data-dossier-stat]").forEach(field => {
          field.textContent = detail[field.dataset.dossierStat];
        });
        displayedPart = null;
        showPartPopover();
      });`)
    panels.set(id, `${JSON.stringify(id)}: {
      portrait: ${JSON.stringify(portraits.get(id))},
      markup: ${JSON.stringify(recordMarkup + '</div>')},
      mount(document, window, rosterPortrait) {${liveCode.replace('let chosen = "neutral";', `let chosen = "neutral";
      if (rosterPortrait) {
        images.roster = { label: "默认立绘", src: rosterPortrait };
        chosen = "roster";
        portrait.querySelector("img").src = rosterPortrait;
      }`)}}
    }`)
  }
  if (!sharedStyle || !crystal || [...panels.keys()].join('/') !== 'gulan/isna/nise/aurora') {
    throw Error('四人档案预览缺少样式、水晶球或角色面板')
  }
  let body = `{ style: ${JSON.stringify(sharedStyle)}, crystal: ${JSON.stringify(crystal)}, panels: {${[...panels.values()].join(',\n')}} }`
  // 图链轻版模式：所有档案 WebP 替换为内容哈希图链（与 export_cdn_assets.cjs 严格同源）
  if (cdnBase) {
    return body.replace(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g, (_, b64) => {
      const hash = crypto.createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex').slice(0, 12)
      return `${cdnBase}/dossier/${hash}.webp`
    })
  }
  // 离线版模式：将重复出现 >= 2 次的内嵌 WebP 抽成共享池，避免在 4 人档案面板中多份冗余
  const freq = new Map()
  for (const m of body.matchAll(/data:image\/webp;base64,[A-Za-z0-9+/=]+/g)) {
    freq.set(m[0], (freq.get(m[0]) || 0) + 1)
  }
  const pool = []
  const idxMap = new Map()
  for (const [uri, count] of freq.entries()) {
    if (count >= 2) {
      idxMap.set(uri, pool.length)
      pool.push(uri)
    }
  }
  if (!pool.length) return body
  // 1) JS 源码字面量 "data:image/webp;base64,..." -> 直接替换为 _P[i]
  body = body.replace(/"(data:image\/webp;base64,[A-Za-z0-9+/=]+)"/g, (full, uri) =>
    idxMap.has(uri) ? `_P[${idxMap.get(uri)}]` : full
  )
  // 2) HTML markup 内嵌的 data:image/webp;base64,... -> 替换为占位符并在初始化时回填
  body = body.replace(/data:image\/webp;base64,[A-Za-z0-9+/=]+/g, uri =>
    idxMap.has(uri) ? `__OKH_DP_${idxMap.get(uri)}__` : uri
  )
  return `(() => {
    const _P = ${JSON.stringify(pool)};
    const _hydrate = s => typeof s === 'string' ? s.replace(/__OKH_DP_(\\d+)__/g, (_, i) => _P[Number(i)]) : s;
    const _raw = ${body};
    _raw.crystal = _hydrate(_raw.crystal);
    for (const p of Object.values(_raw.panels)) {
      p.portrait = _hydrate(p.portrait);
      p.markup = _hydrate(p.markup);
    }
    return _raw;
  })()`
}

module.exports = { compileDossiers }
