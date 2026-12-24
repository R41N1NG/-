const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox']});
 const errors=[];
 try{
 for(let [width,height,split] of [[320,568,false],[390,844,false],[430,932,true],[1366,768,true],[1440,900,false],[844,390,false]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(3200);
 p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url().slice(0,70)));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('unexpected request')});
 await p.goto('file://'+(split?path.join(__dirname,'src/index.html'):path.resolve(process.argv[2]||path.join(__dirname,'霜叶谷的初雪_零楼试演.html'))));
 await p.addStyleTag({content:'*{animation:none !important;transition:none!important}'});
 const click=sel=>p.click(sel),val=sel=>p.inputValue(sel),get=sel=>p.textContent(sel);
 const check=async id=>{let box=await p.evaluate(id=>{let el=document.getElementById(id),rect=el.getBoundingClientRect();return [!el.hidden,el.scrollWidth-el.clientWidth,rect.left,rect.top,rect.bottom-innerHeight]},id);
 assert.ok(box[0]&&box[1]<2&&box[2]>=-1&&box[3]>=-1&&box[4]<=1,JSON.stringify({id,width,box}))};
 await p.evaluate(()=>document.fonts.ready);await check('home');await click('#home [data-action=go]');await check('story');
 assert.equal(await p.locator('#lines .line').count(),4);assert((await get('#lines')).endsWith('哥哥，你倒是也靠过来一点呀！”'));
 await click('#return');await click('#home [data-go=guide]');await check('guide');await click('#guide [data-go=profile]');await check('profile');
 await p.fill('#name','洛恩');await p.fill('#about','弓手。\n<测试 & 文字>');if(width===390){await p.setViewportSize({width,height:440});await p.waitForTimeout(130);await check('profile');await p.setViewportSize({width,height});await p.waitForTimeout(140)}
 await click('#form [value=start]');await click('#identity');assert.equal(await get('dialog h3'),'洛恩');assert.equal(await get('dialog p'),'弓手。\n<测试 & 文字>');await click('#dismiss');
 await p.fill('#words','我往她身边靠了靠。');await click('#response [type=submit]');await click('#return');await click('#home [data-go=profile]');await p.fill('#name','新称呼');await click('#form [value=save]');await p.reload();await p.addStyleTag({content:'*{animation:none!important}'});
 await click('#home [data-go=records]');await check('records');await click('.slot button:first-child');assert.equal(await val('#words'),'我往她身边靠了靠。');assert.equal(await get('#identity'),'洛恩');await click('#return');
 await click('#home [data-go=profile]');assert.equal(await val('#name'),'新称呼');await click('#profile .close');
 await p.evaluate(()=>{for(const type of ['begin','restore'])document.getElementById('zero').addEventListener('frostleaf:'+type,e=>{window[type+'Data']=e.detail;e.preventDefault()})});await click('#home [data-action=go]');await check('home');assert.equal(await p.evaluate(()=>window.beginData.profile.name),'新称呼');
 await click('#home [data-go=records]');await check('home');assert.deepEqual(await p.evaluate(()=>window.restoreData),{});await p.close();console.log('PASS',width,height,split?'source':'single')
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
