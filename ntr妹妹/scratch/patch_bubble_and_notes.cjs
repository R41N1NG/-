'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const CARD_PATH = path.join(ROOT, 'dist', '奥克赫斯.json');
const CARD_COPY = path.join(ROOT, '奥森德', '最新角色卡', '奥克赫斯.json');
const RUNTIME_COPY = path.join(ROOT, 'dist', 'okh_complete_autostart.js');
const BUBBLE_SRC = path.join(ROOT, '奥森德', 'src', 'app', 'okh_bubble_side.js');
const BUILD_CARD_SRC = path.join(ROOT, '奥森德', 'scripts', 'build_card.cjs');

const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function patchBubbleCode(code) {
  let out = code;
  if (!out.includes('SIZE_KEY')) {
    out = out.replace(
      "  const STYLE_KEY = 'okh_bubble_portrait_style';",
      "  const STYLE_KEY = 'okh_bubble_portrait_style';\n  const SIZE_KEY = 'okh_bubble_avatar_size';\n  const AVATAR_SIZES = {\n    sm: { w: 48, h: 60, font: 18 },\n    md: { w: 64, h: 80, font: 24 },\n    lg: { w: 84, h: 106, font: 30 }\n  };"
    );
    out = out.replace(
      "  function saveStore(key, val) {",
      "  function removeStore(key) {\n    try { root.localStorage?.removeItem(key); return true; } catch (_) { return false; }\n  }\n\n  function saveStore(key, val) {"
    );
    out = out.replace(
      "  let portraitStyle = store(STYLE_KEY) === 'chibi' ? 'chibi' : 'original';",
      "  let portraitStyle = store(STYLE_KEY) === 'chibi' ? 'chibi' : 'original';\n  let avatarSize = AVATAR_SIZES[store(SIZE_KEY)] ? store(SIZE_KEY) : 'md';\n  function currentAvatarSize() { return AVATAR_SIZES[avatarSize] || AVATAR_SIZES.md; }"
    );
  }

  out = out.replace(
    /\.okh-avatar\s*\{\s*flex:\s*0 0 44px !important;\s*width:\s*44px !important;\s*height:\s*56px !important;/,
    ".okh-avatar {\n        flex: 0 0 var(--okh-ava-w, 64px) !important;\n        width: var(--okh-ava-w, 64px) !important;\n        height: var(--okh-ava-h, 80px) !important;"
  );
  out = out.replace(
    "font-size: 18px !important;",
    "font-size: var(--okh-ava-fs, 24px) !important;"
  );

  out = out.replace(
    "    host.style.setProperty('flex', '0 0 44px', 'important');\n    host.style.setProperty('width', '44px', 'important');\n    host.style.setProperty('height', '56px', 'important');",
    "    const sz = currentAvatarSize();\n    host.style.setProperty('flex', `0 0 ${sz.w}px`, 'important');\n    host.style.setProperty('width', `${sz.w}px`, 'important');\n    host.style.setProperty('height', `${sz.h}px`, 'important');\n    host.style.setProperty('font-size', `${sz.font}px`, 'important');"
  );

  out = out.replace(
    `      <div class="okh-ava-overlay-btns">
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="upload">更换默认头像</button>
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="close">关闭</button>
      </div>`,
    `      <div class="okh-ava-overlay-btns" role="group" aria-label="气泡头像大小">
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="size-sm" aria-pressed="false">小头像</button>
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="size-md" aria-pressed="false">中头像</button>
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="size-lg" aria-pressed="false">大头像</button>
      </div>
      <div class="okh-ava-overlay-btns">
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="upload">更换默认头像</button>
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="clear-custom">清除自定义头像</button>
        <button type="button" class="okh-ava-btn" data-okh-bmodal-act="close">关闭</button>
      </div>`
  );

  out = out.replace(
    `      if (act === 'upload') {
        const who = modal.getAttribute('data-okh-bmodal-who') || '';
        if (who) pickFile(who);
      }`,
    `      if (act === 'size-sm' || act === 'size-md' || act === 'size-lg') {
        avatarSize = act.slice(5);
        saveStore(SIZE_KEY, avatarSize);
        const sz = currentAvatarSize();
        for (const d of getTargetDocuments()) {
          d?.documentElement?.style?.setProperty('--okh-ava-w', sz.w + 'px');
          d?.documentElement?.style?.setProperty('--okh-ava-h', sz.h + 'px');
          d?.documentElement?.style?.setProperty('--okh-ava-fs', sz.font + 'px');
        }
        const who = modal.getAttribute('data-okh-bmodal-who') || '';
        const src = imageFor(who, expressionFor(returnFocus), outfitFor(returnFocus, who));
        updateZoomPortrait(modal, src, who);
        refreshAvatars();
      }
      if (act === 'upload') {
        const who = modal.getAttribute('data-okh-bmodal-who') || '';
        if (who) pickFile(who);
      }
      if (act === 'clear-custom') {
        const who = modal.getAttribute('data-okh-bmodal-who') || '';
        if (who) {
          const hadCustom = Boolean(store(STORE_PREFIX + avatarKey(who)));
          removeStore(STORE_PREFIX + avatarKey(who));
          const src = imageFor(who, expressionFor(returnFocus), outfitFor(returnFocus, who));
          updateZoomPortrait(modal, src, who);
          refreshAvatars();
          const st = modal.querySelector('[data-okh-bmodal-status]');
          if (st) st.textContent = hadCustom ? '已清除自定义头像，已恢复默认/表情头像。' : '当前未设置自定义头像。';
        }
      }`
  );

  out = out.replace(
    `    for (const style of ['chibi', 'original']) {
      modal.querySelector(\`[data-okh-bmodal-act="\${style}"]\`)?.setAttribute('aria-pressed', String(portraitStyle === style));
    }`,
    `    for (const style of ['chibi', 'original']) {
      modal.querySelector(\`[data-okh-bmodal-act="\${style}"]\`)?.setAttribute('aria-pressed', String(portraitStyle === style));
    }
    for (const szKey of ['sm', 'md', 'lg']) {
      modal.querySelector(\`[data-okh-bmodal-act="size-\${szKey}"]\`)?.setAttribute('aria-pressed', String(avatarSize === szKey));
    }
    const clearBtn = modal.querySelector('[data-okh-bmodal-act="clear-custom"]');
    if (clearBtn) clearBtn.disabled = !store(STORE_PREFIX + avatarKey(label));`
  );

  return out;
}

const card = JSON.parse(fs.readFileSync(CARD_PATH, 'utf8'));
const d = card.data || card;

// 1. Patch embedded okh_bubble_side
let runtime = d.extensions.tavern_helper.scripts[0].content;
const mBub = runtime.match(/\/\*\*\s*\n\s*\* @module\s+okh_bubble_side[\s\S]*?(?=\/\*\*\s*\n\s*\* @module\s+)/);
if (!mBub) throw new Error('okh_bubble_side module not found in runtime');
const patchedBub = patchBubbleCode(mBub[0]);
if (patchedBub === mBub[0]) throw new Error('patchBubbleCode made no changes');
runtime = runtime.slice(0, mBub.index) + patchedBub + runtime.slice(mBub.index + mBub[0].length);
d.extensions.tavern_helper.scripts[0].content = runtime;

// 2. Patch okh-dialogue-bubble regex default avatar size 44x56 -> 64x80
for (const rx of d.extensions.regex_scripts) {
  if (rx.id === 'okh-dialogue-bubble') {
    rx.replaceString = rx.replaceString
      .replace('flex:0 0 44px;width:44px;height:56px;', 'flex:0 0 64px;width:64px;height:80px;')
      .replace('font-size:18px;', 'font-size:24px;');
  }
}

// 3. Fix description & creator_notes
d.description = String(d.description || '').replace(
  '{{user}} 是见习战士{{user}}，古兰之子、妮丝之兄。',
  '{{user}} 是见习战士（默认名伯里），古兰之子、妮丝之兄。'
);
d.creator_notes = String(d.creator_notes || '').replace(
  '点击头像可看当前大图、上传默认头像，或切换原版与 Q 版头像组。',
  '点击头像可看当前大图、切换原版与 Q 版头像组、调整气泡头像大小（小/中/大），或上传/清除自定义默认头像。'
);

if (d.extensions.okh_build) {
  d.extensions.okh_build.runtime_sha256 = sha(runtime);
}

const outText = JSON.stringify(card, null, 2) + '\n';
fs.writeFileSync(CARD_PATH, outText, 'utf8');
fs.writeFileSync(CARD_COPY, outText, 'utf8');
fs.writeFileSync(RUNTIME_COPY, runtime, 'utf8');

// Also patch src/app/okh_bubble_side.js & build_card.cjs
const bubSrcText = fs.readFileSync(BUBBLE_SRC, 'utf8');
fs.writeFileSync(BUBBLE_SRC, patchBubbleCode(bubSrcText), 'utf8');

let buildCardText = fs.readFileSync(BUILD_CARD_SRC, 'utf8');
buildCardText = buildCardText
  .replace('flex:0 0 44px;width:44px;height:56px;', 'flex:0 0 64px;width:64px;height:80px;')
  .replace('font-size:18px;', 'font-size:24px;')
  .replace('点击头像可看当前大图、上传默认头像，或切换原版与 Q 版头像组。', '点击头像可看当前大图、切换原版与 Q 版头像组、调整气泡头像大小（小/中/大），或上传/清除自定义默认头像。');
fs.writeFileSync(BUILD_CARD_SRC, buildCardText, 'utf8');

console.log('Patched card, okh_bubble_side.js, and build_card.cjs successfully!');
