const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=k=>fs.readFileSync(k,'utf8'),html=read('lab/preview.tpl').replace('/*CORE*/',()=>read('lab/guide.js'))
fs.writeFileSync('窗边的空椅子.html',html)
const els=Object.fromEntries(Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>[m[1],{value:'',focus(){}}]))
const ctx={structuredClone,document:{getElementById:k=>els[k]}}
for(const item of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInNewContext(item[1],ctx)
const click=k=>{assert(!els[k].disabled,k);els[k].onclick()}
click('commit');assert(els.fill.disabled);assert(!els.audit.textContent.includes('椅子'));click('undo');click('fill');assert(els.draft.value.length);assert(els.last.textContent.includes('还没有'));click('clear');assert(!els.draft.value)
els.draft.value='<b>改写</b>';els.draft.oninput();assert(els.fill.disabled);els.evidence.value='经历中';click('commit');assert.equal(els.last.textContent,'<b>改写</b>');click('save')
els.evidence.value='婉拒';click('commit');assert(els.fill.disabled);click('undo');assert(!els.fill.disabled);click('reset');click('restore');assert(els.note.textContent.includes('家人'))
els.focus.checked=true;els.focus.onchange();assert(els.fill.disabled);click('cancel');assert(els.message.textContent.includes('已取消'))
let handles={},logs=[],pr={eventOn:(k,fn)=>{handles[k]=fn;return {stop:()=>delete handles[k]}},tavern_events:{CHAT_COMPLETION_PROMPT_READY:'a',MESSAGE_SENT:'b',GENERATE_AFTER_COMBINE_PROMPTS:'c'},console:{info:(n,s)=>logs.push(JSON.parse(s))}}
vm.runInNewContext(read('lab/tt-observer.js'),pr);handles.a({chat:[{content:'secret SNOW_TEST_873'}]});handles.b(6);handles.c({prompt:'WARD_TEST_298'});assert.equal(logs[1].snow,1);assert.equal(logs[3].ward,1);assert(!JSON.stringify(logs).includes('secret'));pr.stopOakProbe();assert(!Object.keys(handles).length)
const summary={scope:'control stubs only, no layout engine or TT',flow:'fill, clear, edit, save, decline, undo, reset, restore, focus, cancel',probe:logs}
fs.writeFileSync('report/ui.json',JSON.stringify(summary,null,2));console.log(summary)