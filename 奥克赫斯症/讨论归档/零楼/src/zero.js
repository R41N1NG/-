(()=>{'use strict';
const root=document.getElementById('zero'),$=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
const icons={
snow:'M12 1v22M8.8 3.5 12 6.2l3.2-2.7M8.8 20.5l3.2-2.7 3.2 2.7M2.5 6.5l19 11M2.5 17.5l19-11M3 10.4l4-1.3-.6-4.2M17.6 19.1l-.6-4.2 4-1.3M3 13.6l4 1.3-.6 4.2M17.6 4.9 17 9.1l4 1.3',
compass:'M21.4 12a9.4 9.4 0 1 1-18.8 0 9.4 9.4 0 0 1 18.8 0ZM17.1 6.9l-3.2 7-7 3.2 3.2-7zM10.1 10.1l3.8 3.8M12 1v3M12 20v3M1 12h3M20 12h3',
bookmark:'M5 3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v19l-7-4-7 4zM12 5v8M8 9h8m-6-2 4 4m0-4-4 4',
pen:'M2 22 16 8M5 19C3 9 12 2 22 2q0 5-3 9l-5 1 2 2Q12 20 5 19ZM7 22h12',
book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 1m6 0 4-1M5 13l4 1m6 0 4-1',
close:'M5 5l14 14M5 19 19 5',home:'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
all('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
$('.frame').innerHTML=('<svg viewBox="0 0 84 84"><path d="M0 72V16L16 0H72M0 50l8-10V23L23 8h17l10-8M3 3l13 13M16 16C9 35 21 38 19 49q-9-13-3-33C35 9 38 21 49 19q-13-9-33-3ZM16 16l17 17"/><path fill="currentColor" stroke="none" d="m32 23 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM4 0 0 4l4 4 4-4z"/></svg>').repeat(4);
// An embedding host may handle the two actions synchronously with preventDefault().
function delegate(action,detail){
 const event=new CustomEvent('frostleaf:'+action,{detail,cancelable:true});
 return !root.dispatchEvent(event);
}
const storage='frostleaf.zero.demo.v1.';
const blank=()=>({name:'',about:''}),valid=p=>p&&typeof p.name==='string'&&typeof p.about==='string';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(storage+key))??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(storage+key,JSON.stringify(value));return true}catch{return false}}
let personal=read('profile',blank()),slots=read('slots',[]),run=null,timer,snow=read('snow',!matchMedia('(prefers-reduced-motion: reduce)').matches);
if(!valid(personal))personal=blank();
slots=Array.isArray(slots)?slots.filter(s=>s&&valid(s.profile)&&typeof s.draft==='string'&&Number.isFinite(s.at)&&typeof s.id==='string'):[];
const short=(s,n=12)=>[...s].length<=n?s:[...s].slice(0,n).join('')+'…';
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',2300)}
function flakes(){
 $('#snow').replaceChildren();$('#weather').setAttribute('aria-pressed',String(!!snow));
 if(!snow)return;
 for(let i=0;i<58;i++){let e=document.createElement('i'),l=i<34?0:i<53?1:2,r=[1,2,3+i%2][l],t=[20,13,8][l]+i%5;
 e.style.cssText='left:'+((i*37)%109)+'%;width:'+r+'px;height:'+r+'px;opacity:'+[.42,.65,.66][l]+';animation-duration:'+t+'s;animation-delay:-'+t*((i*13)%59)/59+'s;filter:blur('+(l===2?1:0)+'px)';$('#snow').append(e)}
}
$('#weather').onclick=()=>{snow=!snow;write('snow',snow);flakes()};flakes();
$('#allow').checked=read('earlyNotes',false)===true;
$('#allow').onchange=e=>{if(!write('earlyNotes',e.target.checked))toast('偏好只保留在当前页面')};
function counter(){$('#counter').textContent=$('#about').value.length+' / 1400'}
$('#about').oninput=counter;
function show(page){
 if(page==="records"&&delegate("restore",{}))return;
 if(!['profile','guide','records','home','story'].includes(page))return;
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 $('#toast').textContent='';root.dataset.page=page;all('.page').forEach(e=>e.hidden=e.id!==page);
 if(page==='home'){$('#signed').textContent=personal.name?'旅人　'+short(personal.name):'已填写自设';$('#signed').hidden=!(personal.name||personal.about)}
 if(page==='profile'){$('#name').value=personal.name;$('#about').value=personal.about;counter()}
 if(page==='records')drawSlots();
 let panel=$('#'+page);panel.scrollTop=0;panel.tabIndex=-1;panel.focus({preventScroll:true});panel.style.outline='none'
}
all('[data-go]').forEach(e=>e.onclick=()=>show(e.dataset.go));
$('#form').onsubmit=e=>{e.preventDefault();personal={name:$('#name').value.trim(),about:$('#about').value.trim()};
 let success=write('profile',personal),go=e.submitter?.value==='start';
 if(go)start();else show('home');
 if(!success)toast('自设仅保留在当前页面');else if(!go)toast(personal.name||personal.about?'自设已保存':'已清空补充自设')
};
const opener=window.frostleafOpening;
let j=0;
for(let line of opener.trim().split(/\n\s*\n/)){
 let p=document.createElement('p');
 if(line.startsWith('“')){p.className='line';let b=document.createElement('b'),img=new Image();
 img.alt='';img.src=['art/1teasing.webp','art/1smile.webp','art/1neutral.webp','art/1teasing.webp'][j++];b.append(img,'妮丝');p.append(b)}
 p.append(document.createTextNode(line));$('#lines').append(p)
}
function start(snapshot){
 if(!snapshot&&delegate("begin",{profile:{...personal},earlyNotes:$('#allow').checked,opening:opener}))return;
 run=snapshot?{...snapshot,profile:{...snapshot.profile}}:{profile:{...personal},draft:'',id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),at:Date.now()};
 const badge=$('#identity');badge.replaceChildren();badge.innerHTML=icon('pen');badge.append(short(run.profile.name||'我的自设',10));
 $('#words').value=run.draft;$('#saved').textContent=snapshot?'已读回草稿':'本机草稿';show('story');
 if(snapshot&&run.draft)requestAnimationFrame(()=>$('#story').scrollTop=$('#story').scrollHeight);
}
all('[data-action="go"]').forEach(el=>el.onclick=()=>start());
$('#identity').onclick=()=>{$('#detail h3').textContent=run.profile.name||'妮丝的哥哥';$('#detail p').textContent=run.profile.about||'二阶冒险者。';$('#detail').showModal()};
$('#dismiss').onclick=()=>$('#detail').close();
function save(){
 run.draft=$('#words').value;run.at=Date.now();
 slots=[{...run,profile:{...run.profile}},...slots.filter(s=>s.id!==run.id)];
 let ok=write('slots',slots);$('#saved').textContent=ok?'草稿已保存':'仅在本页保留';return ok
}
$('#words').oninput=()=>$('#saved').textContent=$('#words').value===run.draft?'本机草稿':'尚未保存';
$('#response').onsubmit=e=>{e.preventDefault();toast(save()?'草稿已保存，可从标题页读回':'本机存储不可用，草稿仅保留在本页')};
function back(){let changed=run&&run.draft!==$('#words').value,ok=!changed||save();show('home');if(changed)toast(ok?'已自动保存回应草稿':'草稿只保留在当前页面')}
$('#return').onclick=$('[data-action="back"]').onclick=back;
function drawSlots(){
 const list=$('#slots');list.replaceChildren();
 $('#slotnote').textContent=slots.length?'只列出本浏览器的旅程。读档会沿用启程时的自设。':'还没有存档。启程后，在妮丝的邀请下写一句回应，点「保存草稿」就能在这里继续。';
 for(let s of slots){let el=document.createElement('div'),btn=document.createElement('button'),del=document.createElement('button');el.className='slot';
 for(let [tag,v] of [['strong',(s.profile.name||'妮丝的哥哥')+'　·　湖畔'],['small',new Date(s.at).toLocaleString('zh-CN',{hour12:false})],['span',s.draft||'留影倒数']]){
 let field=document.createElement(tag);field.textContent=v;btn.append(field)}
 btn.onclick=()=>start(s);del.textContent='删除';del.onclick=()=>{if(del.textContent==='删除'){del.textContent='确认删除';setTimeout(()=>del.textContent='删除',3400);return}
 let kept=slots.filter(v=>v.id!==s.id);if(!write('slots',kept)){toast('无法更新本机存档');return}slots=kept;drawSlots()};
 el.append(btn,del);list.append(el)}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#detail').open){if(root.dataset.page==='story')back();else if(root.dataset.page!=='home')show('home')}});
const vv=window.visualViewport;
if(vv){
 const fit=()=>{const editing=root.contains(document.activeElement)&&['INPUT','TEXTAREA'].includes(document.activeElement.tagName);
 if(editing&&vv.scale===1){root.style.height=vv.height+'px';document.activeElement.scrollIntoView({block:'nearest'})}
 else root.style.height=''};
 vv.addEventListener('resize',fit);
 root.addEventListener('focusin',fit);
 root.addEventListener('focusout',()=>requestAnimationFrame(fit));
}
show('home')
})();
