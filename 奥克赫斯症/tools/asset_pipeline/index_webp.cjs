'use strict'
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../../assets')
const out=path.join(root,'运行美术')
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const quality=read(path.join(out,'quality.json'))
const names=['妮丝','伊丝娜','奥罗拉','古兰']
const seen=new Set()
for(const [i,world] of ['西幻','现代'].entries()){
 const realm='r'+(i+1)
 function rows(list,kind,name){
   const code='c'+(1+names.indexOf(name))
   return list.map(item=>{
     const group=item.group==='特殊'?'reserved':kind
     const rel=[realm,group,code,(item.key||item.id)+'.webp'].join('/')
     const record=quality[rel]
     if(!record||seen.has(rel))throw Error(rel)
     seen.add(rel)
     const info={}
     for(const key of ['id','key','name','action','group','suggestedBubbleKeys'])if(item[key]!=null)info[key]=item[key]
     return {...info,webp:path.posix.relative(realm+'/'+kind,rel),sha256:record.sha256}
   })
 }
 for(const [kind,dir,field] of [['poses','立绘/常服情绪','poses'],['looks','立绘/特殊服装','outfits'],['faces','气泡头像','expressions']]){
   const original=read(path.join(root,dir,world,'四人索引.json'))
   const characters=original.characters.map(c=>({name:c.name,outfit:c.outfit,[field]:rows(c[field],kind,c.name)}))
   fs.writeFileSync(path.join(out,realm,kind,'四人索引.json'),JSON.stringify({world,characters},null,2))
 }
 if(!i){
   const obj=read(path.join(root,'立绘/常服情绪/西幻/妮丝_霜叶谷冬装/索引.json'))
   fs.writeFileSync(path.join(out,realm,'winter/索引.json'),JSON.stringify({name:names[0],outfit:obj.outfit,outfitDesc:obj.outfitDesc,outfitKey:obj.outfitKey,poses:rows(obj.poses,'winter',names[0])},null,2))
 }
}
if(seen.size!==Object.keys(quality).length)throw Error('素材索引有遗漏')
