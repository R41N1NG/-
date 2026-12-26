'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),assert=require('node:assert/strict')
const {decodePngCard}=require('../tools/asset_pipeline/png_card_codec.cjs')
const records=require('../assets/运行美术/quality.json')
const manifest=require('../card/dist/manifest_v04_ui.json')
const digest=b=>crypto.createHash('sha256').update(b).digest('hex')
const read=name=>fs.readFileSync(path.join(__dirname,'../card/dist',name))
const context={OKH:{},TextDecoder,Uint8Array}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'src/okh_ui_assets.js'),'utf8'),context)
function load(name,sha){
 const png=read(name)
 assert.equal(digest(png),sha)
 const bundle=decodePngCard(png).data.extensions.okh_ui.assets
 return context.OKH.assets.createAssetIndex(bundle,null)
}
function verify(index){
 let checked=0,looks=0,reserved=0
 for(const side of ['r1','r2']){
  index.setActiveRealm(side)
  let count=0
  for(const who of ['c1','c2','c3','c4']){
   for(const row of index.listLooks(who)){
    assert.equal(index.resolveOutfitKey(who,{outdoor:false},row.name),row.key,row.name)
    if(row.key==='winter')continue
    assert.equal(index.resolveOutfitKey(who,{},row.key),row.key)
    assert.ok(row.key.startsWith(side==='r1'?'W':'M'))
    assert.equal(index.pose(who,'daily',row.key)===index.pose(who,'shy',row.key),true)
    count++
   }
  }
  assert.equal(count,side==='r1'?38:65)
  looks+=count
  for(const [file,rec] of Object.entries(records)){
   const [realm,kind,who,base]=file.split('/')
   if(realm!==side)continue
   const k=base.slice(0,-5)
   let uri
   if(kind==='faces'||kind==='reserved')uri=index.avatar(who,k)
   else if(kind==='looks')uri=index.pose(who,'daily',k)
   else uri=index.pose(who,k,kind==='winter'?'winter':'')
   if(kind==='reserved'){
    assert.notEqual(digest(Buffer.from((uri||'').split(',')[1]||'','base64')),rec.sha256)
    reserved++
    continue
   }
   assert.ok(uri.startsWith('data:image/webp;base64,'),file)
   const buf=Buffer.from(uri.split(',')[1],'base64')
   assert.equal(buf.toString('ascii',8,12),'WEBP')
   assert.equal(digest(buf),rec.sha256,file)
   checked++
  }
 }
 index.setActiveRealm('r1')
 assert.ok(!index.hasOutfit('c1','M01'))
 assert.deepEqual([checked,looks,reserved],[347,103,24])
 console.log(index.packStatus().mode,{checked,looks,reserved})
}
;(async()=>{
 verify(load(manifest.file,manifest.pngSha256))
 const lite=load(manifest.liteFile,manifest.litePngSha256)
 assert.equal(lite.listLooks('c1').length,0)
 const pack=read(manifest.okhpFile)
 assert.equal(digest(pack),manifest.okhpSha256)
 assert.equal((await lite.importExternalPack(pack)).ok,true)
 verify(lite)
 await lite.clearCachedPack()
 assert.equal(lite.listLooks('c1').length,0)
 assert.equal(lite.packStatus().hasR2,false)
})().catch(err=>{console.error(err);process.exitCode=1})
