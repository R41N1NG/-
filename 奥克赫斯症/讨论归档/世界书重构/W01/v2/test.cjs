'use strict';
const {select,visible}=require('./select.cjs');
const t=require('node:test');
const a=require('node:assert/strict');
const s={chat:'A',version:'A1',valid:true,world:'fantasy',view:'brother'};
const m={...s,world:'modern',version:'A2',entryConfirmed:true,firstArrival:true,attending:true};
const request=x=>select(x).join('\n');
const opening=request(s);
t('只选当下正文，无控制字段、预防性剧透或另一身份',()=>{
  a.match(opening,/二阶冒险者/);
  a.doesNotMatch(opening,/导师|病房|现代|管床|住院|守夜|双界|衰退|退稿|首次|切幕|禁止|不得|严禁|不可|01\.|depth|version|fantasy|modern/);
});
t('玩家提到未来词和待切标志都不改变收尾快照',()=>{
  a.equal(request({...s,userText:'管床医师、守夜、论文',pendingWorld:'modern',firstArrival:true,attending:true}),opening);
});
t('无有效入场依据不装载，失效楼层不沿用旧结果',()=>{
  a.throws(()=>select({...m,entryConfirmed:false}));
  a.throws(()=>select({...s,valid:false}));
  a.throws(()=>select({...s,world:undefined}));
});
t('现代入场只取当地身份及首次提示，换人后撤任职段',()=>{
  a.match(request(m),/管床医师/);a.match(request(m),/旁白/);
  a.doesNotMatch(request(m),/二阶|收养|法师|术式|晶片/);
  a.doesNotMatch(request({...m,firstArrival:false,attending:false}),/管床医师|旁白/);
});
t('切回有效旧版、重复生成、换聊天均无上一轮残留',()=>{
  request(m);a.equal(request(s),opening);a.equal(request({...s,chat:'B'}),opening);
  a.equal(new Set(select(m)).size,select(m).length);
});
t('旁场主动追看、自然插入、返回与立绘切换各自处理',()=>{
  a.match(request({...s,focus:'follow'}),/镜头留在/);
  a.match(request({...s,focus:'aside'}),/短暂切去/);
  a.match(request({...s,focus:'back'}),/亲眼所见/);
  a.equal(request({...s,portrait:'妮丝'}),opening);
});
t('同楼公私片段在扫描前分开，未标注、旧版和跨聊天片段不通过',()=>{
  const x={chat:'A',version:'A1',allowed:['brother'],text:'门开了。'};
  const msgs=[x,{...x,text:'私聊论文',allowed:['aside']},{...x,version:'A0',text:'已撤回'},
   {...x,chat:'B',text:'另一聊天'},{...x,allowed:null,text:'未知'}];
  a.deepEqual(visible(s,msgs),['门开了。']);
  a.deepEqual(visible({...s,view:'aside'},msgs),['私聊论文']);
  a.doesNotMatch(visible(s,msgs).join(''),/论文/);
});
t('重要且无法代决才可停一次，同一选择再跳直达',()=>{
  const q={...s,choice:'C',important:true,requiresPlayer:true,skipRequested:true,targetTime:'清晨',focus:'aside'};
  a.match(request(q),/停在他作答之前/);
  a.match(request({...q,pausedFor:'C'}),/尚未给出的答复/);
  a.match(request({...q,pausedFor:'D'}),/停在他作答之前/);
  a.match(request({...q,requiresPlayer:false}),/先写眼前的变化/);
  a.doesNotMatch(request(q),/短暂切去/);
  a.throws(()=>select({...q,targetTime:null}));
});
const {prepare}=require('./select.cjs');
t('西幻取静态基础书，现代才走反向注入，回档清空动态包',()=>{
  const start=prepare(s),enter=prepare(m),back=prepare(s);
  a.equal(start.base.length,1);a.deepEqual(start.managed,[]);
  a.equal(enter.base.length,0);a.equal(enter.managed.length,3);
  a.deepEqual(enter.common,start.common);a.deepEqual(back,start);
  a.equal(prepare({...m,firstArrival:false,attending:false}).managed.length,1);
});
t('仅凭静态目录可拼出开场，所有静态源文件及当轮通用文案避开后文标记',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vol-'));
  try{
    for(const d of ['static','turn']){
      const folder=path.join(__dirname,d);
      for(const f of fs.readdirSync(folder,{recursive:true}).filter(n=>n.endsWith('.txt'))){
        a.doesNotMatch(fs.readFileSync(path.join(folder,f),'utf8'),/管床|病房|住院|医院|导师|课题组|现代|主任|双界|怀表|守夜|昏迷|魔力衰退|病程|结局|退了稿|退稿|尚未解锁|禁止|严禁|不得/);
      }
    }
    for (const item of ['static','routing.json','select.cjs']) fs.cpSync(path.join(__dirname,item),path.join(root,item),{recursive:true});
    a.deepEqual(require(path.join(root,'select.cjs')).prepare(s),prepare(s));
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
