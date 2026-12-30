// One simulation in fixed steps. Seek/replay reuse its immutable tickets,
// so neither a scrub nor a perspective change creates a transaction.
const compareBoard=$('compare'),scrubber=$('compareRange');
$('hostIcon').src=$('icon').src;
const perspectives=[['host','hostView'],['sender','senderView'],['audience','audienceView']].map(([role,id])=>{
 const surface=$(id);
 return {role,surface,pen:surface.getContext('2d',{alpha:false})}
});
let comparing=false,sceneFrames=[],frameIndex=0,stageSeconds=0,trioOrders=[],stageSource=null;
let collective=false,solo=false,simulation=null,renderIndex=-1,soloSurface=null,focusAccount='id:'+crowd.at(-1).id;
let loopEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches,loopDelay=-1;
pressed('compareLoop',loopEnabled);
$('compareLoop').onclick=()=>{
 loopEnabled=!loopEnabled;pressed('compareLoop',loopEnabled);
 if(!loopEnabled)loopDelay=-1;
 else if(frameIndex===sceneFrames.length-1)replayComparison()
};
const compareChannels=compareBoard.querySelectorAll('.channel');
for(const channel of compareChannels){
 channel.onclick=e=>{
   if(e.target.closest('button,label,select')||!matchMedia('(max-width:850px) and (orientation:portrait)').matches)return;
   for(const card of compareChannels)card.dataset.priority=String(card===channel)
 }
}
const chapters=Array.from(compareBoard.querySelectorAll('[data-chapter]'));
const phaseOf=f=>f.done?'done':(solo||collective)&&f.mistAge>=.03?'signature':f.q.sent?'echo':f.phase==='arrive'?'entry':'land';
for(const person of crowd)$('compareSender').append(new Option(person.name,'id:'+person.id));
const eq=Array.from(compareBoard.querySelectorAll('.hostMeter i'));
function stageSimulation(){
 const sim=LiveGift.live(()=>.75);
 for(const ticket of game.q.shared){
   sim.offer(ticket.count,ticket.name,{group:true,senderId:ticket.key.slice(3),eventId:ticket.eventId,practice:true,rare:ticket.rare})
 }
 return sim
}
function renderAt(index,p){
 // Render the same live simulation as single view, once per frame. With
 // reverse seeks, rebuild the state from the original receipt and pose.
 if(!simulation||index<renderIndex){simulation=stageSimulation();renderIndex=0}
 while(renderIndex<index){simulation.step(1/30,p);renderIndex++}
 if(!solo&&!simulation.lockedGlass){simulation.viewAs(game.q.focusKey);return stageSource}
 const c=soloSurface.getContext('2d',{alpha:false});
 c.drawImage(stageSource,0,0);
 c.save();c.scale(soloSurface.width/405,soloSurface.height/720);c.translate(-37.5,0);
 simulation.paint(c,p);c.restore();
 return soloSurface
}
function recordComparison(){
 const frames=[],sim=stageSimulation(),p=photoPose();sim.timelineOnly=true;
 for(let n=0;n<260;n++){
    if(n)sim.step(1/30,p);
    const {clock,elapsed,phase,mistAge,done,pressure}=sim,record=sim.q;
    frames.push({clock,elapsed,phase,mistAge,pressure,done,chorusEnd:sim.chorusEnd,events:sim.hits.splice(0),
      q:{sent:record.sent,caught:record.caught,air:record.air,age:record.age,catchKind:record.catchKind,
         boost:record.boost,participants:game.q.shared.length}});
    if(done)break
 }
 if(!frames.at(-1).done)throw Error('Playback did not settle');
 return frames
}
function compareControls(){
 const ended=frameIndex===sceneFrames.length-1;
 const stopped=paused||ended;
 $('comparePlay').dataset.paused=String(stopped);
 title('comparePlay',ended?'重新播放':paused?'继续':'暂停');
 pressed('compareAudio',audioOn);title('compareAudio',audioOn?'关闭音效':'开启音效')
}
function paintComparison(frame,fromClock=false,localOnly=false){
 const last=sceneFrames.length-1,index=clamp(Math.round(frame),0,last),f=sceneFrames[index];
 const phase=phaseOf(f);
 if(fromClock){
   for(let i=frameIndex+1;i<=index;i++)for(const event of sceneFrames[i].events){
     if(event==='send'||event==='join')continue;
     game.played=sceneFrames[i].elapsed;onEvent(event)
   }
 }
 frameIndex=index;
 scrubber.value=Math.round(index/last*1000);
 scrubber.style.setProperty('--fill',index/last*100+'%');
 if(phase==='done'){freeze(true);relay.done=true;loopDelay=fromClock&&loopEnabled?1.65:-1}
 else relay.done=false;
 $('relay').dataset.state=relay.done?'done':'running';
 compareBoard.dataset.phase=phase;
 set('hostClock','02:'+String(18+floor(index/30)));
 set('compareClock',(index/30).toFixed(1));
 for(const button of chapters)button.setAttribute('aria-current',String(button.dataset.chapter===phase));
 const user=game.viewer;
 const receipt=phase==='signature'?'雾镜签名':phase==='done'?(solo?'已留名':'合奏结束'):'送出 ×'+user.count;
 set('senderTip',user.name+' · '+(collective&&phase==='done'?'已共同留名':receipt));
 bindClaim(true,currentCard(true));
 for(const [i,b] of eq.entries())b.style.height=(5+12*(.5+.5*sin(f.elapsed*7.5+i*3.6)))+'px';
 const p=photoPose(),base=renderAt(index,p);
 for(const {role,surface,pen} of perspectives){
    // A focus change is private. Leave both public canvases untouched,
    // including on browsers which switch rasterizers after a readback.
    if(localOnly&&role!=='sender')continue;
    pen.drawImage(base,0,0,surface.width,surface.height);
    if(!solo&&!simulation.lockedGlass&&!f.done){
      pen.save();pen.scale(surface.width/405,surface.height/720);pen.translate(-37.5,0);
      ensembleScene(pen,p,simulation,role);pen.restore()
    }
    surface.dataset.frame=String(index)
 }
 compareControls()
}
function scheduleFrame(dt){
 if($('cardDialog').open)return;
 if(loopDelay>=0&&!$('orders').open){
    loopDelay-=clamp(dt,0,.15);
    if(loopDelay<=0)replayComparison();
    return
 }
 if(paused||!sceneFrames.length)return;
 stageSeconds+=clamp(dt,0,.115);
 const next=min(sceneFrames.length-1,floor(stageSeconds*30+.001));
 if(next!==frameIndex)paintComparison(next,true)
}
function openComparison(single=false,group=false){
 if(!ready||working()||comparing||real()||media.mic)return;
 if(rec)finishRecord();finishSample();
 document.body.classList.remove('clean');document.body.classList.add('comparing');
 comparing=true;compareBoard.hidden=false;
 changeScene(single,group)
}
function rebuildPortrait(){
 const c=stageSource.getContext('2d',{alpha:false});
 c.save();c.scale(540/405,960/720);c.translate(-37.5,0);
 paintPortrait(c);c.restore()
}
function changeScene(single,group=false){
 if(!comparing)return;
 if(sceneFrames.length&&single===solo&&group===collective){replayComparison();return}
 solo=single;collective=!single&&group;simulation=null;renderIndex=-1;loopDelay=-1;
 compareBoard.dataset.scene=solo?'solo':collective?'dew':'crowd';
 pressed('sceneSolo',solo);pressed('sceneCrowd',!solo&&!collective);pressed('sceneDew',collective);
 // Comparison is a sandbox. Switching scenes, replaying and scrubbing
 // never add orders to the user's single-screen history.
 const oldOrders=orders.splice(0);
 if(solo){
    reset();freeze(false);
    startTicket({n:10,name:sender(),opt:{group:true,eventId:++seq,senderId:guests[0].id,practice:true,rare:false}});
    relay={elapsed:0,next:1,accounts:[guests[0]],done:false,burst:true,ten:false,view:game.senderKey}
 }else beginRelay(true,true,focusAccount,collective?10:5);
 trioOrders=orders.splice(0);orders.push(...oldOrders);
 const people=game.q.shared;
 $('compareSender').disabled=solo;$('compareSender').value=game.viewer.key;
 title('compareSender',solo?'送礼人 '+game.name:'切换送礼人视角');
 set('hostBy',solo?game.name+' · 单人连送':people.slice(0,2).map(user=>user.name).join('、')+'等 '+people.length+' 人');
 set('hostTotal',people.reduce((total,user)=>total+user.count,0));
 set('publicCount',solo?game.name+' 送出声光泡泡 ×10':collective?'10 人共同留名':people.length+' 人一起送出声光泡泡');
 const caption=(id,short,full)=>{$(id).dataset.short=short;set(id,full)};
 if(solo){
   caption('hostNote','收到十连送','收到 '+game.name+' 的十连送，一起见证签名');
   caption('senderNote','我的留名卡','点开留名卡，保存我的专属签名');
   caption('audienceNote','共享雾镜','能看见 '+game.name+' 的泡泡和雾镜签名')
 }else{
   if(collective){
     caption('hostNote','一次收礼','十人各送十颗，共用一次落肩和雾镜');
     if(sampleParams.has('study'))caption('senderNote','送出十颗','自己的昵称泡泡优先亮起');
     else caption('senderNote','我的留名卡','留名卡即时可存，点上方昵称换人');
     caption('audienceNote','共同留名','同一面雾镜，十个名字依次浮现')
   }else{
   caption('hostNote','合并收礼','点开收礼明细，查看全部昵称');
   caption('senderNote','我的泡泡先亮','自己的泡泡先落肩，声纹跟着歌声跳动');
   caption('audienceNote','合奏音波','昵称分批弹出，回声沿发梢散开')
   }
 }
 if(location.protocol!=='file:'){
   const url=new URL(location.href);url.searchParams.set('trio','1');
   if(collective)url.searchParams.set('chorus','1');else url.searchParams.delete('chorus');
   if(solo)url.searchParams.set('solo','1');else url.searchParams.delete('solo');
   history.replaceState(null,'',url)
 }
 for(const event of game.hits.splice(0))onEvent(event);
 sceneFrames=recordComparison();stageSeconds=0;frameIndex=0;
 stageSource=document.createElement('canvas');stageSource.width=540;stageSource.height=960;
 soloSurface=solo||collective?stageSource.cloneNode(false):null;
 rebuildPortrait();
 for(const b of chapters){
   const start=sceneFrames.findIndex(f=>phaseOf(f)===b.dataset.chapter);
   b.hidden=start===-1;
   if(b.hidden)continue;
   b.style.setProperty('--left',(start/(sceneFrames.length-1)*100)+'%');
   b.style.setProperty('--small',(start/(sceneFrames.length-1)*118)+'%');
   const cue={entry:24,land:7,echo:solo?13:30,signature:40}[b.dataset.chapter];
   b.onclick=()=>seekCompare(start+cue)
 }
 set('compareTotal',((sceneFrames.length-1)/30).toFixed(1));paintComparison(0);
 prev=0;window.scrollTo(0,0)
}
function closeComparison(){
 comparing=false;compareBoard.hidden=true;sceneFrames=[];stageSource=soloSurface=simulation=null;trioOrders=[];
 document.body.classList.remove('comparing');still();sync();
 const url=new URL(location.href);url.searchParams.delete('trio');url.searchParams.delete('solo');url.searchParams.delete('chorus');if(location.protocol!=='file:')history.replaceState(null,'',url)
}
function replayComparison(){
 loopDelay=-1;stageSeconds=0;frameIndex=0;freeze(false);paintComparison(0);
 if(audioOn)sounds.play('send',2,game.count)
}
function seekCompare(index){
 loopDelay=-1;freeze(true);stageSeconds=index/30;paintComparison(index)
}
function toggleCompare(){
 if(frameIndex===sceneFrames.length-1)replayComparison();
 else{freeze(!paused);compareControls()}
}
$('compareSender').onchange=()=>{
 if(solo||!game.viewAs($('compareSender').value))return;
 focusAccount=game.viewer.key;
 paintComparison(frameIndex,false,true)
};
$('compareGuests').onclick=$('hostGifts').onclick=()=>{
 loopDelay=-1;
 if(!paused){freeze(true);compareControls()}
 $('history').click()
};
scrubber.oninput=()=>seekCompare(Math.round(scrubber.valueAsNumber*(sceneFrames.length-1)/1000));
$('compareExit').onclick=closeComparison;
$('comparePlay').onclick=toggleCompare;
$('compareReplay').onclick=replayComparison;
$('compareAudio').onclick=async()=>{
 await $('sound').onclick();compareControls()
};
$('trio').onclick=()=>openComparison(false);
$('sceneDew').onclick=()=>changeScene(false,true);
$('sceneCrowd').onclick=()=>changeScene(false);
$('sceneSolo').onclick=()=>changeScene(true);
