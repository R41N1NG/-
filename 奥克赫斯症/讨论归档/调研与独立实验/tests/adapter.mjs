// node 24. Tests upstream functions in a fake host. Execute only verified, trusted sources.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import {stripTypeScriptTypes as strip} from 'node:module'; import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module';import {EventEmitter} from 'node:events'
import assert from 'node:assert/strict';import {createHash} from 'node:crypto'
const root=path.resolve(process.argv[2]||'../work'), file=p=>path.join(root,p),read=p=>fs.readFileSync(file(p),'utf8')
const lock=JSON.parse(fs.readFileSync('tests/lock.json'))
for(const [k,v] of Object.entries(lock))assert.equal(createHash('sha256').update(fs.readFileSync(file(k))).digest('hex'),v.hash,k)
const src=k=>read('src/'+k),report={}
fs.writeFileSync(file('vendor/package.json'),'{"type":"module"}')
for(const dir of ['core','classic','locales'])for(const name of fs.readdirSync(file('vendor/'+dir)).filter(n=>n.endsWith('.ts'))){
 let f='vendor/'+dir+'/'+name
 fs.writeFileSync(file(f.slice(0,-2)+'js'),strip(read(f),{mode:'transform'}))
}
const z=await import(pathToFileURL(file('vendor/classic/external.js'))),_=createRequire(import.meta.url)(file('vendor/lodash.cjs'))
const run=(s,c)=>vm.runInNewContext(strip(s.replace(/^import .*;$/gm,'').replace(/^export /gm,''),{mode:'transform'}),c,{timeout:2000})
let bus=new EventEmitter(),prompts={},pagehide=[],ctx={_,eventSource:bus,extension_prompts:prompts,setExtensionPrompt:(id,...args)=>prompts[id]=args,window:{},$:()=>({on:(k,f)=>pagehide.push(f)}),tavern_events:{GENERATION_ENDED:'done',GENERATION_STOPPED:'stop'},iframe_events:{GENERATION_ENDED:'frame'}}
run(src('ii'),ctx)
const inject=id=>ctx.injectPrompts([{id,position:'in_chat',depth:1,role:'system',content:'fixture',should_scan:false}],{once:true})
let a=inject('one');assert.equal(prompts.one[3],false);bus.emit('stop');assert(!prompts.one);a.uninject()
let b=inject('regen');bus.emit('done');assert(!prompts.regen);b.uninject()
let c=inject('leave'); c.uninject();assert(!prompts.leave)
let d=inject('reuse');let e=inject('reuse');d.uninject();assert(!prompts.reuse);e.uninject()
let f=inject('epoch1');let g=inject('epoch2');f.uninject();assert(prompts.epoch2);pagehide.forEach(fn=>fn());assert.equal(Object.keys(prompts).length,0)
report.injection={stop:true,end:true,manual:true,pagehide:true,sameIdCollision:true,uniqueManualCleanup:true,retainedPageCallbacksInMock:pagehide.length}
let saves=0,chat=[{variables:[{i:0},{i:1}],swipes:['a','b'],swipe_id:1},{is_system:true}],vc={chat,_,klona:structuredClone,saveChatConditionalDebounced(){saves++}}
const lines=(s,a,b)=>s.split('\n').slice(a-1,b).join('\n')
run(lines(src('v'),56,98)+'\n'+lines(src('v'),128,191),vc)
const opt=message_id=>({type:'message',message_id})
assert.equal(vc.getVariables(opt('latest')).i,1);vc.replaceVariables({i:2},opt('latest'));assert.equal(chat[1].variables[0].i,2)
vc.replaceVariables({i:3},opt(0));assert.equal(chat[0].variables[1].i,3);chat[0].swipe_id=0;assert.equal(vc.getVariables(opt(0)).i,0)
report.tail={latestRead:0,latestWrite:1,explicitSwipeValues:chat[0].variables,saveRequests:saves}
let cl=Array.from({length:121},(_,i)=>({swipes:['a','b'],variables:[{stat_data:{i},local:'x'},{stat_data:{i},snapshot:i===7}]}))
let cc={_,SillyTavern:{chat:cl},saveChatDebounced(){}};run(src('clean'),cc);let count=cc.cleanupMessageVariables(0,100,50)
assert.equal(count,98);assert(!cl[7].variables[0].stat_data);assert(cl[7].variables[1].stat_data);assert(cl[50].variables[0].snapshot);assert(cl[101].variables[0].stat_data)
report.cleanup={removedAtLeastOneSwipe:count,manualSnapshotRetained:true,otherFieldRetained:cl[7].variables[0].local==='x'}
let callbacks={},err=[],zc={_,z,klona:structuredClone,console:{info(){},warn(){},error(){}},$:()=>({prop:()=>false}),prettifyErrorWithInput:()=> 'invalid',eventOn:(k,f)=>callbacks[k]=f,registerVariableSchema:()=>{}}
run(src('z'),zc);zc.registerMvuSchema(z.object({energy:z.number().min(0).max(3).default(1),_act:z.number().default(1)}))
let data={stat_data:{},delta_data:{},display_data:{}};callbacks.mag_variable_initialized(data,0)
assert.equal(data.stat_data.energy,1)
function set(k,v){const cs=[{type:'set',args:[k,JSON.stringify(v)],full_match:'fixture'}];callbacks.mag_command_parsed_for_zod(data,cs,'',e=>err.push(e));callbacks.mag_command_parsed_ended_for_zod(data,cs); assert.equal(cs.length,0)}
set('energy',2);set('energy',200);set('energy','bad');assert.equal(data.stat_data.energy,2);assert(err.length>=2)
set('_act',4);assert.equal(data.stat_data._act,1);set('extra',true);assert.equal(data.stat_data.extra,true)
set('',{energy:1,_act:4});assert.equal(data.stat_data._act,4)
callbacks.mag_variable_update_ended_for_zod(data);assert(!data.display_data&&!data.delta_data)
report.schema={invalidRejected:err.length,looseKeyAccepted:true,directUnderscoreBlocked:true,wholeRootChangedUnderscore:true,displayDeltaRemoved:true}
let pc={};for(const k of ['utils','front'])vm.runInNewContext(src(k),pc)
let parse=pc.OKH_APP_PARSE.parseStatusBar,bar='<status_bar><time elapsed="15" /></status_bar>',fake=bar.replace('15','420')
const cases={plain:bar,content:'<thinking>'+fake+'</thinking><content>正文'+bar+'</content>',plan:'<ta_plan>'+fake+'</ta_plan><content>正文</content>'+bar,escaped:bar.replaceAll('<','&lt;').replaceAll('>','&gt;'),wide:bar.replaceAll('<','＜').replaceAll('>','＞'),multi:fake+bar,missing:'正文'}
report.syntheticOldParser=Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,parse(v,{tolerant:true}).elapsed]))
assert.equal(report.syntheticOldParser.plain,15)
const q=parse('<content>假如艾德就是古龙呢？</content><status_bar><time elapsed="0" /><reveal_delivered id="ed_showdown_good" /></status_bar>')
report.questionFalsePositive=q.revealDeliveryId;assert.equal(q.revealDeliveryId,'ed_showdown_good')
const st=src('st').split('\n')
report.order=Object.fromEntries([4299,4321,4401,4453,4635,5917].map(i=>[i,st[i-1].trim().slice(0,130)]))
fs.mkdirSync('report',{recursive:true});fs.writeFileSync('report/upstream.json',JSON.stringify(report,null,2));console.log(report)
const bridge=createRequire(import.meta.url)('../lab/bridge.cjs')(ctx.injectPrompts)
const base={chat:'c1',branch:'a',parent:'20_0_rev1',base:'病房内。'}
const packet={...base,optional:'那把椅子空着。',verdict:'open'}
let job=bridge.begin(base)
assert.equal(Object.keys(prompts).length,0)
bridge.sent(job,packet);assert(prompts[job][0].includes('椅子'))
bridge.sent(job,{...packet,verdict:'refused'});assert.equal(prompts[job][0],base.base)
let job2=bridge.begin(base);assert(!bridge.sent(job,packet));assert(!bridge.sent(job2,{...packet,branch:'b'}))
job=bridge.begin(base);bridge.sent(job,{...packet,verdict:'unknown'});assert.equal(prompts[job][0],base.base);bus.emit('stop')
assert(!prompts[job]);assert.equal(bridge.begin({...base,dry:true}),null);assert.equal(bridge.begin({...base,kind:'continue'}),null)
bridge.stop();report.bridge={beforeUser:'none',open:'base+optional',refused:'base',unknown:'base',staleBlocked:true,branchMismatchBlocked:true,stopped:true}
fs.writeFileSync('report/upstream.json',JSON.stringify(report,null,2));console.log(report.bridge)
