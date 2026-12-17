<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>奥克赫斯症 · 窗边的空椅子</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f2e9;color:#243c37;font:16px/1.7 system-ui,"Microsoft Yahei",sans-serif}main{max-width:960px;margin:5vh auto;padding:0 22px}header,footer,.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
header{border-bottom:1px solid #c6d0c7;padding-bottom:14px}small,summary,.tag{font:600 13px/1.6 system-ui;color:#506d63;letter-spacing:.06em}h1,h2,article p{font-family:"Songti SC",SimSun,serif}h1{font-size:clamp(26px,4vw,38px);margin:6px 0 20px}h2{font-size:20px;margin:0 0 10px}article{background:#19483f;color:#fcf7e9;position:relative;border-radius:15px;padding:26px 30px;overflow:hidden;margin:22px 0}article small{color:#f7d9a4}article p{font-size:20px;max-width:70%;margin-bottom:4px}svg{position:absolute;bottom:-3px;right:0;width:200px;height:165px}section,details{padding:20px;border:1px solid #d9dbd0;border-radius:14px;background:#fffefa;min-width:0}details{margin:16px 0}summary{cursor:pointer}button,textarea,select{font:inherit;color:inherit;max-width:100%}button,select{border:1px solid #c1cfc5;border-radius:8px;background:#fafaf5;cursor:pointer;padding:8px 14px}button:hover{background:#e9efe8}.primary,.primary:hover{background:#246456;color:white}textarea{width:100%;background:#f9f8f2;border:1px solid #d8ddd5;border-radius:8px;padding:10px;resize:vertical;margin:14px 0 8px;display:block}button:disabled{opacity:.45;cursor:default}.grid{display:grid;grid-template-columns:1.6fr 1fr;gap:16px}footer,.sub{font-size:14px;color:#53675e}output,pre{white-space:pre-wrap;overflow-wrap:anywhere}#message{display:block;margin-top:12px;color:#964927}#note{border-left:3px solid #b58a4d;padding-left:12px}#help{padding:8px 0}pre{font-size:14px}
@media(max-width:650px){main{margin:16px auto;padding:0 12px}.grid{grid-template-columns:1fr}article{padding:18px}article p{max-width:100%;font-size:18px}svg{opacity:.12}section{padding:15px}button,select{padding:8px 10px}article p{position:relative}footer{padding-bottom:20px}}
</style>
<main><header><b>奥克赫斯症　／　旅途手记</b><small>作者实验 · 离线样本 02</small></header>
<article><svg aria-hidden="true" viewBox="0 0 200 165" fill="none" stroke="#cfddc8" stroke-width="2"><circle cx="137" cy="50" r="30" fill="#f8d5a1" stroke="none"/><path d="M27 3H179V112H27zM104 3V112M27 63H179M17 117H190M12 156H191" opacity=".55"/><path d="M64 154L60 80Q60 73 66 73H99Q104 73 104 80L107 154M61 119H122L132 131H63M130 131V154" stroke-width="4" fill="#19483f" stroke-linejoin="round"/><path d="M70 82H96M70 90H96M71 98H96"/></svg>
<small>圣白桦临床医学中心　·　第七特护病房</small><h1>窗边的空椅子</h1><p id="scene" aria-live="polite"></p></article>
<div class="grid"><section><div class="row"><h2>你想怎么回应？</h2><button id="fill">借一句开头</button></div>
<label for="draft" class="sub">随意写，也可以留空。借用的文字只填进草稿。</label>
<textarea id="draft" rows="3" placeholder="我去借了两把椅子，请古兰也坐下来。"></textarea>
<div class="row"><button id="clear">清空草稿</button><button id="undo">撤回上一楼</button></div>
<details open><summary>作者标注 · 模拟这一楼写完后的事实</summary>
<p class="sub">离线版没有接模型。请按实际情节标注，正式界面不展示这些选项。</p>
<div class="row"><select aria-label="这次发生了什么" id="evidence"><option value="">只聊了别的事</option><option>经历中</option><option>陪伴</option><option>婉拒</option><option>另约</option><option>错过</option></select><button class="primary" id="commit">记下一楼</button></div></details>
<output id="message" aria-live="polite"></output></section>
<section><span class="tag">最近的牵挂</span><p id="note"></p><hr style="border:0;border-top:1px solid #d9dbd0">
<h2>上一楼的草稿</h2><p id="last" style="overflow-wrap:anywhere"></p><div class="row"><button id="save">暂存本局</button><button id="restore">读回</button><button id="reset">重新试演</button></div>
<p class="sub">暂存只在本页内存中保留，刷新即清除。</p></section></div>
<details><summary>作者检查 · 下一轮会给模型什么</summary><pre id="audit"></pre><div class="row"><label><input id="focus" type="checkbox">玩家正在谈另一件重要的事</label><button id="cancel">模拟取消生成</button></div></details>
<footer>这是一段引导实验，页面不联网，也不会自动发送消息。<span>第二幕　／　故事讲到哪里了</span></footer></main>
<script>/*CORE*/</script><script>
const {Lab,view}=OakLab,$=id=>document.getElementById(id);let a,slot
function say(t){$('message').textContent=t}
function draw(msg=''){
 const s=a.state,v=view(s,{focus:$('focus').checked}),r=a.rows.at(-1)
 $('scene').textContent=s.flags.paused?'话题暂时转开了。这场讨论还没有新的记录。':view(s).line;$('fill').disabled=!v.optional||!!$('draft').value;$('undo').disabled=a.rows.length<=2
 $('note').textContent=s.chair==='经历中'?'妮丝想有家人陪她听这次讨论。':'暂时没有需要回看的事。'
 $('last').textContent=a.rows.length===2?'还没有记录。':r.source||'（没有输入文字）'
 $('audit').textContent='样本楼号 '+(a.rows.length-2)+'　／　'+s.chair+'\n\n'+v.prompt;$('restore').disabled=!slot;say(msg)
}
function fresh(){a=new Lab();a.play({cut:true,familyNow:true});$('draft').value='';$('evidence').value='';$('focus').checked=false;draw()}
$('fill').onclick=()=>{$('draft').value=view(a.state).draft;draw('开头已填入，可以改写或清空。');$('draft').focus()}
$('draft').oninput=()=>draw();$('focus').onchange=()=>draw()
$('clear').onclick=()=>{$('draft').value='';draw()}
$('commit').onclick=()=>{let ev=$('evidence').value;if(ev&&!['未开始','经历中'].includes(a.state.chair)){say('这次讨论已有结果。修改旧结果可撤回对应楼层，也可选择只聊别的事。');return}
 a.finish(a.begin({focus:$('focus').checked,refusal:ev==='婉拒'}),{scene:ev,pause:!ev},{},$('draft').value);$('draft').value='';$('evidence').value='';draw('本楼已记录。')}
$('undo').onclick=()=>{a.back();draw('已按上一楼恢复。')}
$('reset').onclick=fresh;$('save').onclick=()=>{slot=a.export();draw('已暂存当前记录。')}
$('restore').onclick=()=>{a.stop();a=Lab.load(slot,a.id);$('draft').value='';$('focus').checked=false;$('evidence').value='';draw('已读回暂存记录。')}
$('cancel').onclick=()=>{a.begin();a.stop();draw('已取消，草稿和记录都没有变化。')};fresh()
</script></html>