'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),asset=s=>globalThis.assets?.[s]||s;
const icons={
left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'m5 5 14 14M5 19 19 5',
pair:'M12 20v-2a5 5 0 0 0-10 0v2M10.2 7a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 1 1 6.4 0M22 20v-2a5 5 0 0 0-7-4.6M15 4a3.2 3.2 0 1 1 0 6.4',
eye:'M1 12Q12-4 23 12 12 28 1 12ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 1m6 0 4-1M5 13l4 1m6 0 4-1',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
feather:'M2 22 16 8M5 19C3 9 12 2 22 2q0 5-3 9l-5 1 2 2Q12 20 5 19ZM6 22h12',
send:'M3 3 22 12 3 21l3-9zM6 12h16',watch:'M21 13.5a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 2h4m-2 0v2.5m0 3v6l4 2',
land:'M2 19l7-12 5 8 3-5 5 9H2ZM7 11l2 1 2-1M18 4a2 2 0 1 0 0 .1'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
all('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)));
$('#next').insertAdjacentHTML('beforeend',icon('right'));
const page=$('#page'),reader=$('#reader'),actors=$('#actors'),stage=$('#stage'),mobile=()=>matchMedia('(max-width:999px)').matches;
const who=[null,['妮丝','二阶法师','#f7cf96','smile',.92],['伊丝娜','三阶斥候','#ffaca5','smirk',1],['奥罗拉','二阶牧师','#a6d6ff','smile',1],['古兰','四阶重剑宗师','#d8bfff','neutral',1.035]];
const moods=['','微笑','会意','温柔','平静'],notes=['','把手里的晶片翻了个面。','耳朵朝这边转了转。','在一旁听着你们说话。','安静地望向这边。'];
const url=s=>'url("'+asset(s)+'")',set=(k,v)=>document.documentElement.style.setProperty('--'+k,v);
let scene,idx,spoken=[],titles=[],selected=-1,chapter=-1,manual='',tab=0,pending=0,hold=null,tipId,frameKey,custom=false;
function tip(s){$('#hint').textContent=s;$('#hint').style.opacity=1;clearTimeout(tipId);tipId=setTimeout(()=>$('#hint').style.opacity=0,1550)}
function soundlessWatch(e){
 const layer=n=>'<img alt="" class="'+n+'" src="'+asset('wp/'+n+'.png')+'">';
 e.innerHTML='<div class="clock">'+['shell','numbers','second','hour','minute','pin'].map(layer).join('')+'<div class="cover">'+layer('lid_front')+'<div class="inside"><img class="picture" alt="">'+layer('window')+'</div></div>'+layer('hinge')+'</div>';
}
['#smallWatch','#bigWatch'].forEach(s=>soundlessWatch($(s)));
function time(){
 let hour=idx===4?['19:26','19:27','19:28','19:31'][chapter]:scene.time;
 let [h,m]=hour.split(':').map(Number);
 all('p.hour').forEach(e=>e.textContent=hour);
 all('img.hour').forEach(e=>e.style.transform='rotate('+((h%12+m/60)*30)+'deg)');
 all('img.minute').forEach(e=>e.style.transform='rotate('+m*6+'deg)');
 $('#place small').textContent=hour+'  ·  '+scene.period
}
const glowSvg=g=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" viewBox="0 0 1536 1024"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffb565"/><stop offset=".45" stop-color="#ff9445" stop-opacity=".35"/><stop offset="1" stop-color="#ff8030" stop-opacity="0"/></radialGradient></defs>'+g.map(([x,y,r,a])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#g)" opacity="'+a+'"/>').join('')+'</svg>')+'")';
function portrait(i,mood){return asset('face/'+i+(mood||who[i][3])+'.webp')}
function draw(){
 const r=spoken[selected];if(!r)return;
 const slots=manual||r.slots,active=slots.includes(r.i)?r.i:slots[0];
 actors.classList.toggle('duo',slots.length===2);
 actors.style.setProperty("--tall",Math.max(...[...slots].map(i=>who[i][4])));
 actors.style.setProperty("--span",slots==="23"?(manual||r.pose[2]==="1"?"104cqw":"110cqw"):"116cqw");
 let signature=slots+':'+[...slots].map(i=>manual?'1':r.pose[i]).join('');
 if(signature!==frameKey){
 actors.innerHTML=[...slots].map(i=>'<div class="figure" data-person="'+i+'" data-pose="'+(manual?'1':r.pose[i])+'" style="--src:'+url('actor/'+i+(manual?'1':r.pose[i])+'.webp').replace(/"/g,"'")+';--scale:'+who[i][4]+'"><img alt="'+who[i][0]+'" src="'+asset('actor/'+i+(manual?'1':r.pose[i])+'.webp')+'"></div>').join('');
 frameKey=signature;
 }
 all('.figure').forEach(e=>e.classList.toggle('quiet',e.dataset.person!==active));
 all('.speaker').forEach(e=>e.textContent=who[active][0]);set('name',who[active][2]);
 all('[data-prev]').forEach(b=>b.disabled=selected===0);all('[data-next]').forEach(b=>b.disabled=selected===spoken.length-1);
 all('.talk.active').forEach(e=>e.classList.remove('active'));if(active===r.i)r.el.classList.add('active');
 if(tab===0)all('.member').forEach(b=>{let i=b.dataset.person;b.classList.toggle('on',active===i);b.querySelector('img').src=portrait(i,r.emo[i])});
}
function shelf(){
 const list=$('#list');all('nav button').forEach((e,i)=>e.classList.toggle('on',i===tab));
 let roster=scene.roster;
 if(tab===0){
 list.innerHTML='<h2>在场人物<i></i><small>'+roster.length+' 人</small></h2>'+[...roster].map(i=>'<button class="member" data-person="'+i+'" style="--n:'+who[i][2]+'"><img alt="" src="'+portrait(i)+'"><span><b>'+who[i][0]+'</b><small>'+who[i][1]+'</small><br>'+(idx===4&&chapter===0?['','正等你再数一遍。','把尾巴也挪进了画面。','含笑看向晶片后面的你。','给你留了个位置。'][i]:notes[i])+'</span>'+icon('right')+'</button>').join('');
 all('.member').forEach(b=>b.onclick=()=>{camera(manual===b.dataset.person?'':b.dataset.person);if(mobile())dock(false)})
 }else if(tab===1){
 list.innerHTML='<h2>地点<i></i></h2>'+scenes.map((s,i)=>'<button class="miniStory '+(i===idx?'on':'')+'">'+s.place+'　·　'+s.period+'</button>').join('');
 all('.miniStory').forEach((b,i)=>b.onclick=()=>{loadScene(i);if(mobile())dock(false)})
 }else{
 list.innerHTML='<h2>本篇目录<i></i></h2>'+titles.map((s,i)=>'<button class="miniStory '+(i===chapter?'on':'')+'">0'+(i+1)+'　'+s.title+'</button>').join('');
 all('.miniStory').forEach((b,i)=>b.onclick=()=>{jump(i);if(mobile())dock(false)})
 }
 draw()
}
function camera(slots){manual=slots;actors.classList.remove('hide');stage.classList.remove('empty');shelf()}
function stageTitle(){
 const sb=$('#subtitle');sb.querySelector('small').textContent=scene.period;sb.querySelector('b').textContent=idx===4&&chapter===0?'第五个人':titles[chapter].title;
 sb.classList.remove('appear');void sb.offsetWidth;sb.classList.add('appear')
}
function select(k){
 if(k<0||k>=spoken.length)return;
 selected=k;let ch=spoken[k].ch;
 if(ch!==chapter){chapter=ch;time();stageTitle();shelf()}else draw();
 $('#prev').disabled=ch===0;$('#next').disabled=ch===titles.length-1;
}
function progress(){
 let max=reader.scrollHeight-reader.clientHeight,ratio=max>1?reader.scrollTop/max:0;
 $('#range').value=ratio*1000;$('#pct').textContent=Math.round(ratio*100)+'%';set('at',ratio*100+'%')
}
function follow(){
 pending=0;progress();let y=reader.scrollTop,h=reader.clientHeight,max=reader.scrollHeight-h;
 if(!spoken.length||hold!==null&&Math.abs(hold-y)<2)return;hold=null;
 let at=y+Math.min(h*.32,108),k=0;
 for(let j=0;j<spoken.length;j++)if(spoken[j].el.offsetTop<=at)k=j;
 if(y>0&&max-y<=2)k=spoken.length-1;
 if(selected!==k){manual='';select(k);shelf()}
}
function choose(k,move=true){
 if(k<0||k>=spoken.length)return;
 let el=spoken[k].el;
 if(move&&(el.offsetTop<reader.scrollTop+4||el.offsetTop+el.offsetHeight>reader.scrollTop+reader.clientHeight-5))reader.scrollTop=el.offsetTop-55;
 hold=reader.scrollTop;manual='';select(k);shelf();progress()
}
function jump(i){if(!titles[i])return;reader.scrollTop=Math.max(0,titles[i].el.offsetTop-19);choose(spoken.findIndex(x=>x.ch===i),false)}
function loadScene(id){
 idx=id;scene=scenes[id];spoken=[];titles=[];chapter=selected=-1;manual='';tab=0;frameKey='';reader.replaceChildren();reader.scrollTop=0;actors.classList.remove('hide');stage.classList.remove('empty');
 set('pic',url('bg/'+scene.key+'.webp'));set('focus',scene.focus+'%');set('tile',scene.tile?url('wp/'+scene.tile+'.webp'):'none');
 page.classList.remove('shift');void page.offsetWidth;page.classList.add('shift');page.classList.toggle('day',!scene.night);set('paperTint',scene.night?'rgba(14,24,40,.84)':'rgba(24,40,62,.78)');set('dockTint',scene.night?'rgba(12,21,36,.88)':'rgba(20,36,58,.82)');
 set('rim',scene.rim||'none');set('rimA',scene.rimA||0);set('glow',scene.glow?glowSvg(scene.glow):'none');stage.classList.toggle('flick',!!scene.glow);
 set('tint',scene.tint||(scene.night?'rgba(6,14,30,.42)':'rgba(24,44,74,.18)'));set('light',scene.night?(idx===2||idx===4?'1px':'-1px')+' 0 1px rgba(255,196,130,.30)':'0 0 1px rgba(200,220,255,.35)');
 $('#place strong').textContent=scene.place;all('.address').forEach(e=>e.textContent=scene.place+'　·　'+scene.period);
 all('.picture').forEach(e=>e.src=asset(scene.inner?'wp/'+scene.inner+'.png':'bg/home.webp'));
 $('#flakes').replaceChildren();
 if(scene.outdoor&&scene.snow)for(let i=0;i<46;i++){
 let s=document.createElement('i'),l=i<26?0:i<41?1:2;
 let size=[1,2,3+i%2][l],duration=[18,12,7][l]+(i%4)*.72;
 s.style.cssText='left:'+((i*47)%108-7)+'%;width:'+size+'px;height:'+size+'px;opacity:'+([.35,.60,.64][l])+';animation-duration:'+duration+'s;animation-delay:-'+(duration*((i*17)%47)/47)+'s;filter:blur('+(l===2?1:0)+'px)';$('#flakes').append(s)
 }
 let pose,emo,ch=-1;
 for(const raw of scene.lines.split('\n')){
  if(!raw.trim())continue;
  if(raw[0]==='#'){ch++;let el=document.createElement('h2'),title=raw.slice(1);el.innerHTML='<em>0'+(ch+1)+'</em>'+title+'<i></i><small>'+scene.label+'</small>';titles.push({title,el});reader.append(el);
  pose=['',...((idx===4?['1221','4415','3321','1113'][ch]:'1111'))];emo={};continue}
  let [tag,txt,slots]=raw.split('|'),el=document.createElement('p');reader.append(el);
  if(!slots){el.textContent=txt;if(tag==='我')el.className='own';continue}
  let i=tag[0],emotion=tag.slice(1).replace(/^\d/,'');pose[i]=/^\d$/.test(tag[1])?tag[1]:'1';emo[i]=emotion;
  el.className='talk';el.innerHTML='<span class="tag" style="--n:'+who[i][2]+'"><img alt="" src="'+portrait(i,emotion)+'">'+who[i][0]+'</span>';
  el.append(document.createTextNode(txt));const k=spoken.length;el.onclick=()=>choose(k,false);
  spoken.push({i,slots,el,pose:[...pose],emo:{...emo},ch})
 }
 hold=0;select(0);progress();all('#choices button').forEach((b,i)=>b.classList.toggle('on',idx===i))
}
function dock(open){
 if(mobile()){page.classList.toggle('drawer',open);$('#shade').hidden=!open}
 else page.classList.toggle('collapse',!open)
}
all('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;shelf()});
all('[data-prev]').forEach(b=>b.onclick=()=>choose(selected-1));all('[data-next]').forEach(b=>b.onclick=()=>choose(selected+1));
reader.onscroll=()=>{if(!pending)pending=requestAnimationFrame(follow)};
$('#range').oninput=e=>{hold=null;reader.scrollTop=(reader.scrollHeight-reader.clientHeight)*e.target.value/1000};
$('#prev').onclick=()=>jump(chapter-1);$('#next').onclick=()=>jump(chapter+1);
$('#larger').onclick=()=>{reader.classList.toggle('big');choose(selected)};
$('#full').onclick=()=>{let full=page.classList.toggle('full');$('#full').lastChild.textContent=full?'收起':'全文';choose(selected)};
$('#choices').innerHTML=scenes.map(s=>'<button style=\'--image:'+url('bg/'+s.key+'.webp')+'\'>'+s.place+' · '+s.label+'</button>').join('');
all('#choices button').forEach((b,i)=>b.onclick=()=>{$('#gallery').close();loadScene(i)});
$('#place').onclick=$('.menu').onclick=()=>$('#gallery').showModal();
$('#smallWatch').onclick=()=>{$('#bigWatch').classList.remove('closed');$('#zoom').showModal()};
$('#bigWatch').onclick=()=>$('#bigWatch').classList.toggle('closed');
all('[data-exit]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
all('dialog').forEach(d=>d.onclick=e=>{if(e.target===d)d.close()});
$('#shade').onclick=$('#fold').onclick=()=>dock(false);
$('#sideBtn').onclick=$('.brooch').onclick=()=>dock(mobile()?!page.classList.contains('drawer'):page.classList.contains('collapse'));
$('#cast').onclick=()=>{camera(manual===''?'1':manual==='1'?'13':manual==='13'?'23':'');tip({'':'跟随对白','1':'构图 · 妮丝','13':'构图 · 妮丝与奥罗拉','23':'构图 · 伊丝娜与奥罗拉'}[manual])};
$('#eye').onclick=()=>{actors.classList.toggle('hide');stage.classList.toggle('empty')};
$('#draft').onsubmit=e=>{e.preventDefault();if(!$('#line').value.trim())return $('#line').focus();$('#sample p').textContent=$('#line').value;$('#sample').showModal()};
window.addEventListener('resize',()=>{$('#shade').hidden=true;page.classList.remove('drawer');progress()});
loadScene(0);
