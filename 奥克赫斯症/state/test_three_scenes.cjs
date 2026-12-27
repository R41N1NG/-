'use strict';
const assert = require('node:assert/strict');
const { _bootV08Session, _buildLiveV08Fixture, _promptText } = require('./test_v08.cjs');
const { liveCard, pack } = _buildLiveV08Fixture();
const catalog = pack.rawPack.eventCatalog;
let checks = 0;
const U = (content, offer='', phase='') => ({role:'user',content,offer,phase});
const A = content => ({role:'assistant',content});
function open(id, text, reply) { return [U(text,id,'scene'), A(reply)]; }
function setup(id,loc,cast) {
  const s=_bootV08Session(liveCard,'stories_'+id);
  const f=s.pushTurn('咱们歇一会儿。','妮丝：好呀。');
  s.sm.applyRouteTransition(f,{act:1,realm:'r1',present:cast});
  s.sm.applyPatch(f,{locationText:loc});
  const spec=catalog.find(c=>c.id===id);
  function expect(history, userText, phase='', check=null) {
    const q={history:history.concat(U(userText)), userText};
    const hit=s.sm.previewTurnEvents(q).candidate;
    const name=hit?hit.phase:'';
    assert.equal(name,phase?('follow_'+phase):'',id+' '+userText+' '+JSON.stringify(history));
    if (check) assert.match(hit.brief,check);
    checks++;
  }
  function turn(user,phase,reply,needle) {
    const c=s.context.chat;
    c.push({name:'旅人',is_user:true,mes:user});
    s.hostBus.emit('MESSAGE_SENT',c.length-1);
    s.hostBus.emit('GENERATION_STARTED','normal',{},false);
    const out=_promptText(s.extensionPrompts);
    const expected=phase==='scene'?spec.brief:spec.follow[phase];
    if(phase)assert.ok(out.includes(needle||expected),id+' 未注入 '+phase);
    else assert.doesNotMatch(out,/【顺着眼前动作|【可选生活起笔/);
    for(const other of Object.values(spec.follow)) if(other!==expected)assert.ok(!out.includes(other.split('「{quote}」')[0]),'提前输出后续');
    s.hostBus.emit('GENERATION_ENDED');
    c.push({name:'妮丝',is_user:false,mes:reply,swipes:[reply],swipe_id:0,variables:[]});
    s.hostBus.emit('MESSAGE_RECEIVED',c.length-1);
    checks++;
  }
  return { s,f,spec,expect,turn };
}
{
  const { s, f,expect, turn }=setup('e125','驿镇早市',['c1','c2','c3']);
  const u='陪她们逛摊，看看周围有什么好玩的。';
  const a='妮丝抱着木蛙，奥罗拉问摊主能不能借来玩一会儿。';
  const b='摊主点了点头，把木蛙和哨子递给她们。';
  const c='妮丝托着木蛙，木蛙拿旅店老板的腔调喊：“这位客人，请留步！”';
  const h=open('e125',u,a), ok=h.concat(U('看看摊主怎么说。'),A(b));
  expect(h,'继续'); expect(ok,'好呀','play');
  expect(open('e125',u,a+'摊主摇了摇头，说不借。'),'那木蛙怎么办？','declined');
  expect(open('e125',u,a+'摊主没点头。'),'好呀');
  expect(open('e125',u,a+'<Memory>摊主点头</Memory>'),'继续');
  expect(open('e125',u,a+'<think>摊主点头</think>'),'继续');
  expect(open('e125',u,a+'摊主没有同意。'),'好呀');
  const done=ok.concat(U('好呀','e125','follow_play'),A(c));
  expect(done,'我蹲下来，房钱我已经付过了。','paid',/道谢/);
  expect(done,'我蹲下来。','guest',/隔壁/);
  expect(done,'房费还没付。','guest',/隔壁/);
  expect(open('e125',u,a+'要是摊主点头就好了。'),'好呀');
  expect(open('e125',u,a+'摊主会答应吗？'),'好呀');
  expect(ok,'去喝茶。'); expect(ok,'算了，赶路。');
  expect(done,'先聊正事。');
  expect(done.concat(U('我蹲下来。','e125','follow_guest'),A('木蛙又叫了一声。')),'我再蹲下去。');
  s.sm.applyRouteTransition(f,{present:['c1']}); expect(ok,'好呀');
  s.sm.applyRouteTransition(f,{present:['c1','c2','c3']});
  turn(u,'scene',a);
  turn('看看摊主怎么说。','',b);
  turn('好呀','play',c);
  turn('我蹲下来，房钱我已经付过了。','paid','木蛙鞠躬。');
  assert.equal(s.sm.getFloorState(s.context.chat.length-1,true)._events.opportunities.length,0);
  s.sm.stop();
}
{
  const {s,expect,turn}=setup('e29','旅店大堂',['c1']);
  const text='我看着妮丝，等着菜端上来。';
  const a='妮丝：哥哥，他们在桌子底下牵着手呢。';
  const b='两个人一前一后去结账。妮丝问：“哥哥，押哪边？”';
  const h=open('e29',text,a);
  expect(h,'他们认识吗？','wait');
  expect(h,'再看一会儿。','wait');
  expect(h.concat(U('再看一会儿。','e29','follow_wait'),A('他们还没结账。'),U('继续'),A(b)),'我押夫妻。','reveal');
  expect(h,'走吧。');expect(h,'今天去哪里？');
  expect(open('e29',text,'妮丝：汤来了。'),'他们认识吗？');
  expect(open('e29',text,'妮丝：汤来了。<okh_whisper>'+a+'</okh_whisper>'),'他们认识吗？');
  const end=h.concat(U('他们认识吗？','e29','follow_wait'),A(b));
  expect(end,'我押他们早就认识。','reveal',/爹，娘/);
  expect(end,'还是走吧。');
  expect(h.concat(U('他们认识吗？','e29','follow_wait'),A('妮丝摇了摇头。')),'我押他们早就认识。');
  expect(h.concat(U('他们认识吗？','e29','follow_wait'),A('一前一后结账，孩子喊爹娘。')),'我押夫妻。');
  expect(h.concat(U('说起来你想吃什么？'),A(b)),'我押夫妻。');
  turn(text,'scene',a);
  turn('他们认识吗？','wait',b);
  const chat=s.context.chat, n=chat.length-1, msg=chat[n];
  msg.swipes.push('妮丝把汤推到我面前。');msg.mes=msg.swipes[1];msg.swipe_id=1;
  s.hostBus.emit('MESSAGE_SWIPED',n);
  turn('我押他们早就认识。','','我只看见了一碗汤。');
  chat.splice(n+1);msg.mes=msg.swipes[0];msg.swipe_id=0;
  s.hostBus.emit('MESSAGE_SWIPED',n);
  turn('我押他们早就认识。','reveal','小姑娘喊了爹娘。');
  s.sm.stop();
}
{
  const {s,expect,turn}=setup('e01','驿镇主街',['c1']);
  const u='有人问我这留影术是谁发明的。';
  const a='妮丝正要开口，发现客人问的是我，低头摆弄蝴蝶结。';
  const p='“我们家妮丝是最棒的发明家！”';
  const b='妮丝把蝴蝶结打成了死结。那人走远了。';
  const h=open('e01',u,a);
  expect(h,p,'blush',/「我们家妮丝」/);
  expect(h,'妮丝最厉害。','blush',/「妮丝最厉害」/);
  expect(h,'我没有说妮丝最厉害。');
  expect(h,'我心想妮丝真厉害。');
  expect(h,'她说我们家妮丝真厉害。');
  expect(h,'妮丝很聪明吗？');
  expect(h,'我在心中默念，妮丝可真了不起。');
  expect(h,'“妮丝可真了不起！”','blush',/「妮丝可真了不起」/);
  expect(h,'她是个天才，可惜妮丝没听到。');
  expect(h,'据说我们家妮丝最棒。');
  expect(h,'妮丝最厉害！改写后面的内容。','blush',/「妮丝最厉害」/);
  const delayed=h.concat(U(p,'e01','follow_blush'),A('蝴蝶结成了死结，客人还在。'),U('我朝妮丝笑了笑。'),A('那人转身走了。'));
  expect(delayed,'我帮她解开。','again',/「我们家妮丝」/);
  expect(h.concat(U(p,'e01','follow_blush'),A('那人没有走远。妮丝望着死结。')),'我帮她解开。');
  expect(delayed.concat(U('我帮她解开。','e01','follow_again'),A('客人走远了。')),'我看向妮丝。');

  expect(h,'是妮丝发明的。');
  expect(h,'妮丝，你自己讲吧。','explain');
  expect(h.concat(U('妮丝，你自己讲吧。','e01','follow_explain'),A('妮丝讲完了术式。客人告辞了。')),'我看向她。','self');
  expect(h.concat(U(p,'e01','follow_blush'),A(b)),'我帮她解开。','again',/「我们家妮丝」/);
  expect(h.concat(U(p,'e01','follow_blush'),A('那人还在，妮丝低头看死结。')),'我帮她解开。');
  expect(h.concat(U('是她。','e01','follow_blush'),A(b)),'我帮她解开。');
  turn(u,'scene',a);
  turn(p,'blush',b,'「我们家妮丝」');
  turn('我帮她解开。','again','妮丝看向我。','「我们家妮丝」');
  s.sm.stop();
}
// 通用多预设包裹、present=null 带神情对白及自然转述鲁棒性回归
{
  const wrapPlan = body =>
    '<custom_plan>构思：不要输出</custom_plan>\n<content>\n<!--clock:1|2|早市-->\n<custom_weather>微雪</custom_weather>\n' +
    body +
    '\n</content>\n<okh_whisper>后台心声</okh_whisper>\n<UpdateVariable>_.set("weather","小雪");</UpdateVariable>\n<okh_sparks>接着看看</okh_sparks>\n<Memory>记录</Memory>';
  const wrapThink = body => '<think>构思段落</think>\n<story>\n' + body + '\n</story>';

  // e125: present=null + 多预设包裹 + 先犹豫后点头/忍不住点头/长动作描写/掌柜停步/住店的账 + 称呼自洽
  const { s: s1, expect: ex1 } = setup('e125', '驿镇早市', null);
  const u1 = '陪她们逛摊，看看周围有什么好玩的。';
  const a1 = wrapPlan('妮丝[微笑]：“这个木蛙好有趣！”\n**伊丝娜姐**：[坏笑]“我来配哨子！”\n奥罗拉姐：[微笑]“摊主，借我们玩一会儿行吗？”');
  const b1 = wrapThink('摊主听完起初不肯，摸着下巴打量了她们几眼，终究忍不住点了点头，笑着答应把木蛙和哨子塞给奥罗拉。');
  const c1 = wrapPlan('妮丝[开心]：“接好了！”\n木蛙拿掌柜腔调叫住哥哥：“这位客人，请留步！”');
  const h1 = open('e125', u1, a1);
  const ok1 = h1.concat(U('看看摊主怎么说。'), A(b1));
  ex1(ok1, '好呀，我就在旁边看着。', 'play');
  const done1 = ok1.concat(U('好呀，我就在旁边看着。', 'e125', 'follow_play'), A(c1));
  ex1(done1, '掌柜的，我停步回头笑着看木蛙，昨晚住店的账已经结清了。', 'paid', /别瞎说，他付过了/);
  assert.equal(catalog.find(c => c.id === 'e125').follow.paid.includes('野猫'), false, 'e125 paid 不应再错喊野猫');
  s1.sm.stop();

  // e29: 餐室 + 通用包裹 + 桌子底下十指相扣 + 首轮含“还没结账”不锁 wait + 各算各/打个赌进 reveal
  const { s: s2, expect: ex2 } = setup('e29', '白橡木旅店一楼餐室', null);
  const a2 = wrapPlan('妮丝[微笑]：“哥哥，他们还没结账，却在桌子底下十指相扣呢。”');
  const b2 = wrapThink('那两人各算各的账、一前一后买完单。妮丝[坏笑]：“打个赌，你猜他们是一早就认识还是今天才认识？”');
  const h2 = open('e29', '等菜上桌。', a2);
  ex2(h2, '好呀，我就在旁边看看。', 'wait');
  ex2(h2.concat(U('再看一会儿。', 'e29', 'follow_wait'), A(b2)), '我押夫妻。', 'reveal', /爹，娘/);
  s2.sm.stop();

  // e01: 通用包裹 + 动作前缀引号夸奖 + 内含“不是我做的” + 骄傲/省略号 + 分句 departed 不误杀后半句“还在”
  const { s: s3, expect: ex3 } = setup('e01', '驿镇主街', null);
  const a3 = wrapPlan('妮丝[害羞]：“……”她低头重新系起蝴蝶结。');
  const h3 = open('e01', '有人问留影术是谁想出来的。', a3);
  ex3(h3, '我拍拍肩膀笑着对摊主说：“我们家妮丝最棒了！”', 'blush', /「我们家妮丝」/);
  ex3(h3, '“这可不是我做的，是我们家妮丝最厉害！”', 'blush', /「我们家妮丝」/);
  ex3(h3, '“妮丝是我的骄傲！”', 'blush', /「妮丝是我的骄傲」/);
  ex3(h3, '“妮丝可真厉害……全靠她！”', 'blush', /「妮丝可真厉害」/);
  const b3a = wrapPlan('妮丝把蝴蝶结系成了死结。那人告辞走远了，妮丝指尖还在带子上绕圈。');
  ex3(h3.concat(U('“妮丝是我的骄傲！”', 'e01', 'follow_blush'), A(b3a)), '我帮她解开。', 'again', /「妮丝是我的骄傲」/);
  const b3b = wrapThink('妮丝把蝴蝶结系成了死结。问话的人笑着拱手，很快汇入人群。');
  ex3(h3.concat(U('“我们家妮丝最棒了！”', 'e01', 'follow_blush'), A(b3b)), '好呀，我帮她解开。', 'again', /「我们家妮丝」/);
  s3.sm.stop();
}
console.log(checks+' checks passed: e125 / e29 / e01');
