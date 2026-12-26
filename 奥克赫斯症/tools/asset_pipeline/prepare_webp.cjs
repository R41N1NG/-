// 在作者素材副本上运行。发布版直接读取导出的 WebP，无须安装 sharp。
'use strict'
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp'),crypto=require('node:crypto')
const base=path.resolve(__dirname,'../..'),out=path.join(base,'assets/运行美术'), jobs=[],report={}
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const digest=buf=>crypto.createHash('sha256').update(buf).digest('hex')
for (const [wi,w] of ['西幻','现代'].entries()) {
 const wd='r'+(wi+1)
 for (const [kind,dir,field] of [['poses','立绘/常服情绪','poses'],['looks','立绘/特殊服装','outfits'],['faces','气泡头像','expressions']]){
  const folder=path.join(base,'assets',dir,w)
  const names=['妮丝','伊丝娜','奥罗拉','古兰']
  function enqueue(person,rows,type){
   const i=names.indexOf(person)
   if(i<0)throw Error(person)
   for(const p of rows){
    const group=p.group==='特殊'?'reserved':type
    const key=p.key||p.id
    const file=wd+'/'+group+'/c'+(i+1)+'/'+key+'.webp'
    jobs.push({file,src:path.join(folder,p.png),sha:p.sha256,person,key,type:group,world:wd})
   }
  }
  for(const c of read(path.join(folder,'四人索引.json')).characters)enqueue(c.name,c[field],kind)
  if(!wi&&kind==='poses')enqueue(names[0],read(path.join(folder,'妮丝_霜叶谷冬装/索引.json')).poses,'winter')
 }
}
function quality(buf,enc){
 let e=0,n=0
 if(buf.length!==enc.length)throw Error('像素尺寸不一致')
 for(let i=0;i<buf.length;i+=4){
  if(buf[i+3]!==enc[i+3])throw Error('透明度变化')
  const w=buf[i+3]/255
  const d=.299*(buf[i]-enc[i])+.587*(buf[i+1]-enc[i+1])+.114*(buf[i+2]-enc[i+2])
  e+=w*d*d;n+=w
 }
 return e?+(10*Math.log10(65025*n/e)).toFixed(3):99
}
async function encode(job){
 const raw=fs.readFileSync(job.src)
 if(job.sha&&job.sha!==digest(raw))throw Error(job.src+' 母版校验失败')
 const im=sharp(raw).ensureAlpha(),{data,info}=await im.clone().raw().toBuffer({resolveWithObject:true})
 let encoded,score,q
 for(q of [92,96,100]){
  encoded=await im.clone().webp({quality:q,alphaQuality:100,smartSubsample:true,effort:5,lossless:q===100}).toBuffer()
  score=quality(data,await sharp(encoded).ensureAlpha().raw().toBuffer())
  if(score>=40)break
 }
 const dest=path.join(out,job.file)
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,encoded)
 report[job.file]={width:info.width,height:info.height,quality:q,alphaExact:true,lumaPSNR:score,bytes:encoded.length,sha256:digest(encoded),sourceSHA256:digest(raw)}
}
;(async()=>{
 const queue=jobs.slice()
 await Promise.all([1,2,3,4].map(async()=>{while(queue.length)await encode(queue.shift())}))
 const leaf=path.join(base,'讨论归档/对白演出/第一幕四景/preview/wp/leaf.svg')
 await sharp(leaf,{density:720}).resize(260,130).webp({lossless:true}).toFile(path.join(out,'leaf.webp'))
 const rows=jobs.map(x=>[x.file,report[x.file]])
 fs.writeFileSync(path.join(out,'quality.json'),JSON.stringify(Object.fromEntries(rows),null,2))
 require('./index_webp.cjs')
 console.log(rows.length, 'images',Math.min(...rows.map(x=>x[1].lumaPSNR)),rows.reduce((a,b)=>a+b[1].bytes,0))
})().catch(e=>{console.error(e);process.exitCode=1})
