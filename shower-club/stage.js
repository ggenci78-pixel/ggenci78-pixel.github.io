(()=>{
'use strict';
const $=id=>document.getElementById(id),screen=$('screen'),ctx=screen.getContext('2d',{alpha:false}),photos=[new Image(),new Image(),new Image()],media=new LiveInput(),sounds=new EchoSounds(),game=LiveGift.live(),st=steamState;
const levelButtons=Array.from(document.querySelectorAll('[data-n]'));
const sampleParams=new URLSearchParams(location.search);
const studioHome=!location.search&&(location.protocol==='file:'||document.body.hasAttribute('data-studio'));
const repeatSample=sampleParams.get('auto')==='1'||studioHome;
const glowEntry=repeatSample||sampleParams.get('glow')==='1';
let restartDelay=0,lastArrival=null;
// Hands-free camera rehearsal is opt-in and never enters the order ledger.
let repeatCamera=false;
const inRehearsal=()=>repeatCamera&&media.mode==='camera'&&(entry==='playing'||entry==='between');
let glowPaused=false,dropPreview=null;
// A source preview belongs to the local player, never to the gift ledger.
// Opening a new input arms one preview. Closing or sending cancels it.
let entry='',untrackedTime=0,arrivalTime=0,posterSince=-Infinity;
let img=photos[0],ready=false,paused=true,poster=true,selected=10,wait=0,pending=null,setting=false,pen=null,prev=0,displayAt=0,pose=photoPose(),refresh=true;
let sample=null,reading=null,manual=false,rec=null,download='',audioOn=false,burstAt=0,stopInk=0,preview=false;
let origin='demo',wasFilm=false,lastError='',lastMetrics='',seq=0,likes=128;
const activity=[],orders=[];
let keepsake=null;
function rememberFrame(){
 // A single volatile copy, without the room UI. Dropped on the next gift,
 // input change, reset or page backgrounding. No automatic file creation.
 keepsake=document.createElement('canvas');
 keepsake.width=screen.width;keepsake.height=screen.height;
 keepsake.getContext('2d').drawImage(screen,0,0)
}
function saveKeepsake(){
 if(!keepsake)return;
 keepsake.toBlob(blob=>{if(blob)localDownload(blob,'Shower-Club-Mist-'+Date.now()+'.png')},'image/png')
}
const clock=()=>performance.now()*.001;
const writeText=(el,text)=>{if(el.textContent!==text)el.textContent=text};
const set=(id,text)=>writeText($(id),text);
const title=(id,text)=>{if($(id).title!==text){$(id).title=text;$(id).setAttribute('aria-label',text)}};
const blink=(msg,seconds=1.55)=>{set('callout',msg);$('callout').hidden=false;burstAt=clock()+seconds};
const error=msg=>{lastError=msg||'';set('error',lastError);$('error').hidden=!msg};
// The mock room emits the same immutable account and event IDs as a gift feed.
// A receipt, the shoulder bubble and the mirror all take their text from the ticket.
const guests=[
 {id:'viewer-01',name:'Luna',at:0,tint:'linear-gradient(135deg,#96f5ff,#a1afff)'},
 {id:'viewer-02',name:'星月',at:2.16,tint:'linear-gradient(135deg,#ffe8af,#ffaedc)'},
 {id:'viewer-03',name:'Noah',at:4.32,tint:'linear-gradient(135deg,#bbb1ff,#fbbcff)'}
].map(Object.freeze);
const crowd=[...guests,...['Kai','晴天','Ivy','Leo','泡芙','Yuki','小满'].map((name,i)=>
 Object.freeze({name,id:'viewer-'+String(i+4).padStart(2,'0'),at:0}))];
const sender=()=>guests[0].name;
let relay=null;
// A private claim is created from the accepted receipt, never from the clock,
// a preview frame or the total sent by the room. The poster is lazy-rendered.
let shownCard=null,cardResume=false;
const blindControl=sampleParams.get('study')==='plain';
function currentCard(board=comparing){
 if(blindControl)return null;
 const key=game.q?.focusKey||game.senderKey;
 const row=(board?trioOrders:orders).find(o=>o.key===key&&o.card);
 return row?.card
}
function bindClaim(board,card){
 const button=$(board?'trioCard':'ownCard');
 if(!card){button.hidden=true;button.removeAttribute('data-ticket');return}
 const key=String(card.serial);
 if(button.dataset.ticket!==key){
   button.dataset.ticket=key;
   set(board?'trioOwner':'ownName',shortName(card.name)+' · ×10');
   button.setAttribute('aria-label','查看'+card.name+'的留名卡');
   button.querySelector('i').textContent=labelParts(card.name).slice(0,4).join('');
   button.getAnimations().forEach(a=>a.cancel());
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
     button.animate([{opacity:.2,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'ease-out'})
 }
 button.hidden=false
}
function updateClaim(){
 const pending=game.q?.focusKey||game.senderKey;
 if(comparing)return;
 const now=!entry&&!manual&&!poster&&!preview&&pending&&roundCards.has(pending);
 bindClaim(false,now?currentCard(false):null)
}
function showCard(card){
 if(!card||blindControl||$('cardDialog').open)return;
 shownCard=card;
 cardResume=!paused&&(comparing||game.active);
 if(cardResume){freeze(true);if(comparing)compareControls()}
 const canvas=$('cardCanvas');
 paintKeepsake(canvas,card,$('icon'));
 canvas.setAttribute('aria-label',card.name+'的雾镜留名卡');
 set('cardTitle',card.name+' 的留名卡');
 set('cardNote',card.collective?'个人卡只写你的名字，公共雾镜会留下本轮所有达标者的昵称。':'这张卡只留你的昵称和送礼时间，不含直播画面。');
 $('cardDialog').showModal()
}
const roundCards=new Set();
$('trioCard').onclick=()=>showCard(currentCard(true));
$('ownCard').onclick=()=>showCard(currentCard(false));
$('cardDialog').addEventListener('close',()=>{
 if(cardResume&&!document.hidden){freeze(false);if(comparing)compareControls()}
 shownCard=null;cardResume=false
});
$('saveCard').onclick=()=>{
 if(!shownCard)return;
 const filename='Shower-Club-'+String(shownCard.serial)+'.png';
 $('cardCanvas').toBlob(b=>{if(b)localDownload(b,filename)},'image/png')
};

const isRelay=()=>!!relay&&!relay.done;
const guestCells=guests.map(user=>{
 const face=document.createElement('i');
 face.style.setProperty('--tint',user.tint);face.textContent=user.name[0];
 $('relay').querySelector('.faces').append(face);
 const cell=document.createElement('li'),badge=face.cloneNode(true);
 badge.className='guestPic';badge.setAttribute('aria-hidden','true');
 cell.append(badge,user.name);$('roster').append(cell);
 return cell
});
// One live clock, many client views. A switch never places an order.
const crowdCells=crowd.map(account=>{
 const button=document.createElement('button');
 const key='id:'+account.id;
 button.textContent=account.name;button.dataset.name=account.name;
 button.setAttribute('aria-label',account.name+' 已送出 ×5，切换视角');
 button.onclick=()=>{
   if(!isRelay()||game.viewer.key===key||!game.viewAs(key))return;
   relay.view=key;keepsake=null;refresh=true;sync()
 };
 $('crowdRoster').append(button);return button
});
function refreshRelay(){
 const live=isRelay(),finished=!!relay?.done,many=live&&relay.ten;
 const label=live?'结束演示':'错峰连送';
 const state=live?'running':finished?'done':'idle';
 if($('relay').dataset.state!==state)$('relay').dataset.state=state;
 $('relay').disabled=!ready||working()||loading();
 title('relay',label);set('relayText',label);
 set('relayTime',live?relay.next+' / '+relay.accounts.length:'3 人 · 7 s');
 $('multi').hidden=live;$('relay').hidden=!live;
 $('multi').disabled=$('stagger').disabled=$('relay').disabled;
 $('dew').hidden=live;$('dew').disabled=$('relay').disabled;
 $('ten').hidden=live;$('ten').disabled=$('relay').disabled;
 $('roster').hidden=!live||many;$('tiers').hidden=live;
 $('crowdRoster').hidden=!many;
 document.body.classList.toggle('crowded',many);
 set('line',live?relay.next+' 人 · 各送 ×'+relay.amount:'×'+selected+' · '+tags[selected]);
 if(!live)return;
 if(many){
   set('source',game.q.shared.length+' 人同送');
   set('tierHint','点击昵称，切换送礼人视角');
   crowdCells.forEach((cell,i)=>{
     const person=game.q.shared[i];
     cell.hidden=!person;
     if(!person)return;
     cell.setAttribute('aria-label',person.name+' 已送出 ×'+person.count+'，切换视角');
     const selected=person.key===game.viewer.key;
     if(cell.getAttribute('aria-pressed')!==String(selected))cell.setAttribute('aria-pressed',String(selected))
   });
   return
 }
 set('source',(relay.burst?'同送 ':'连送 ')+relay.next+' / '+guests.length);
 set('tierHint',relay.next<3?'新泡泡会随送礼加入':'昵称泡泡一起弹起，汇成音波');
 guestCells.forEach((cell,i)=>{
   const phase=i<relay.next?'active':'upcoming';
   if(cell.dataset.phase===phase)return;
   cell.dataset.phase=phase;
   cell.setAttribute('aria-label',guests[i].name+(phase==='active'?' 已送出':' 即将送出'))
 })
}
function advanceRelay(dt){
 if(!isRelay())return;
 relay.elapsed+=Math.min(.115,dt);
 const list=relay.accounts;
 while(relay.next<list.length&&(relay.burst||list[relay.next].at<=relay.elapsed)){
   const i=relay.next++,account=list[i];
   startTicket({n:relay.amount,name:account.name,opt:{group:true,direct:real(),sharedSlots:3,lastArrival:relay.burst?0:list.at(-1).at,
     eventId:++seq,senderId:account.id,practice:!real(),rare:relay.ten?i===0:i===1}})
 }
}
function beginRelay(burst=false,ten=false,view='id:'+crowd.at(-1).id,amount=5){
 if(!ready||working()||loading())return;
 reset();greeting();freeze(false);
 relay={elapsed:0,next:0,notified:0,burst,ten,view,amount,accounts:ten?crowd:guests,done:false};
 advanceRelay(0);
 if(ten)game.viewAs(view);
 sync()
}
$('multi').onclick=()=>$('scenarios').showModal();
$('stagger').onclick=()=>beginRelay();
$('scenarios').addEventListener('click',e=>{
 if(e.target.closest('.scene')){
   $('scenarios').close();
   if(isRelay())$('send').focus({preventScroll:true})
 }
});
$('ten').onclick=()=>beginRelay(true,true);
$('dew').onclick=()=>beginRelay(true,true,'id:'+crowd.at(-1).id,10);
$('relay').onclick=()=>{
 if(!isRelay()){beginRelay();return}
 if(real()){simpleReset();greeting()}else still();
 sync()
};
const pressed=(id,value)=>{if($(id).getAttribute('aria-pressed')!==String(value))$(id).setAttribute('aria-pressed',String(value))};
const real=()=>media.mode!=='demo';
// A local preview uses the very same collisions and light as a gift.
const canPreview=()=>!entry&&real()&&!working()&&!loading()&&!poster&&!manual&&!pending&&!game.active&&!game.done&&!isRelay();
const glowPoster=()=>glowEntry&&poster&&!real()&&!working()&&!comparing;
const working=()=>media.busy;
const loading=()=>real()&&media.trackerMode==='loading';
const shortName=s=>labelParts(s||'').length>9?labelParts(s).slice(0,8).join('')+'…':s;
const tags={1:'落肩水花',3:'声波回响',5:'环绕回声',10:'雾镜留名'};
const hints={1:'昵称泡泡落上肩头，溅起水花',3:'泡泡弹起，回声沿两肩传开',5:'水波随歌声起伏，送满 10 颗可留名',10:'雾镜写下昵称，同时获得个人留名卡'};
const tierMessage=()=>hints[selected];
const label=v=>({dedicate:'雾镜留名',send:'送出',join:'加入',land:'抵达肩头',tilt:'歪头',shoulder:'抬肩',flow:'自动弹起',timed:'自然收尾',motion:'动作',pause:'停顿',dip:'收声',sustain:'长音',tap:'点击',demo:'演示','demo-release':'预设声音',fall:'落肩',prism:'彩虹',combo:'连送',done:'退场',voice:'声音',manual:'手写'})[v]||v;
function comment(who,words){
 const p=document.createElement('p'),b=document.createElement('b');b.textContent=shortName(who);
 p.append(b,words);$('comments').appendChild(p);
 while($('comments').childElementCount>2)$('comments').firstChild.remove()
}
function greeting(){
 $('comments').replaceChildren();
 comment('Ivy','这首歌好适合夜晚');comment('Niko','想看雾镜签名 ♡')
}
function pickTier(n){
 selected=n;levelButtons.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.n===n)));
 set('line','×'+n+' · '+tags[n]);set('tierHint',tierMessage());
 if(ready)sync()
}
for(const button of levelButtons)button.onclick=()=>pickTier(+button.dataset.n);
// These are UI acknowledgements only. Never drive an effect from a hint.
// Rehearsal poses and the automatic spring cannot light the live guide.
function guideState(){
 const camera=media.mode==='camera', realMic=media.mic&&!paused;
 const inputReady=camera&&!paused&&media.quality>=.22&&!working();
 const response=game.q?.response;
 const canReact=inputReady&&game.active&&!game.demo&&!game.practice&&!poster;
 for(const [kind,id] of [['shoulder','guideLift'],['tilt','guideTilt']]){
    const event=canReact&&response?.[kind];
    $(id).classList.toggle('noticed',!!event&&game.elapsed-event.at<1.18)
 }
 const heard=realMic&&game.active&&game.audioAvailable&&response?.heard&&
   response.level>.095&&!game.demo&&!game.rehearsal&&!!game.q.impact&&!game.mist;
 $('guideVoice').classList.toggle('noticed',!!heard);
 writeText($('guideVoice').querySelector('span'),media.mic?'水波跟随歌声起伏':'开麦后，水波跟着歌声走');
 set('guideTitle',working()?'正在打开画面':camera?'让发顶和双肩入镜':real()?'视频互动':realMic?'开麦试唱中':'开摄像头试试');
}
function sync(){
 const film=real(),editing=manual||st.lines.length>0,running=!poster&&(game.active||entry==='between'),glow=glowPoster();
 const playing=glow?!glowPaused:!paused&&(pending||running||film||manual||isRelay());
 const pendingGift=pending&&!preview,queue=game.queue.length;
 $('warmSample').disabled=$('daySample').disabled=film||working()||!ready;
 $('demo').disabled=!ready;
 $('onePearl').disabled=$('twoPearls').disabled=!warmRoom||!iridescentGlass||(game.active&&game.ensemble);
 $('trio').hidden=film||media.mic||working();
 $('media').hidden=!film&&!working();$('trailer').hidden=film||working();$('quit').hidden=!film&&!working();
 for(const key of ['demo','camera','file'])pressed(key,media.mode===(key==='file'?'video':key));
 for(const key of ['camera','file'])$(key).disabled=media.busy;
 pressed('voiceOnly',media.mic);$('voiceOnly').hidden=film||working();
 title('voiceOnly',media.mic?'关闭麦克风':'开麦试唱');
 const level=media.level||0;
 $('wave').hidden=!media.hasAudio||preview;
 if(!$('wave').hidden){
  for(const [i,bar] of Array.from($('wave').children).entries())
    bar.style.height=Math.round([5,8,10,7,4][i]+level*(13+6*Math.sin(i*1.9+clock()*12)))+'px'
 }
 pressed('microphone',media.mic);pressed('calibrate',setting);
 title('microphone',media.mic?'关闭麦克风':'开麦试唱');title('calibrate',setting?'取消校准':'点脸校准');
 $('calibrate').disabled=loading()||working();set('track',media.status);writeText($('microphone').querySelector('span'),media.mic?'关麦':'开麦');
 $('meter').style.setProperty('--level',Math.round(100*media.level)+'%');
 const soundSource=media.voice.state==='requesting'?'等待授权':media.mic?'已开麦':media.hasAudio?'视频原声':'未开麦';
 const liveSource=(media.mode==='camera'?'镜头':'视频')+' · '+soundSource;
 set('source',working()?'准备中':film?liveSource:preview||game.demo&&!poster&&game.active?'自动演示':media.mic?'样片 · 已开麦':game.active&&!poster&&game.rehearsal==='voice'?'样片 · 模拟音量':'样片互动');
 if(media.mic)$('voiceOnly').style.setProperty('--level',Math.round(100*level)+'%');
 guideState();
 set('hostName',film?'我':'Mia');document.body.classList.toggle('film',film);
 $('play').classList.toggle('playing',!!playing);
 title('play',glow?(glowPaused?'继续水光预览':'暂停水光预览'):playing?'暂停':!poster&&(running||pending||film||manual)?'继续':'播放完整演示');
 $('play').disabled=working();$('again').disabled=working();$('write').disabled=working()||isRelay();
 title('trailer','三人同送 · 6 秒');
 const actionName=setting?'取消校准':editing?'':poster&&glow?'重播特效':poster?'三人同送':pending?'':paused&&(running||film||isRelay())?'继续':inRehearsal()?'停止循环':entry==='complete'?'重播特效':game.done&&!queue?(keepsake?'保存签名':'再送一次'):canPreview()?(dropPreview?'结束预览':'预览落点'):'';
 set('action',actionName);$('action').disabled=!actionName||working();
 $('brush').hidden=!editing;$('undo').disabled=$('replay').disabled=$('clear').disabled=!st.lines.length;
 document.body.classList.toggle('inking',!!editing);document.body.classList.toggle('fog',!!(running&&game.mist));
 $('pendingCount').hidden=!queue;set('pendingCount',String(queue));set('tierHint',queue?'本轮 '+shortName(game.name)+' ×'+game.count+' · 还有 '+queue+' 轮排队':tierMessage());
 let tip=glow?(glowPaused?'画面已暂停':tideEnabled?'水花 · 声光泡泡':'声光泡泡'):poster?'送出后，特效自动播放':game.hint(film,media.hasAudio);
 if(pending)tip=paused?'已暂停':preview?'自动演示 · 模拟动作和音量':'准备送出 · '+Math.ceil(wait)+' 秒';
 else if(!poster&&paused)tip='已暂停';
 else if(running&&game.count>=5&&game.open&&!game.canSign&&!isRelay())tip='已连送 ×'+game.count+' · 再送 '+(10-game.count)+' 颗可签名';
 else if(running&&game.phase==='arrive')tip=shortName(game.name)+' 的泡泡正在飘落';
 else if(running&&game.phase==='reply'&&game.demo)tip='演示 · 模拟声音起伏';
 else if(running&&game.phase==='reply'&&game.canSign&&!media.hasAudio)tip='回声将为 '+shortName(game.name)+' 写下签名';
 else if(game.done)tip=queue?'下一位 · '+game.queue[0].name:relay?.done?relay.next+' 人合奏 · 音波已送达':game.canSign&&game.signature==='voice'?'已留下声音签名':'本轮结束，已送出回礼';
 else if(!running&&film)tip='送出后自动播放';
 if(isRelay()&&running&&relay.ten){
   const suffix=paused?'已暂停':game.q.sent?'合奏音波':game.phase==='shoulder'?'泡泡落肩':game.q.caught?'泡泡弹起':'已送出 ×'+relay.amount;
   tip=game.name+' 视角 · '+(game.lockedGlass?'共同留名':suffix)
 }else if(isRelay()&&running&&!paused){
    const people=game.q.shared,names=people.map(user=>user.name).join(' · '),latest=people.at(-1);
    if(game.clock-latest.arrivedAt<1.92)tip=(relay.burst?names:latest.name)+' 送出 ×5';
    else if(!film&&!media.hasAudio)tip=names+' · '+(game.phase==='shoulder'?'落上肩头':game.phase==='reply'?'水珠汇成声波':'合奏音波')
 }
 if(manual)tip=paused?'用手指或鼠标在雾面写字':'正在回放你的手迹';
 else if(st.lines.length&&paused)tip='可存图，点完成继续';
 if(poster&&media.mic)tip='麦克风已开启';
 if(entry&&!paused&&!manual){
   if(entry==='playing')tip=(inRehearsal()?'循环试镜':!film&&repeatSample?'循环预览':'特效预览')+' · '+game.name+' ×'+game.count;
   else if(entry==='between')tip='循环预览 · '+game.name+' ×'+game.count;
   else if(entry==='complete')tip='预览结束';
   else tip='正在准备特效…'
 }
 if(!paused&&!manual&&!isRelay()&&!poster&&game.active){
   if(game.lockedGlass)tip=game.q.signers.length+' 人共同留名';
   else if(entry==='playing'&&!film&&!media.mic&&game.rehearsal){
     tip=game.rehearsal==='still'?'静音样片':game.rehearsal==='voice'?game.name+' · '+tags[game.tier]+' ×'+game.count:'样片 · 模拟互动'
   }else if(film&&game.direct)tip=game.name+' · '+tags[game.tier]+' ×'+game.count;
 }
 if(canPreview()&&!paused&&dropPreview)tip='水光预览';
 if(loading()&&!game.active)tip='正在准备头肩识别…';
 if(setting)tip='点一下画面里两眼之间的位置';
 if(working())tip='正在准备画面…';
 set('tip',tip);
 refreshRelay();updateClaim();
 const icon=isRelay()?(paused?'play':'pause'):'gift';
 if($('send').dataset.icon!==icon)$('send').dataset.icon=icon;
 writeText($('send').querySelector('span'),isRelay()?(paused?'继续播放':'暂停播放'):pendingGift?'取消送出':'送出 ×'+selected);
 $('send').disabled=!ready||working();
 set('status',film?(loading()?'正在识别头肩':media.trackerMode==='pose'?'本机处理':'轻量跟随')+' · '+(media.mic?'已开麦':media.hasAudio?'视频原声':'开麦试唱'):media.mic?'开麦中 · 只读取音量变化':isRelay()?relay.ten?'每个人都能看到自己的昵称泡泡':'模拟送礼 · 每个人的泡泡都会立即出现':'模拟观众 Luna · 送礼不产生实际费用');
 $('record').disabled=!canRecord||working();pressed('record',!!rec);title('record',rec?'结束录制':canRecord?'录制画面':'当前浏览器不支持录制');
 $('endTake').hidden=!rec;writeText($('record').querySelector('span'),rec?'结束录制':'录制画面');
 $('recTimer').hidden=!rec;$('overlay').hidden=!rec||!document.body.classList.contains('clean');
 if(rec)set('recTimer','● '+Math.floor(clock()-rec.start)+' s');
 const active=game.q;
 const t=running?clamp(game.clock/(game.q?.sent?game.q.at+game.finishDuration:4.2+game.finishDuration)):0;
 $('filmbar').style.setProperty('--t',t);
 if($('lab').open){
   const live=windowStats.s>.22?summary(windowStats):lastMetrics||summary(windowStats);
   set('metrics',(film?media.trackerNote+' · '+Math.round(media.quality*100)+'%'+(media.trackerMode==='pose'?' · '+media.inferenceMs+' ms':''):'样片 · '+(game.demo?'预设输入':'送礼互动'))+'\n'+live.fps+' fps    帧间隔 P95 '+live.p95+' ms\n'+screen.width+' × '+screen.height+' · '+(game.lean?'轻量渲染':'标准渲染')+(poster?'':(active?.catchKind?'\n弹起 · '+label(active.catchKind)+'  ':'')+(game.signal?'回应 · '+label(game.signal):'')));
   set('bench',sample?'结束采样 '+Math.floor(sample.s)+'s':'采样 60 秒')
 }
}
function freeze(on){paused=on;media.setPaused(on);prev=0;refresh=true}
function reset(){
 roundCards.clear();
 entry='';untrackedTime=arrivalTime=0;lastArrival=null;posterSince=-Infinity;
 dropPreview=null;keepsake=null;relay=null;game.reset();pending=null;manual=false;preview=false;poster=false;stopInk=0;setting=false;pen=null;st.drag=false;
 $('callout').hidden=true;error('');refresh=true
}
// Keep the gift visibly afloat on a cold camera start. A worker that is
// ready but has not analysed a fresh frame is not an empty room.
function waitingPearl(t){
 const b=ensembleHero(pose,{elapsed:0,direct:true,q:{},clock:0});
 b.x=clamp(b.x+12*sin(t*2.21),VIEW.left+38,VIEW.right-38);
 b.y=113+15*sin(2.72*t-.7)+5*sin(4.03*t);
 b.r*=.78+.22*smooth(0,.28,t);
 return {...b,age:t,k:0,lead:true,a:smooth(0,.12,t),squash:.025*sin(4*t)}
}
function paint(c){
 c.save();c.scale(c.canvas.width/405,c.canvas.height/720);c.translate(-37.5,0);
 if(!media.draw(c)){
   if(!real()){paintPortrait(c)}
   else{c.fillStyle='#162349';c.fillRect(37.5,0,405,720)}
 }
 if(entry==='armed'&&real()&&warmRoom&&arrivalTime>0){
   lastArrival=waitingPearl(arrivalTime);
   chorusPearl(c,{name:sender()},lastArrival,arrivalTime,demoLevel(arrivalTime),false,pose.light)
 }
 if(dropPreview&&canPreview())fallLines(c,pose,dropPreview,[],1);
 if(poster)c.globalAlpha*=smooth(0,.52,clock()-posterSince);
 game.paint(c,pose);if(!poster&&!entry)giftReceipt(c,$('icon'),game,pose);c.restore()
}
function still(){
 reset();pose=photoPose();game.offer(10,sender(),{practice:true,rare:false});
 for(let i=0;i<78;i++)game.step(1/(30*game.speed),pose);
 game.hits=[];poster=true;freeze(true);refresh=true;greeting()
}
// The warm-room sample and a manual gift on the same photograph use
// the same labelled voice preview. A live input always owns its signal.
let previewRound=0;
function previewMode(){
 const mode=sampleParams.get('show')||(studioHome?'voice':'');
 if(['still','shoulder','tilt','voice'].includes(mode))return mode;
 return ['duet','turn'][previewRound++%2]
}
function stepRoom(dt){
 game.cameraSession=media.mode==='camera'?media.session:null;
 const mode=game.rehearsal;
 if(real()||media.mic||!mode||mode==='still'||!game.practice){
   game.step(dt,pose,media.level,media.hasAudio);return
 }
 const t=game.elapsed;
 const env=responses.envelope;
 const soft=mode==='shoulder';
 const lift=soft?env(t-.65,.17,.41,.58):mode==='duet'?env(t-1.53,.12,.38,.64):0;
 const other=soft?env(t-1.88,.16,.41,.60):0;
 const tilt=(mode==='tilt'||mode==='turn')?env(t-1.36,.19,.51,.96):0;
 const p={...pose,quality:1,leftQuality:1,rightQuality:1,sampleId:Math.floor(t*20),
   ly:pose.ly-pose.rx*(soft?.055:.25)*lift,sy:pose.sy-pose.rx*.055*other,
   roll:tilt*.31,moving:[tilt>.01,lift>.01,other>.01],rising:[lift>.01,other>.01]};
 const audio=['voice','duet','turn','shoulder'].includes(mode);
 // A quiet onset, a sustained rise and shorter phrases for the voice-only
 // still preview. Camera, file and microphone signals returned above.
 // The five-gift audition leaves the final beat silent so the release
 // can be inspected on either background before starting another gift.
 const level=mode==='voice'&&game.tier===5?(
   .31*env(t-.43,.12,.42,.62)+.43*env(t-1.17,.21,.69,1.05)
   +.44*env(t-1.72,.12,.21,.38)+.93*env(t-2.19,.08,.27,.52)
 ):mode==='voice'?(
   .34*env(t-.27,.13,.42,.63)
   +(.35+.49*env(t-1.11,.65,.91,1.24)+.08*sin(t*14))*env(t-.93,.10,1.32,1.61)
   +.77*env(t-2.62,.06,.20,.38)+.91*env(t-3.08,.06,.15,.35)
   +(.58+.25*sin(6.1*t+1.78))*env(t-3.67,.09,.77,1.19)
 ):audio?(.8*env(t-.37,.06,.17,.36)+.67*env(t-.89,.08,.24,.39)
       +(.68+.24*Math.cos(24*t))*env(t-1.57,.05,.69,.83)+.8*env(t-2.68,.05,.15,.37)
       +.53*env(t-3.43,.09,.19,.41)+.89*env(t-4.01,.057,.32,.61)):0;
 game.step(dt,p,level,audio)
}
function playEntry(){
 const lead=entry==='armed'&&arrivalTime>.12&&warmRoom?lastArrival:null;
 reset();
 entry='playing';
 const rehearsal=!real()&&!media.mic?previewMode():'';
 game.offer(selected,sender(),{direct:true,practice:!real(),rare:false,rehearsal});
 if(lead)game.q.approach=lead;
 freeze(false);refresh=true;displayAt=-999
}
function startTicket(ticket){
 const n=ticket.n,who=ticket.name,kind=game.offer(n,who,ticket.opt);
 if(kind==='full'){blink('队列已满，请稍后再试');return}
 if(kind==='duplicate')return;
 if(kind==='join')keepsake=null;
 if(kind==='queue'){
   if(isRelay())comment(who,'送出 声光泡泡 ×'+n+' · 排队中');
   else blink(shortName(who)+' 已排队 · 第 '+game.queue.length+' 位')
 }
 if(kind==='combo'){
   const bill=game.lastReceipt;
   blink(shortName(bill.name)+' 连送 ×'+bill.count+(bill.overflow?' · 余下 '+bill.overflow+' 颗已排队':bill.signature?' · 解锁雾镜':''))
 }
 if(!ticket.opt.demo&&!ticket.opt.test){
   const key='id:'+ticket.opt.senderId,time=new Date().toTimeString().slice(0,8);
   if(kind==='start')roundCards.clear();
   const card=game.lastReceipt?.signature?Object.freeze({key,name:game.lastReceipt.name,count:10,time,serial:ticket.opt.eventId,collective:relay?.amount===10}):null;
   if(card)roundCards.add(key);
   orders.unshift({n,who,key,time,card});orders.length=Math.min(orders.length,20);
 }
 refresh=true
}
function send({demoRun=false,force=false,fixed=false,restart=false}={}){
 if(!ready||working())return;
 if(pending&&!preview&&!restart&&!force&&!demoRun){pending=null;blink('已取消倒计时');sync();return}
 if(demoRun&&media.mic){if(rec?.audio)finishRecord();media.microphone(false);blink('演示采用预设声音，已关麦')}
 if(relay?.done)relay=null;
 if(entry||manual||poster||restart||force||demoRun||preview||isRelay())reset();
 else if(lastError)error('');
 if(force||fixed)pickTier(10);
 const n=demoRun?10:selected,name=fixed?'Luna':sender();
 repeatCamera=false;
 const rehearsal=!real()&&!media.mic&&!demoRun&&!force&&!fixed&&
   sampleParams.get('show')!=='still'?'voice':'';
 const opt={group:true,direct:!demoRun,rehearsal,eventId:++seq,senderId:guests[0].id,demo:demoRun,practice:!real()&&!demoRun,fixed,rare:force||fixed?true:demoRun?false:undefined,test:force||fixed};
 dropPreview=null;
 const ticket={n,name,opt};
 freeze(false);preview=demoRun;
 wait=demoRun?.55:!game.active&&!force&&$('delay').checked?5:0;
 if(wait>0)pending=ticket;
 else{
   startTicket(ticket);
   // Present frame zero before the next video read, tracking dispatch or
   // animation tick. A receipt and the new pearl use the latest known pose.
   if(game.active){paint(ctx)}
 }
 sync()
}
$('send').onclick=()=>{if(isRelay()){freeze(!paused);sync()}else send()};
$('again').onclick=()=>{simpleReset();greeting();blink('已重置画面');sync()};
$('trailer').onclick=()=>beginRelay(true);
$('play').onclick=()=>{
 if(glowPoster()){glowPaused=!glowPaused;prev=0}
 else if(isRelay())freeze(!paused);
 else if(relay?.done)beginRelay(relay.burst,relay.ten,relay.view,relay.amount);
 else if(entry==='between')freeze(!paused);
 else if(poster||!real()&&!game.active&&!pending)send({demoRun:true});
 else freeze(!paused);
 sync()
};
function action(){
 if(setting){setting=false;return}
 if(poster){if(glowPoster())playEntry();else beginRelay(true);return}
 if(paused&&(game.active||real()||isRelay()||entry==='between')&&!manual){freeze(false);return}
 if(isRelay())return;
 if(inRehearsal()){
   repeatCamera=false;
   if(entry==='between')entry='complete';
   blink('已取消循环，摄像头保持开启');return
 }
 if(entry==='complete'){playEntry();return}
 if(canPreview()){
   dropPreview=dropPreview?null:new DotShower();refresh=true;return
 }
 if(game.mist){editInk();return}
 if(!game.active){if(keepsake)saveKeepsake();else send();return}
}
$('action').onclick=()=>{action();sync()};
$('write').onclick=()=>{editInk();sync()};
function editInk(){
 if(!game.mist||!game.active||poster){
   reset();game.offer(10,sender(),{rare:false,practice:!real()});
   // A direct visit to handwriting skips the drop. Use the same release
   // initialization as a timed gift so replay has both animation clocks.
   game.clock=2.1;game.catch('flow');
   game.clock=4;game.endPhrase('timed');game.hits=[]
 }
 game.seekMist(3.55);game.rareT=7.5;
 poster=false;manual=true;st.manual=true;st.lines=[];st.board=null;stopInk=0;freeze(true)
}
$('undo').onclick=()=>{st.lines.pop();refresh=true};
$('clear').onclick=()=>{st.lines=[];refresh=true};
$('exitInk').onclick=()=>{const wasManual=manual;st.lines=[];manual=st.manual=false;stopInk=0;if(wasManual){simpleReset();blink('已退出手写')}else freeze(false);sync()};
$('replay').onclick=()=>{game.seekMist(0);manual=st.manual=true;stopInk=game.clock+3.56;freeze(false)};
function simpleReset(){reset();freeze(false)}
function clearRound(){simpleReset();$('lab').close();$('orders').close();blink('本轮与队列已清空');sync()}
$('flush').onclick=$('clearRound').onclick=clearRound;
$('calibrate').onclick=()=>{setting=!setting;sync()};
$('demo').onclick=()=>{
 if(rec)finishRecord();
 finishSample();media.stop();repeatCamera=false;
 if(ready&&repeatSample){pose=photoPose();playEntry()}else still();
 sync()
};
async function source(k,file){
 if(working())return;
 if(rec)finishRecord();
 finishSample();simpleReset();sounds.stop();updateAudio();media.setSound($('original').checked);
 const opening=k==='camera'?media.camera():media.file(file);sync();
 const success=await opening;
 if(!success){const msg=media.error;if(msg){still();error(msg)}}
 else{
   repeatCamera=k==='camera'&&(sampleParams.get('practice')==='1'||studioHome);
   entry='armed';untrackedTime=0;greeting()
 }
 refresh=true;sync()
}
$('camera').onclick=()=>{if(media.mode==='camera')$('demo').click();else source('camera')};
$('quit').onclick=$('demo').onclick;
$('file').onclick=()=>{$('lab').close();$('pick').click()};
$('pick').onchange=()=>{const file=$('pick').files[0];if(file)source('video',file);$('pick').value=''};
$('microphone').onclick=async()=>{
 const on=!media.mic;error('');sounds.stop();updateAudio();
 if(rec?.audio&&!on)finishRecord();
 $('voiceOnly').disabled=$('microphone').disabled=true;
 try{
   await media.microphone(on);
   if(on&&!media.mic)error(media.error||'麦克风未启用，特效照常播放。');
   else if(on&&!manual&&!rec&&!isRelay()&&!pending&&(poster||['playing','complete','between'].includes(entry)))playEntry()
 }
 finally{$('voiceOnly').disabled=$('microphone').disabled=false;refresh=true;sync()}
};
$('voiceOnly').onclick=$('microphone').onclick;
$('saveInk').onclick=()=>$('save').click();
$('original').onchange=()=>media.setSound($('original').checked);
function updateAudio(){audioOn=sounds.enabled;title('sound',audioOn?'关闭音效':'开启音效');pressed('sound',audioOn)}
$('sound').onclick=async()=>{if(sounds.enabled)sounds.stop();else if(media.mic)blink('请先关麦，避免音效触发回礼');else if(await sounds.enable())sounds.play('send');updateAudio()};
function wide(){const on=document.body.classList.toggle('clean');title('wide',on?'退出清屏':'清屏');sync()}
$('wide').onclick=wide;
$('tools').onclick=()=>{$('lab').showModal();$('lab').scrollTop=0;sync()};
$('endTake').onclick=()=>{finishRecord();sync()};
for(const key of ['record','write','save']){
 $(key).addEventListener('click',()=>$('lab').close(),true)
}
$('how').onclick=()=>$('help').showModal();
document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('history').onclick=()=>{
 const records=$('records');records.replaceChildren();
 if(!(comparing?trioOrders:orders).length)records.textContent='还没有送礼，试着送出一颗泡泡吧。';
 for(const item of (comparing?trioOrders:orders)){const row=document.createElement('div');
  for(const s of [item.time,item.who,'×'+item.n]){const el=document.createElement(s===item.who?'span':'b');el.textContent=s;row.appendChild(el)}
  const client=(isRelay()||comparing||relay?.done)?game.viewer?.key:'id:'+guests[0].id;
  if(item.card&&item.key===client&&!blindControl){
    const btn=document.createElement('button');btn.textContent='留名卡';btn.className='cardLink';
    btn.onclick=()=>showCard(item.card);row.appendChild(btn)
  }
  records.appendChild(row)
 }
 $('orders').showModal()
};
$('heart').onclick=()=>{
 $('heart').querySelector('span').textContent=++likes;
 const h=document.createElement('i');h.className='fly';h.appendChild($('heart').querySelector('svg').cloneNode(true));h.style.setProperty('--dx',(Math.random()*62-45)+'px');$('viewer').appendChild(h);setTimeout(()=>h.remove(),1500)
};
$('roomEnabled').onchange=()=>{const value=$('roomEnabled').checked;document.body.classList.toggle('noRoom',!value);pressed('chat',value);title('chat',value?'隐藏评论':'显示评论')};
$('chat').onclick=()=>{$('roomEnabled').click()};
$('force').onclick=()=>{$('lab').close();send({force:true,restart:true})};
$('fixed').onclick=()=>{$('lab').close();$('demo').click();send({fixed:true,demoRun:true})};
$('asset').href=$('icon').src;
function localDownload(blob,file){
 const u=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=u;a.download=file;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(u),90000)
}
$('save').onclick=()=>{
 if(!ready)return;
 const sheet=document.createElement('canvas');sheet.width=1080;sheet.height=1920;paint(sheet.getContext('2d'));
 const a=document.createElement('a');
 if(typeof a.download==='string'&&sheet.toBlob){
    sheet.toBlob(b=>{if(b)localDownload(b,'Shower-Club-'+Date.now()+'.png');else fallback()},'image/png')
 }else fallback();
 function fallback(){
    const preview=new Image();preview.src=sheet.toDataURL('image/png');$('still').replaceChildren(preview);$('result').showModal()
 }
};
$('back').onclick=()=>$('result').close();
const canRecord=!!(window.MediaRecorder&&screen.captureStream);
function finishRecord(){
 if(!rec)return;
 const current=rec;rec=null;
 if(current.writer.state!=='inactive')current.writer.stop();
 current.stream.getTracks().forEach(t=>t.stop());refresh=true
}
$('record').onclick=()=>{
 if(rec)return finishRecord();
 let stream;
 try {
  stream=screen.captureStream(30);
  const voiceTrack=media.voice?.session?.track;
  const audio=!!($('includeMic').checked&&media.mic&&voiceTrack?.readyState==='live');
  if(audio)stream.addTrack(voiceTrack.clone());
  const type=['video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  const writer=new MediaRecorder(stream,{...(type?{mimeType:type}:{}),videoBitsPerSecond:5200000});
  const chunks=[];
  writer.ondataavailable=e=>{if(e.data.size>0)chunks.push(e.data)};
  writer.onerror=()=>{finishRecord();error('录制失败，请使用系统录屏。')};
  writer.onstop=()=>{
   if(!chunks.length){error('浏览器未生成视频，请使用系统录屏。');return}
   if(download)URL.revokeObjectURL(download);
   const format=writer.mimeType||chunks[0].type||'video/webm';
   const clip=new Blob(chunks,{type:format});
   download=URL.createObjectURL(clip);
   $('take').href=download;$('take').download='Shower-Club-'+Date.now()+(format.includes('mp4')?'.mp4':'.webm');
   $('take').hidden=false;blink('画面已就绪，点「保存视频」')
  };
  writer.start(500);rec={stream,writer,audio,start:clock()};blink(audio?'已录制画面与麦克风 · 最长 60 秒':'仅录制画面，不含声音 · 最长 60 秒');
  if(poster&&!media.mic)send({demoRun:true});else if(poster)simpleReset();else freeze(false);
 }catch{stream?.getTracks().forEach(t=>t.stop());error('浏览器不支持画面录制，请使用系统录屏。')}
};
$('captureEnd').onclick=()=>{finishRecord();if(document.body.classList.contains('clean'))wide()};
function pos(e){
 const b=screen.getBoundingClientRect();return [(e.clientX-b.left)*405/b.width,(e.clientY-b.top)*720/b.height]
}
function bubble(x,y){
 let best=null,dist=2;
 for(const dot of grabList){
  const d=Math.hypot(x-dot.x,y-dot.y);
  if(d<dot.r+10&&d/dot.r<dist){dist=d/dot.r;best=dot}
 }
 return best
}
screen.onpointerdown=e=>{
 if(working()||!ready||pen||e.isPrimary===false||e.button!==0)return;
 const [x,y]=pos(e);e.preventDefault();
 if(poster){send();return}
 if(setting){const ok=media.point(x+37.5,y);setting=false;game.q?.rebase();game.baseline=[];game.qualityTime=0;blink(ok?'已标记脸部中心':'请保持正面，再试一次');refresh=true;return}
 if(st.dot&&Math.hypot(x-st.dot.x,y-st.dot.y)<st.dot.r){game.pop();freeze(false);return}
 try{screen.setPointerCapture(e.pointerId)}catch{}
 pen={x,y,id:e.pointerId};
 if(isRelay()&&game.mist){pen=null;return}
 if(!entry&&game.active&&game.mist||manual){
  if(!manual&&game.mistAge<3.5)game.seekMist(3.5);
  freeze(true);poster=false;pen.wipe=true;st.drag=true;
  if(manual&&game.mistAge<2.75)game.seekMist(3.55);
  if(st.lines.length>=80)st.lines.shift();st.lines.push([[x+37.5,y]]);refresh=true;return
 }
 const hit=bubble(x,y);
 if(hit){
    pen.hit=hit;catchFilm(hit.key,Math.atan2(y-hit.y,x-hit.x));refresh=true
 }
};
screen.onpointermove=e=>{
 const [x,y]=pos(e);
 if(!pen){screen.style.cursor=setting||game.mist?'crosshair':bubble(x,y)?'grab':'pointer';return}
 if(e.pointerId!==pen.id)return;
 if(pen.wipe){
   const line=st.lines.at(-1);if(!line)return;
   const a=line.at(-1);if(Math.hypot(x+37.5-a[0],y-a[1])>1.28)line.push([clamp(x+37.5,37.5,442.5),clamp(y,0,720)]);
   refresh=true
 }else if(pen.hit){guideFilm(x-pen.x,y-pen.y);pen.moves=Math.hypot(x-pen.x,y-pen.y)>7}
};
function release(e){
 if(!pen||pen.id!==e.pointerId)return;
 const picked=pen;pen=null;
 if(picked.wipe){st.drag=false;sync();}
 else if(picked.hit){
   looseFilm();if(e.type==='pointerup'&&picked.hit.key==='main'){if(!picked.moves||!game.q?.caught)game.tap();freeze(false)}
 }
 refresh=true
}
screen.onpointerup=screen.onpointercancel=screen.onlostpointercapture=release;
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('clean'))wide();
 if(document.querySelector('dialog[open]')||/INPUT|BUTTON|A/.test(e.target.tagName))return;
 if(comparing){
   if(e.key===' '){e.preventDefault();toggleCompare()}
   if(e.key==='Escape')closeComparison();
   return
 }
 if(e.key===' '){e.preventDefault();$('play').click()}
 if(e.key==='Enter'){e.preventDefault();if(game.active&&!poster)action();else send()}
});
function summary(a){
 const frames=a.ms.slice().sort((x,y)=>x-y),fps=frames.length/Math.max(.001,a.s);
 const percentile=values=>+(values[Math.max(0,Math.ceil(values.length*.95)-1)]||0).toFixed(1);
 return {seconds:+a.s.toFixed(2),frames:frames.length,fps:+fps.toFixed(1),p95:percentile(frames),
 poseToPaintP95Ms:a.paintLag.length?percentile(a.paintLag.slice().sort((x,y)=>x-y)):null,poseFrames:a.paintLag.length,
 inferenceP95:a.inference.length?percentile(a.inference.slice().sort((x,y)=>x-y)):null,inferences:a.inference.length,
 weakRatio:a.tracked?+(a.weak/a.tracked).toFixed(3):null,events:a.events,leanFrames:a.lean,stalls:a.stalls}
}
function stats(){return {s:0,ms:[],weak:0,tracked:0,events:{},inference:[],paintLag:[],lean:0,stalls:0}}
let windowStats=stats(),low=0,lastSample=-1;
function finishSample(){
 if(!sample)return;
 reading={...summary(sample),mode:sample.mode,tracker:media.trackerMode,format:'v50',renderSize:[screen.width,screen.height],adaptive:game.lean};
 sample=null;$('report').disabled=false;
 set('testNote',reading.seconds+' 秒 · '+reading.fps+' fps · P95 '+reading.p95+' ms'+(reading.weakRatio==null?' · 静态样片':' · 弱跟随 '+Math.round(reading.weakRatio*100)+'%'));
 blink('测试完成，可在设置里保存数据')
}
function collect(dt,events){
 for(const a of [windowStats,sample]){
   if(!a)continue;
   a.ms.push(dt*1000);a.s+=dt;
   if(game.lean)a.lean++;
   if(dt>=.115)a.stalls++;
   if(real()){
     a.tracked++;
     if(media.quality<.22)a.weak++;
     if(media.sampleId!==lastSample&&media.trackerMode==='pose'&&media.inferenceMs>0){
       a.inference.push(media.inferenceMs);
       // The latest accepted frame owns its capture timestamp. Measure up
       // to Canvas submission only, not camera exposure or GPU presentation.
       const start=media.session?.latest;
       if(media.quality>=.22&&Number.isFinite(start)&&pose?.sampleId===media.sampleId){
         a.paintLag.push(performance.now()-start)
       }
     }
   }
   for(const e of events)a.events[e]=(a.events[e]||0)+1
 }
 lastSample=media.sampleId;
 if(sample?.s>=60)finishSample();
 if(windowStats.s>1.75){
  const hz=windowStats.ms.length/windowStats.s;
  low=clamp(low+(hz<23?1:hz>27?-1:0),0,3);
  if(low>=2)game.lean=true;else if(!low)game.lean=false;
  lastMetrics=summary(windowStats);windowStats=stats()
 }
}
$('bench').onclick=()=>{
 if(sample){finishSample();return}
 sample=stats();sample.mode=media.mode;$('lab').close();blink('采样开始 · 仅统计运行数据');
 if(poster&&!media.mic)send({demoRun:true,fixed:true});else if(poster)simpleReset();else freeze(false)
};
$('report').onclick=()=>{if(reading)localDownload(new Blob([JSON.stringify(reading,null,2)],{type:'application/json'}),'Shower-Club-stats.json')};
function onEvent(event){
 if(entry==='playing'){
   if(event==='done'){
     if(inRehearsal()){entry='between';restartDelay=.16}
     else if(real())entry='complete';
     else if(repeatSample){entry='between';restartDelay=.42}
     else{still();posterSince=clock()}
   }
   return
 }
 if(audioOn&&!media.mic&&!(game.crowded&&event==='join')){
   const key=({send:'send',join:'send',land:'land',flow:'catch',timed:'burst',motion:'burst',prism:'burst',tap:'catch',shoulder:'catch',tilt:'catch',combo:'drift',pause:'burst',dip:'burst',sustain:'burst','demo-release':'burst'})[event];
   if(key)sounds.play(key,2,game.count)
 }
 const source=game.demo?'演示':game.practice?'样片':media.mode==='camera'?'镜头':'视频';
 const text=source+'   '+game.elapsed.toFixed(2)+' s   ·   '+label(event);
 activity.unshift({text,event});activity.length=min(activity.length,16);
 $('events').replaceChildren(...activity.map(line=>{const li=document.createElement('li');li.textContent=line.text;li.dataset.event=line.event;return li}));
 if(event==='send'||event==='dedicate')keepsake=null;
 if(game.crowded&&event==='send')comment('一起送礼',game.q.shared.length+' 人送出声光泡泡 ×'+game.q.shared.reduce((n,x)=>n+x.count,0));
 else if(event==='join'&&!game.crowded){
   const person=isRelay()?game.q.shared[++relay.notified]:game.q.shared.at(-1);
   comment(person.name,'送出 声光泡泡 ×'+person.count)
 }else if(event==='combo')comment(game.lastReceipt.name,'连送 声光泡泡 ×'+game.lastReceipt.count);
 else if(event==='send')comment(game.name,'送出 声光泡泡 ×'+game.count);
 else if(event==='dedicate')comment('Mia','这首歌，留给你们 ♡');
 if(event==='done'){
  if(isRelay()&&!game.queue.length&&relay.next===relay.accounts.length)relay.done=true;
  preview=false;
  if(game.crowded)comment(real()?'我':'Mia','谢谢你们的 '+game.q.shared.reduce((n,x)=>n+x.count,0)+' 颗泡泡 ♡');
  else if(game.q.shared?.length>1)comment(real()?'我':'Mia','谢谢 '+game.q.shared.map(person=>person.name).join('、')+' ♡');
  else if(game.canSign)comment(real()?'我':'Mia','送给 '+shortName(game.name)+' 的'+(game.signature==='voice'?'声音签名':'雾镜签名')+' ♡')
 }
}
/*COMPARE*/
function loop(now){
 if(!ready)return;
 const dt=prev?(now-prev)/1000:1/30;
 if(dt<.028&&!refresh){requestAnimationFrame(loop);return}
 prev=now;
 if(comparing){refresh=false;scheduleFrame(dt);requestAnimationFrame(loop);return}
 if(rec&&(clock()-rec.start>60||rec.audio&&!media.mic))finishRecord();
 if(!real()&&media.error&&!media.busy&&!poster&&wasFilm){finishRecord();finishSample();still();error(media.error)}
 wasFilm=real();
 if(!paused&&pending&&(wait-=dt)<=0){startTicket(pending);pending=null}
 // Repeat only a preview. A real order or input switch clears
 // entry synchronously and cancels the repeat, even between two plays.
 if(entry==='between'&&!paused&&!document.hidden&&!working()&&(!real()||inRehearsal())){
   restartDelay-=clamp(dt,0,.115);
   if(restartDelay<=0)playEntry()
 }
 // Idle bubbles and water share a separate clock, stopped by Pause.
 if(poster&&clock()-posterSince<.56)refresh=true;
 if(glowPoster()&&!glowPaused&&!document.hidden){
   const water=game.water,tick=1/120;
   water.previewSeconds=(water.previewSeconds||0)+clamp(dt,0,.115);
   water.pending+=clamp(dt,0,.115)*FLOW;
   while(water.pending>=tick){water.advance(tick,pose,true);water.pending-=tick}
   refresh=true
 }
 const changing=(!paused&&(real()||game.active||game.queue.length||pending||sample||rec))||refresh;
 if(changing){
    if(!paused){
      advanceRelay(dt);
      pose=media.step(dt)||photoPose();
      // Match the first water frame to the first measured crown. When no
      // face is visible, still let the side bubbles play. fallLines hides
      // the shower until a reliable silhouette arrives.
      if(entry==='armed'&&real()&&!working()&&!setting){
        arrivalTime+=clamp(dt,0,.115);
        // Give absent faces the same 0.55 s fallback, measured from a
        // real frame. Never spend the landing while the worker warms up.
        const measured=media.trackerMode==='local'||Number.isFinite(media.session?.latest);
        if(measured)untrackedTime+=clamp(dt,0,.115);
        if(!loading()&&(pose.quality>=.22||untrackedTime>=.55))playEntry()
      }
      if(dropPreview&&canPreview()){
        if(pose.quality>=.22){
          dropPreview.lean=game.lean;
          if(!dropPreview.clock)for(let n=0;n<93;n++)dropPreview.advance(1/120,pose,true);
          dropPreview.step(dt,pose)
        }else if(dropPreview.lastPose)dropPreview.reset()
      }
      if(game.active||game.queue.length)stepRoom(dt);
      if(stopInk&&game.clock>=stopInk){stopInk=0;freeze(true)}
    }
    paint(ctx);refresh=false;
    if(!entry&&game.mist&&game.active&&!manual&&!poster&&!keepsake&&game.mistAge>=3.49)rememberFrame();
    const events=game.hits.splice(0);
    if(!paused)collect(dt,events);
    for(const event of events)onEvent(event);
    if(events.length)displayAt=-999
 }
 if(clock()>=burstAt)$('callout').hidden=true;
 if(now-displayAt>135){displayAt=now;sync()}
 requestAnimationFrame(loop)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
    keepsake=null;
    if(rec)finishRecord();finishSample();prev=0;sounds.stop();updateAudio();origin=media.mode;pen=null;st.drag=false;restFilm()
 }else{
   if(!real()&&(origin==='camera'||wasFilm)){still();error('摄像头已关闭，点击摄像头可重新开启。')}
   prev=0;refresh=true;sync()
 }
});
window.addEventListener('pagehide',()=>{finishRecord();sounds.stop();media.dispose();if(download)URL.revokeObjectURL(download)});
// The two lights belong to the fixed warm-room set. The foreground matte
// uses the same 540 x 960 crop as sampleView, including the microphone.
let roomLight=new URLSearchParams(location.search).get('light');
const originalRoom=roomLight==='original';
let dayPose;
let roomLights;
function roomLightLayer(){
 const plane=document.createElement('canvas');
 plane.width=540;plane.height=960;
 const d=plane.getContext('2d');
 const lamp=(x,y,r,colour,amount)=>{
   const g=d.createRadialGradient(x,y,0,x,y,r);
   for(const [t,a] of [[0,1],[.32,.83],[.73,.32],[1,0]])g.addColorStop(t,'rgba('+colour+','+amount*a+')');
   d.fillStyle=g;d.fillRect(0,0,540,960)
 };
 // Soft spill around the amber practical, with a cooler return on the wall.
 lamp(390,286,655,'240,230,212',.061);
 lamp(-30,346,480,'255,170,93',.123);
 const foreground=new Path2D(
   'M 0 716 L 15 715 Q 18 682 30 662 L 52 595 Q 66 553 112 547 '+
   'L 122 537 Q 92 514 109 473 Q 101 423 128 391 Q 121 363 139 328 '+
   'Q 163 242 238 232 Q 332 215 387 293 Q 438 334 441 394 '+
   'Q 458 468 435 505 Q 450 539 420 575 L 489 601 Q 533 609 540 663 '+
   'V 960 H 0 Z');
 d.globalCompositeOperation='destination-out';
 d.fillStyle='#000';d.shadowColor='#000';d.shadowBlur=18;
 d.fill(foreground);
 return plane
}
function paintPortrait(c){
 if(warmRoom&&daylightPose)c.drawImage(img,37.5,0,405,720);
 else if(warmRoom){
   const p=sampleView();c.drawImage(img,p.tx,p.ty,480*p.z,720*p.z);
   if(iridescentGlass&&!originalRoom){
     c.save();c.globalCompositeOperation='screen';
     c.drawImage(roomLights??=roomLightLayer(),37.5,0,405,720);
     c.restore()
   }
 }else{
   const w=720*img.width/img.height;c.drawImage(img,240-w/2,0,w,720);contrastWash(c,1)
 }
}
const looks=['data:image/svg+xml;base64,%VOICE%',$('icon').src];
const roomStyles=[
 {key:'fusion',label:'融合',title:'暖色歌房与蓝紫泡泡',warm:true,glass:true},
 {key:'warm',label:'暖白',title:'暖色白线',warm:true,glass:false},
 {key:'mist',label:'蓝紫',title:'蓝紫雾镜',warm:false,glass:true}
];
let roomIndex=0;
function setLook(key){
 roomIndex=Math.max(0,roomStyles.findIndex(item=>item.key===key));
 const style=roomStyles[roomIndex],next=roomStyles[(roomIndex+1)%roomStyles.length];
 applyMaterials(style.warm,style.glass);
 const day=warmRoom&&roomLight==='day';
 daylightPose=day?dayPose:null;
 img=photos[day?2:warmRoom?0:1];
 for(const mode of waterModes)$(mode).disabled=style.key!=='fusion';
 pressed('daySample',day);pressed('warmSample',warmRoom&&!day);
 $('demo').querySelector('span').textContent=day?'白墙样片':warmRoom?'暖房样片':'蓝紫样片';
 $('warmLook').media=warmRoom?'all':'not all';
 document.documentElement.dataset.look=style.key;
 document.querySelector('meta[name="theme-color"]').content=warmRoom?'#151514':'#11122b';
 document.querySelector('.avatar').style.backgroundImage='url('+img.src+')';
 $('hostIcon').src=$('icon').src=$('asset').href=looks[style.glass?1:0];
 $('asset').download=style.glass?'Shower-Club-Prism.png':'Shower-Club-Voice.svg';
 for(const id of ['compareLook','switchLook']){
   title(id,style.title+'，切换到'+next.title);
   $(id).querySelector('span').textContent=style.label
 }
 st.plate=null;st.board=null;
}
function flipLook(key=roomStyles[(roomIndex+1)%roomStyles.length].key){
 if(!ready||working())return;
 setLook(key);
 const url=new URL(location.href);
 if(roomIndex)url.searchParams.set('look',roomStyles[roomIndex].key);else url.searchParams.delete('look');
 if(roomLight)url.searchParams.set('light',roomLight);else url.searchParams.delete('light');
 if(location.protocol!=='file:')history.replaceState(null,'',url);
 if(comparing){
   simulation=null;rebuildPortrait();paintComparison(frameIndex)
 }else{
   if(!real()){
     pose=photoPose();
     if(poster)still()
     else if(game.active){
       // Only recompute the simulated shower on the new silhouette.
       // Clock, receipt IDs, audio and the user's selected tier stay intact.
       const water=game.water=new DotShower();
       water.print=true;water.foam.resetClock(pose);water.foam.reply=game.q;
       for(let n=0;n<min(595,93+floor(game.elapsed*86));n++)water.advance(1/120,pose,true);
       water.foam.t=game.elapsed
     }
   }
   if(game.active)keepsake=null;
   refresh=true;sync()
 }
}
$('switchLook').onclick=()=>{$('lab').close();flipLook()};
$('compareLook').onclick=()=>flipLook();
function chooseSample(day){
 if(!ready||working()||real()||comparing||warmRoom&&day===!!daylightPose)return;
 $('lab').close();roomLight=day?'day':originalRoom?'original':null;
 flipLook(warmRoom?roomStyles[roomIndex].key:'fusion')
}
$('warmSample').onclick=()=>chooseSample(false);
$('daySample').onclick=()=>chooseSample(true);
function choosePair(on){
 duetEnabled=on;pressed('onePearl',!on);pressed('twoPearls',on);
 refresh=true
}
$('onePearl').onclick=()=>choosePair(false);
$('twoPearls').onclick=()=>choosePair(true);
function chooseSparkle(id){
 sparkleEnabled=id!=='plainWater';
 naturalGleam=id==='naturalWater'||id==='softWater';
 tideEnabled=id==='naturalWater';
 for(const key of waterModes)pressed(key,key===id);
 refresh=true
}
const waterModes=['plainWater','starWater','softWater','naturalWater'];
for(const id of waterModes)$(id).onclick=()=>chooseSparkle(id);
function startStudio(){
 // Measure once, before any camera or video can start tracking.
 const close=sampleParams.get('close')==='1',z=close?1.3:1,cy=close?302:344;
 if(close){
   // Tight framing for the white-wall fixture only. Keep the same pose
   // and exposure estimation as a normal sample. Never zoom live video.
   const crop=document.createElement('canvas');crop.width=810;crop.height=1440;
   const pen=crop.getContext('2d');pen.scale(2,2);
   pen.drawImage(photos[2],202.5*(1-z),cy-344*z,405*z,720*z);
   photos[2]=crop
 }
 dayPose=media.sampleSurface(photos[2],{
   cx:240,cy,rx:112*z,ry:125*z,lx:240-155*z,ly:cy+146*z,sx:240+155*z,sy:cy+149*z,quality:1,roll:0
 });
 chooseSparkle(new URLSearchParams(location.search).get('tide')==='0'?'softWater':'naturalWater');
 choosePair(new URLSearchParams(location.search).get('pair')!=='0');
 setLook(new URLSearchParams(location.search).get('look'));
 for(let i=1;i<95;i++){
   const dot=document.createElement('i'),r=.7+1.8*Math.pow(Math.sin(i*33.9),8);
   dot.style.cssText='left:'+(i*43.35%100)+'%;top:'+(i*i*7.134%100)+'%;width:'+r+'px;height:'+r+'px;opacity:'+(i*17%49+9)/100;
   $('stars').appendChild(dot)
 }
 ready=true;st.live=true;still();paint(ctx);sync();
 const params=new URLSearchParams(location.search);
 if(params.get('tier')==='5'||studioHome)pickTier(5);
 if(params.get('debug')==='1'){$('developer').open=true;$('lab').showModal()}
 // Build the glass grain once between frames, before the first signature.
 const warm=()=>{if(!st.plate)condensation(ctx)};
 if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1200});
 else setTimeout(warm,120);
 if(params.get('trio')==='1')openComparison(params.get('solo')==='1',params.get('chorus')==='1');
 else if(params.get('solo')==='1'){pickTier(10);send()}
 else if(params.get('ten')==='1')beginRelay(true,true,undefined,params.get('chorus')==='1'?10:5);
 else if(params.get('burst')==='1')beginRelay(true);
 else if(params.get('relay')==='1')beginRelay();
 else if(params.get('replay')==='1')send({demoRun:true,fixed:true});
 else if(repeatSample)playEntry();
 requestAnimationFrame(loop)
};
photos[0].src='data:image/png;base64,%SINGER%';
photos[2].src='data:image/webp;base64,%DAYLIGHT%';
photos[1].src='data:image/webp;base64,%PHOTO%';
Promise.all(photos.map(photo=>photo.decode())).then(startStudio,()=>error('样片读取失败，请打开完整的离线文件。'));
})();
