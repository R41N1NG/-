const {remember,recall,bookmark}=require('../lab/recall.cjs')
const assert=require('node:assert/strict'),fs=require('node:fs')
const origin=i=>'c1:a:'+i+':0:r1'
const history=[],ancestry=new Set()
const scene={history,ancestry,world:'M',who:'你',topic:'陪同'}
function log(i,fact){
 let source=origin(i);ancestry.add(source)
 history.push(remember({world:'M',audience:['你','妮丝'],id:'p'+i,topic:'日常',text:'随笔'+i,...fact},source))
}
log(1,{topic:'陪同',text:'你答应过周末来。'})
for(let i=2;i<=500;i++)log(i,{})
log(501,{topic:'陪同',text:'妮丝私下告诉了奥罗拉。',audience:['奥罗拉']})
log(502,{topic:'陪同',text:'另一个世界的约定。',world:'F'})
assert.deepEqual(recall(scene),['你答应过周末来。'])
log(503,{topic:'陪同',text:'已另约时间。',closed:true,id:'p1'})
assert.deepEqual(recall(scene),[])
let active=new Set(ancestry);active.delete(origin(503));active.add('c1:a:503:1:r1')
let swapped={...scene,ancestry:active}
assert.deepEqual(recall(swapped),['你答应过周末来。'])
let entry={origin:origin(503),title:'改期',summary:'只想留给自己看的话',people:['妮丝'],imageId:'img-1'}
assert(bookmark(entry,active).detached);assert(!bookmark(entry,ancestry).detached)
const times=[]
for(let i=0;i<500;i++){let t=performance.now();recall(swapped);times.push(performance.now()-t)}
const out={facts:history.length,archiveBytes:Buffer.byteLength(JSON.stringify(history)),retrievalP95ms:times.sort((a,b)=>a-b)[474],oldPromise:true,otherWorldFiltered:true,privateFiltered:true,reversal:true,detachedBookmark:true}
fs.writeFileSync('report/recall.json',JSON.stringify(out,null,2));console.log(out)
