// Run with: node --test round.test.cjs
// The controller receives fixed frame intervals, synthetic posture and an
// amplitude envelope only. No camera, sound system or outside service required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {engine,src}=require('./build.cjs');
const dt=1/30;
function scene(luck=()=>.73){
  const api=engine(),gift=new api.LiveGift(luck),pose=api.photoPose();
  const frames=(n,override={},volume=0,audio=false)=>{
    for(let j=0;j<n;j++)gift.step(dt,{...pose,...override},volume,audio)
  };
  const until=(check,limit=420)=>{
    for(let j=0;j<limit;j++){if(check())return;frames(1)}
    assert.fail('Timed out at '+gift.phase+' on second '+gift.clock)
  };
  return {...api,gift,pose,frames,until}
}


// Observe live text and hit testing at the actual paint boundary. A compact
// context records calls without requiring a GPU, fonts or native dependencies.
class PaintProbe{
  constructor(width=480,height=720){
    this.width=width;this.height=height;this.canvas=this;
    this.text=[];this.globalAlpha=1;this.stack=[];
    const empty=()=>{};
    for(const key of ['arc','beginPath','bezierCurveTo','closePath','drawImage','ellipse','fill','fillRect','lineTo','moveTo','quadraticCurveTo','rotate','scale','stroke','strokeText','translate','putImageData','clearRect'])this[key]=empty
  }
  save(){this.stack.push(this.globalAlpha)}
  restore(){this.globalAlpha=this.stack.pop()}
  getContext(){return this}
  measureText(text){return {width:Array.from(text).length*10}}
  fillText(text){this.text.push(text)}
  createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}
  // With no native font rasterizer, exercise the mirror's plain text fallback.
  getImageData(x,y,w,h){return this.createImageData(w,h)}
  createRadialGradient(){return {addColorStop(){}}}
  createLinearGradient(){return this.createRadialGradient()}
}

test('rapid 1→3→5→10 combo keeps the gift clock and queues the next sender separately',()=>{
  const {gift:g,frames,until}=scene();
  assert.equal(g.offer(1,'Luna',{demo:true}),'start');
  const first=g.q;
  for(const tier of [1,3,3,5,5,5,5,5,10]){
    frames(3);
    const t=g.clock;
    assert.equal(g.offer(1,'Luna'),'combo');
    assert.equal(g.tier,tier);assert.equal(g.q,first);
    assert.equal(g.clock,t)
  }
  assert.equal(g.q.people[0].count,10);
  assert.equal(g.offer(1,'Nova',{demo:true}),'queue');
  assert.equal(g.offer(1,'Nova',{demo:true}),'queue');
  assert.equal(g.offer(1,'Nova',{demo:true}),'queue');
  assert.equal(g.queue.length,1);assert.equal(g.queue[0].count,3);
  assert.equal(g.name,'Luna');assert.equal(first.people.length,1);
  until(()=>g.done);
  assert.equal(g.last.name,'Luna');assert.equal(g.last.count,10);
  until(()=>g.name==='Nova',25);
  assert.equal(g.tier,3);assert.notEqual(g.q,first);
  assert.equal(g.q.people[0].name,'Nova');
  assert.equal(g.queue.length,0);
  until(()=>g.done);assert.equal(g.last.name,'Nova')
});

test('no tap, tilt, speech or prize can precede the shoulder event',()=>{
  const {gift:g,frames}=scene();
  g.offer(5,'Mia',{rare:true});
  for(let i=0;i<56;i++){
    frames(1,{roll:i%2?.39:-.3},i<34?.91:0,true);
    assert.equal(g.tap(),false,'tap accepted at '+g.clock);
    assert.equal(g.pop(),false);
    assert(!g.q.caught&&!g.q.sent)
  }
  frames(4);
  assert.equal(g.phase,'shoulder');assert.equal(g.hits.filter(x=>x==='land').length,1);
  assert(g.tap());assert.equal(g.q.catchKind,'tap');
  assert(!g.tap());frames(10);
  assert(!g.tap());assert(!g.q.sent,'second tap must not cut the bounce');
  frames(20);assert(!g.tap());assert(!g.q.sent);
  frames(8);assert(g.q.sent);assert(!g.tap());
  assert.equal(g.signature,'tap');
  assert.deepEqual(g.hits.slice(0,3),['send','land','tap'])
});

test('a transient tilt and tracking loss do not fake a catch; rebase on recovery',()=>{
  const {gift:g,pose,frames}=scene();
  g.offer(3,'Noa');
  frames(66);frames(1,{roll:.38});frames(3);
  assert(!g.q.caught);
  frames(12,{quality:.03,roll:-.32,ly:pose.ly-60});
  assert(!g.q.caught);
  frames(14,{roll:-.28});assert.equal(g.q.catchKind,'flow');assert(!g.q.boost);
  assert(!g.hits.includes('tilt')&&!g.hits.includes('shoulder'));
  frames(4,{roll:.04});
  assert.equal(g.q.catchKind,'flow');assert.equal(g.q.boost,'tilt');assert.equal(g.phase,'reply');
  frames(2);assert.equal(g.hits.filter(x=>x==='tilt').length,1)
});

test('shoulder lift relative to the neutral pose is recognized',()=>{
  const {gift:g,pose,frames}=scene();
  g.offer(5,'肩头',{rare:false});frames(69);
  frames(4,{ly:pose.ly-35});
  assert(g.q.caught);assert.equal(g.q.catchKind,'shoulder');
  frames(49);assert.equal(g.phase,'finish')
});

test('speech after a catch releases on sustained quiet; one stray peak does not',()=>{
  const {gift:g,frames,steamState:st}=scene();
  g.offer(10,'Mira',{rare:false});
  const voice=(n,v)=>frames(n,{},v,true);
  voice(64,.026);assert(g.tap());voice(6,.04);
  voice(1,.87);voice(13,.034);assert(!g.q.sent);
  voice(14,.78);assert(!g.q.sent);
  voice(4,.02);assert(!g.q.sent);
  voice(5,.02);assert(g.q.sent);
  assert.equal(g.signal,'pause');
  assert(Array.isArray(st.voice));assert(st.voice.some(v=>v>.6));
  assert(st.voice.length<=72&&st.voice.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  const recorded=st.voice.slice();voice(15,.81);
  assert(!g.mist&&g.mistAge<0,'echo must precede the mirror');
  voice(32,.81);
  assert.deepEqual(st.voice,recorded);assert(g.mist)
});

for(const tier of [1,3,5,10])test('tier '+tier+' completes once and clears live touch targets',()=>{
  const {gift:g,frames,steamState:st,grabList}=scene();
  g.offer(tier,'Mia',{demo:true,rare:false});
  let sawMist=false;
  for(let i=0;i<375&&!g.done;i++){
    frames(1);sawMist||=!!g.mist;
    assert.equal(g.tier,tier)
  }
  assert(g.done&&!g.active&&!g.open);assert.equal(g.phase,'done');
  assert.equal(sawMist,tier===10);
  assert.equal(g.last.count,tier);assert.equal(g.last.name,'Mia');
  assert.equal(grabList.length,0);assert.equal(st.dot,null);
  assert(!g.tap());assert(!g.pop());frames(10);
  assert.equal(g.hits.filter(x=>x==='done').length,1);
  assert.equal(g.offer(1,'New'),'start');assert.equal(g.name,'New');
  assert(!g.q.sent&&!g.q.caught);assert.equal(st.voice,null)
});

test('the 16-grapheme limit is shared across arrival, queue and mist, with emoji clusters intact',()=>{
  const {gift:g,labelParts,hostName,balanceName,until,frames,pose}=scene();
  const family='👨‍👩‍👧‍👦',hand='👋🏽',flag='🇨🇳';
  const name='SophieDreams2026';
  assert.equal(hostName(name+'!'),name);
  assert.deepEqual(labelParts(family+hand+flag),[family,hand,flag]);
  const full='1234567890123'+hand+flag+family;
  assert.equal(labelParts(full).length,16);assert.equal(hostName(full+'!'),full);
  assert.equal(hostName('  e\u0301\u200b  '),'é');
  const split=balanceName(labelParts(full),a=>a.length);assert.equal(split,8);
  g.offer(10,full+'!',{demo:true,rare:false});assert.equal(g.name,full);
  g.offer(1,name,{demo:true});assert.equal(g.queue[0].name,name);
  frames(63);const c=new PaintProbe();g.paint(c,pose);
  assert.deepEqual(c.text,labelParts(full));assert.equal(c.stack.length,0);
  until(()=>g.mist);
  assert.equal(g.q.name,full);assert.equal(g.name,full);assert.equal(g.q.people[0].name,full)
});

test('a direct ×5 or ×10 offer has the same 20% prize threshold',()=>{
  for(const value of [.199,.2])for(const count of [5,10]){
    const {gift:g,steamState:s}=scene(()=>value);
    g.offer(count,'Kai');assert.equal(s.rare,value<.2);
    assert.equal(g.tier,count)
  }
});

test('one prize roll per qualifying round, stable odds and explicit demo overrides',()=>{
  for(const [value,forced,expected] of [[.199,undefined,true],[.20,undefined,false],[.93,true,true],[.01,false,false]]){
    let rolls=0;const {gift:g,pose,frames,steamState:st}=scene(()=>{rolls++;return value});
    g.offer(3,'Luna',{rare:forced});assert.equal(st.rare,false);
    g.offer(1,'Luna');assert.equal(st.rare,false);
    const start=rolls;
    g.offer(1,'Luna');assert.equal(st.rare,expected);
    assert.equal(rolls-start,forced===undefined?1:0);
    const frozen=rolls;
    assert.equal(g.offer(5,'Luna'),'combo');
    assert.equal(g.tier,10);assert.equal(st.rare,expected);
    assert.equal(rolls,frozen,'reaching ×10 does not re-roll a ×5 prize');
    for(let j=0;j<20;j++){frames(4);assert.equal(st.rare,expected)}
    const c=new PaintProbe();
    g.paint(c,pose);assert.equal(!!st.dot,expected);
    const target=st.dot&&{...st.dot};g.paint(c,pose);
    assert.deepEqual(st.dot,target);assert.equal(rolls,frozen);
    if(expected){
      assert(st.dot.x>0&&st.dot.x<405&&st.dot.y>0&&st.dot.y<720);
      assert(g.pop());assert(!g.pop());assert(g.awarded);
      assert.equal(g.hits.filter(x=>x==='prism').length,1)
    }
    g.reset();assert.equal(st.rare,false);assert.equal(st.hit,Infinity);assert(!g.pop())
  }
});

test('all tiers run end to end without gestures, taps, an active tracker or a microphone',()=>{
  for(const tier of [1,3,5,10]){
    const {gift:g,frames,steamState:s}=scene();
    g.offer(tier,'Guest',{rare:false});
    let sawMist=false;
    for(let i=0;i<360&&!g.done;i++){
      frames(1,{quality:0,roll:i%2?.4:-.4});
      if(g.mist)sawMist=true;
      assert.equal(s.voice,null);
    }
    assert(g.done);
    assert.deepEqual(g.hits,['send','land','flow',tier===1?'fall':'timed','done']);
    const [send,land,rise,release,done]=g.events.map(e=>e.at);
    assert.equal(send,0);assert(Math.abs(land-1.9)<dt);
    assert(rise-land>=1&&rise-land<1.14);
    assert(release-rise>=1.07&&release-rise<1.27);
    const tail={1:.89,3:2.48,5:3.72,10:5.94}[tier];
    assert(Math.abs(g.finishDuration-tail)<1e-9);
    assert(done-release>=tail&&done-release<tail+dt+.0001);
    assert.equal(g.q.catchKind,'flow');assert(!g.q.boost);
    assert.equal(g.last.signal,tier===1?'fall':'timed');
    assert.equal(sawMist,tier===10);
    assert.equal(g.q.trace.length,0)
  }
});

test('hands-free lift is not mislabeled as a motion or a voice signature',()=>{
  const {gift:g,frames,steamState:s}=scene();
  g.offer(10,'Guest',{rare:false});frames(85);
  assert.equal(g.phase,'shoulder');assert(!g.q.caught);
  frames(7);assert.equal(g.q.catchKind,'flow');assert(!g.q.boost);
  frames(40);assert(g.q.sent&&!g.mist);assert.equal(g.signature,'timed');
  frames(50);assert(g.mist);assert.equal(g.signal,'timed');
  assert.equal(s.voice,null);assert(!g.hits.includes('motion'))
});

test('the frame crossing the automatic lift counts once toward the gesture hold',()=>{
  const {gift:g,frames,pose}=scene();
  g.offer(5,'Kai',{rare:false});
  frames(89);
  assert(!g.q.caught);
  frames(2,{roll:pose.roll+.28});
  assert.equal(g.q.catchKind,'flow');assert(!g.q.boost,'two short frames must not become three');
  frames(3);assert(!g.q.boost);
  frames(3,{roll:pose.roll+.28});assert.equal(g.q.boost,'tilt');
  const boostAt=g.q.boostAt;
  frames(15,{ly:pose.ly-40});
  assert.equal(g.q.boostAt,boostAt);assert.equal(g.q.boost,'tilt');
  assert.deepEqual(g.hits,['send','land','flow','tilt']);
  frames(20);assert.equal(g.signal,'motion');assert.equal(g.signature,'motion')
});

test('a rare gift awards itself once, even after a fast release or a last-second upgrade',()=>{
  for(const tier of [5,10])for(const mode of ['standard','early-tap','upgrade']){
    const {gift:g,frames,until,steamState:s}=scene(()=>.1);
    g.offer(mode==='upgrade'?3:tier,'Luna',{rare:true});
    if(mode==='early-tap'){
      frames(58);assert(g.tap())
    }
    if(mode==='upgrade'){
      frames(105);assert.equal(g.offer(1,'Luna'),'combo');
      assert.equal(g.offer(1,'Luna'),'combo');
      if(tier===10)assert.equal(g.offer(5,'Luna'),'combo')
    }
    assert(s.rare);
    if(mode!=='standard'){
      until(()=>g.q.sent);
      assert(!g.awarded&&g.rareT<3.27,'exercise an award due after the echo begins')
    }
    until(()=>g.awarded,130);
    assert(s.hit>=3.27&&s.hit<3.27+dt+.0001);
    assert.equal(s.dot,null);assert(!g.pop());
    const hit=s.hit;
    until(()=>g.q.age>=2);
    assert.equal(g.mist,tier===10);
    assert.equal(s.hit,hit);assert(!g.pop());
    assert.equal(g.signature,mode==='early-tap'?'tap':'timed');
    assert(g.q.at-g.q.caughtAt<1.27,'a prize must not extend the primary timeline');
    until(()=>g.done);assert.equal(s.hit,hit);
    g.offer(1,'Jade');assert(!g.awarded&&!s.rare);assert.equal(s.hit,Infinity)
  }
});

test('replaying handwriting keeps the sender, original voice, prize and next delivery intact',()=>{
  const {gift:g,frames,until,steamState:s,pose}=scene();
  g.offer(10,'Luna',{senderId:'A',eventId:1,rare:true});
  g.offer(10,'星月',{senderId:'B',eventId:2,rare:false});
  const waiting=structuredClone(g.queue);
  frames(93,{},.02,true);frames(16,{},.68,true);frames(32,{},.02,true);
  assert.equal(g.signature,'voice');
  until(()=>g.mistAge>=3.4);
  const c=new PaintProbe();g.paint(c,pose);
  const at=g.q.at,trace=s.voice.slice(),hit=s.hit;
  assert(!g.q.seal&&s.board&&g.awarded&&Number.isFinite(hit));
  assert.equal(Reflect.set(g,'name','Sky'),false);
  s.lines=[[[100,220],[110,210],[120,220]]];s.manual=true;
  g.seekMist(.51);g.paint(c,pose);
  assert(g.mist);assert.equal(g.q.at,at);
  until(()=>g.mistAge>=3.4);g.paint(c,pose);
  assert.equal(s.board.name,'Luna');assert.equal(g.hint(),'声音签名 · Luna');
  assert.equal(g.name,'Luna');assert.equal(g.q.people[0].name,'Luna');
  assert.equal(g.senderKey,'id:A');assert.deepEqual(g.queue,waiting);
  assert.equal(g.offer(10,'Luna',{senderId:'A',eventId:1}),'duplicate');
  assert(!g.q.seal);assert.deepEqual(s.voice,trace);assert.equal(s.hit,hit);
  until(()=>g.done);
  assert.deepEqual(g.hits,['send','land','flow','pause','done']);
  assert.deepEqual(g.last,{name:'Luna',count:10,signal:'pause',signature:'voice'});
  until(()=>g.senderKey==='id:B');
  assert.equal(g.name,'星月');assert(!g.awarded&&!s.manual);
  assert.deepEqual(s.lines,[]);assert.equal(s.voice,null);assert.equal(g.queue.length,0)
});

test('back-to-back ×10 gifts isolate names, IDs, voice traces and event logs across the 120 ms gap',()=>{
  const {gift:g,pose,frames,until,steamState:s,giftReceipt,labelParts}=scene();
  const tickets=[
    {name:'Luna',senderId:'A',eventId:1,rare:false},
    {name:'星月',senderId:'B',eventId:2,rare:true},
    {name:'星月',senderId:'C',eventId:3,rare:false}
  ];
  for(const [i,{name,...options}] of tickets.entries()){
    assert.equal(g.offer(10,name,options),i?'queue':'start');
    assert.equal(g.offer(10,name,options),'duplicate')
  }
  let previous;
  for(const [i,{name,senderId,rare}] of tickets.entries()){
    if(i){
      frames(3);assert(g.done);assert.equal(g.q,previous);
      frames(1);assert(!g.done);assert.notEqual(g.q,previous);
      assert(Math.abs(g.clock-(4*dt-.12))<1e-9,'carry only the leftover frame time')
    }
    previous=g.q;
    assert.equal(g.senderKey,'id:'+senderId);
    assert.deepEqual(g.queue.map(r=>r.key),tickets.slice(i+1).map(t=>'id:'+t.senderId));
    assert.equal(g.name,name);assert.equal(g.q.people[0].name,name);
    assert.equal(g.tier,10);assert.equal(s.rare,rare);
    assert.equal(s.board,null);assert.equal(s.voice,null);assert.equal(s.hit,Infinity);
    assert.equal(g.q.trace.length,0);assert(!g.q.seal);assert.equal(g.last,null);
    assert.deepEqual(g.events,[{type:'send',at:0}]);
    const c=new PaintProbe();
    frames(12);giftReceipt(c,{width:32},g);
    assert.deepEqual(c.text,[name,'×10']);c.text.length=0;
    frames(51);g.paint(c,pose);assert.deepEqual(c.text,labelParts(name));
    // The middle account uses the microphone. The next has the same nickname
    // and must receive neither its cadence nor its rainbow.
    if(i===1){
      frames(30,{},.02,true);frames(16,{},.68,true);frames(32,{},.02,true);
      assert(s.voice.some(v=>v>.6));assert.deepEqual(s.voice,g.q.trace)
    }
    until(()=>g.mistAge>=3.4);g.paint(c,pose);
    assert.equal(s.board.name,name);assert(s.fonts.has(name)&&!g.q.seal);
    assert.equal(g.awarded,rare);
    assert.equal(g.hint(),(i===1?'声音签名 · ':'雾镜签名 · ')+name);
    if(i!==1){assert.equal(s.voice,null);assert.equal(g.q.trace.length,0)}
    until(()=>g.done);
    const signal=i===1?'pause':'timed';
    assert.deepEqual(g.hits,['send','land','flow',signal,'done']);
    assert.deepEqual(g.events.map(e=>e.type),g.hits);
    assert.deepEqual(g.last,{name,count:10,signal,signature:i===1?'voice':'timed'});
    assert.equal(g.hint(),'本轮结束')
  }
  g.reset();assert.equal(g.name,'');assert.equal(g.senderKey,'')
});

test('only ×10 fades the echo out before the first condensation',()=>{
  // Record layer entry points, preserving the real drawing routines and timers.
  const {LiveGift,photoPose,layers}=new Function(src+`
    const layers=[],echo=drawReplyWave,glass=steamFinish;
    drawReplyWave=(ctx,...args)=>{if(ctx)layers.push(['echo',ctx.globalAlpha]);return echo(ctx,...args)};
    steamFinish=(ctx,p,q,t,...args)=>{if(t>4.03)layers.push(['glass',t-4]);return glass(ctx,p,q,t,...args)};
    return {LiveGift,photoPose,layers}
  `)();
  for(const tier of [3,5,10]){
    const g=new LiveGift(()=>.6),p=photoPose(),c=new PaintProbe();
    g.offer(tier,'Nova',{rare:false});
    const paintAt=age=>{
      for(let i=0;i<240&&(!g.q.sent||g.q.age<age);i++)g.step(dt,p);
      layers.length=0;g.paint(c,p);
      assert.equal(c.stack.length,0);
      return layers.map(l=>l[0])
    };
    assert.deepEqual(paintAt(.62),['echo']);
    if(tier===10){
      assert(layers[0][1]>0&&layers[0][1]<1);
      assert.deepEqual(paintAt(.95),[]);
      assert.equal(g.rippleGain,0)
    }
    assert.deepEqual(paintAt(1.22),tier===10?['glass']:['echo']);
    assert.deepEqual(paintAt(1.75),tier===10?['glass']:['echo']);
  }
});

test('a solo ×5 plays one surrounding wave instead of a signature, including with a prize',()=>{
  const {LiveGift,photoPose,steamState,waves}=new Function(src+`
    const waves=[],wave=drawReplyWave;
    drawReplyWave=(c,p,notes,reply)=>{
      if(c)waves.push({age:reply.age,around:reply.perimeter,opacity:c.globalAlpha});
      return wave(c,p,notes,reply)
    };
    steamFinish=()=>{throw Error('unexpected mirror for ×5')};
    return {LiveGift,photoPose,steamState,waves}
  `)();
  for(const rare of [false,true]){
    const g=LiveGift.live(),p=photoPose(),c=new PaintProbe();
    waves.length=0;
    g.offer(5,'Luna',{group:true,practice:true,rare});
    for(let j=0;j<180&&!g.done;j++){
      g.step(dt,p);assert(!g.mist&&!g.canSign);
      if(g.q.sent)g.paint(c,p);
    }
    assert(g.done&&!g.ensemble);assert.equal(g.awarded,rare);
    assert.equal(steamState.board,null);assert(!g.q.seal);
    assert.equal(c.stack.length,0);
    assert(waves.some(v=>v.opacity>.9&&v.age>.6));
    assert(waves.at(-1).opacity<.2);
    assert(waves.every((v,i)=>v.around&&(!i||v.age>waves[i-1].age)))
  }
});

test('calibration before arrival accepts a tilt that starts just before landing',()=>{
 const {gift:g,frames}=scene();g.offer(5,'Jia',{rare:false});
 frames(49);frames(7,{roll:.24});assert(!g.q.caught);
 frames(4,{roll:.24});assert.equal(g.q.catchKind,'tilt')
});
test('a fixed preview never forces the next queued user',()=>{
 const {gift:g,until,steamState:s}=scene(()=>.56);
 g.offer(5,'Luna',{fixed:true,demo:true,rare:true});assert(g.fixed&&s.rare);
 g.offer(5,'Jia',{demo:true});until(()=>g.name==='Jia');
 assert(!g.fixed&&!s.rare);assert.equal(g.signal,'')
});
test('a late tap never resets a rising bubble or skips the echo transition',()=>{
 const {gift:g,frames}=scene();g.offer(5,'Alex',{rare:false});frames(99);
 const at=g.q.caughtAt;
 assert.equal(g.q.catchKind,'flow');assert(!g.tap());assert(!g.q.sent);
 frames(20);assert(!g.tap());assert(!g.q.sent);
 frames(11);assert(!g.tap());assert(g.q.sent&&!g.mist);
 assert.equal(g.q.caughtAt,at);assert.equal(g.signal,'timed');
 assert(!g.hits.includes('tap'))
});

test('silence, sustained background and clipped audio cannot forge a signature or block the mirror',()=>{
  for(const volume of [0,.77,1]){
    const {gift:g,frames,steamState:s}=scene();
    g.offer(10,'安',{rare:false});
    let sawMist=false;
    for(let i=0;i<360&&!g.done;i++){
      frames(1,{},volume,true);
      sawMist||=g.mist;assert.equal(s.voice,null);
    }
    assert(g.done&&sawMist);assert.equal(g.signal,'timed');
    assert.equal(g.signature,'timed');assert.equal(g.q.trace.length,0);
    assert(!g.tap());assert(!g.catch('shoulder'))
  }
});

test('disconnecting a microphone cannot complete a sentence or fabricate a motion',()=>{
  const {gift:g,frames,steamState:s}=scene();
  g.offer(10,'Ai',{rare:false});frames(92,{},.01,true);assert.equal(g.q.catchKind,'flow');
  frames(18,{},.75,true);assert(g.q.ready);
  frames(1);assert(!g.q.sent);assert.equal(s.voice,null);assert.equal(g.q.trace.length,0);
  frames(70);assert(g.mist);assert.equal(g.signature,'timed');assert.equal(s.voice,null);
  assert(!g.hits.some(e=>['pause','dip','sustain','motion','shoulder','tilt'].includes(e)))
});

test('sample playback rises automatically but never invents camera or demo input',()=>{
  const {gift:g,frames,steamState:s}=scene();
  g.offer(10,'Neo',{practice:true,demo:true,rare:false});
  frames(60);frames(65,{roll:.35});
  assert(g.practice&&!g.demo);assert.equal(g.q.catchKind,'flow');assert(!g.q.boost);
  assert(!g.tap());frames(61);assert(g.mist);
  assert.equal(g.signature,'timed');assert.equal(s.voice,null);assert.equal(g.q.trace.length,0);
  g.reset();g.offer(10,'Neo',{demo:true,rare:false});frames(175);
  assert(g.mist);assert.equal(g.q.catchKind,'demo');assert.equal(g.signature,'demo');
  assert.equal(s.voice,null);assert(g.q.trace.length>10)
});

test('late input cannot interrupt the mirror or steal a queued reply',()=>{
  const {gift:g,frames,until}=scene();
  g.offer(10,'Mira',{rare:false});g.offer(3,'Jia',{practice:true});
  frames(220);frames(3,{roll:.28});
  assert.equal(g.q.catchKind,'flow');assert(!g.q.boost);assert.equal(g.signal,'timed');
  assert(!g.tap());assert(!g.catch('tap'));assert(g.mist);
  until(()=>g.name==='Jia');assert(!g.q.caught&&g.practice);assert.equal(g.signature,'')
});

test('signed intent, independent shoulder confidence and fresh samples reject false catches',()=>{
  const {gift:g,pose,frames}=scene();
  g.offer(5,'Mei',{rare:false});frames(63);
  for(let i=0;i<12;i++)frames(1,{roll:i%2?.24:-.24});
  frames(5,{cy:pose.cy+28});assert(!g.q.caught,'nodding did not lift a shoulder');
  frames(5,{ly:pose.ly-34,leftQuality:.15});assert(!g.q.caught);
  frames(6,{ly:pose.ly-34,leftQuality:.85});
  assert.equal(g.q.catchKind,'flow');assert(!g.q.boost,'reacquisition must rebase');
  frames(6,{ly:pose.ly-34,roll:.26,sampleId:42});assert(!g.q.boost,'a stale pose is not a hold');
  frames(1,{ly:pose.ly-34,roll:.26,sampleId:43});assert.equal(g.q.boost,'tilt');
  assert.deepEqual(g.hits,['send','land','flow','tilt'])
});

test('a tilt takes precedence over rotated shoulders, and a true shrug still works',()=>{
  const {gift:g,pose,frames}=scene();
  g.offer(5,'Mei');frames(66);
  frames(5,{ly:pose.ly-28,sy:pose.sy+28,roll:.21});assert.equal(g.q.catchKind,'tilt');
  g.reset();g.offer(5,'Mei');frames(66);
  frames(5,{ly:pose.ly-26,sy:pose.sy-26});assert.equal(g.q.catchKind,'shoulder');
  frames(48);assert.equal(g.signature,'motion')
});

test('overflow is conserved, duplicate IDs are idempotent and equal labels may have different senders',()=>{
  const {gift:g,until}=scene();
  const opt=(eventId,senderId='A')=>({demo:true,rare:false,eventId,senderId});
  assert.equal(g.offer(3,'Nina',opt('a')),'start');
  assert.equal(g.offer(10,'Nina',opt('b')),'combo');
  assert.deepEqual([g.count,...g.queue.map(r=>r.count)],[10,3]);
  assert.equal(g.offer(10,'Nina',opt('b')),'duplicate');
  assert.equal(g.offer(10,'Nina',opt('c')),'queue');
  assert.equal(g.offer(3,'Nina',opt('d','B')),'queue');
  assert.deepEqual([g.count,...g.queue.map(r=>r.count)],[10,10,3,3]);
  assert.deepEqual(g.queue.map(item=>item.key),['id:A','id:A','id:B']);
  until(()=>g.queue.length===2);
  assert.equal(g.count,10);assert.equal(g.q.combo,10);
  assert.equal(g.offer(3,'Nina',opt('a')),'duplicate');
  assert.equal(g.queue.length,2)
});

test('two ×5 deliveries by one account earn a solo ×10, then fill each queued round up to ten',()=>{
  const {gift:g,until,frames,pose,giftReceipt}=scene();
  const send=eventId=>g.offer(5,'Luna',{group:true,senderId:'one',eventId,rare:false});
  assert.equal(send(1),'start');frames(6);
  assert.equal(send(2),'combo');assert.equal(send(2),'duplicate');
  const c=new PaintProbe();giftReceipt(c,{width:32},g,pose);
  assert.deepEqual(c.text,['Luna','×10']);
  assert.equal(g.q.shared.length,1);assert(g.canSign&&!g.ensemble);
  for(let i=3;i<=5;i++)assert.equal(send(i),'queue');
  assert.deepEqual(g.queue.map(r=>r.count),[10,5]);
  until(()=>g.mist);until(()=>g.queue.length===1);
  assert.equal(g.q.shared[0].count,10);assert(g.canSign);
  until(()=>g.queue.length===0);
  assert.equal(g.q.shared[0].count,5);assert(!g.canSign)
});

test('a full queue atomically rejects an overflowing combo and permits a later retry',()=>{
  const {gift:g,until}=scene();
  g.offer(3,'Nina',{demo:true});
  for(let j=0;j<6;j++)g.offer(3,'Q'+j,{demo:true});
  const ticket={demo:true,eventId:'retry'};
  assert.equal(g.offer(10,'Nina',ticket),'full');
  assert.equal(g.count,3);assert.equal(g.queue.length,6);
  assert.equal(g.offer(10,'Q5',ticket),'full');assert.equal(g.queue.at(-1).count,3);
  until(()=>g.name==='Q0');
  assert.equal(g.offer(10,'Nina',ticket),'queue');assert.equal(g.queue.at(-1).count,10);
  assert.equal(g.offer(10,'Nina',ticket),'duplicate')
});

test('voice cadence changes the beads along the letters without adding a stroke for a prism',()=>{
  function draw(durations,prism){
    const {gift:g,frames,pose,steamState:s}=scene();
    g.offer(10,'Luna',{rare:prism});frames(68,{},.01,true);
    const c=new PaintProbe();
    if(prism){g.paint(c,pose);assert(g.pop())}else assert(g.tap());
    frames(5,{},.01,true);
    for(const [n,level] of durations)frames(n,{},level,true);
    frames(9,{},.01,true);
    const atPause=g.q.trace.slice();
    frames(120,{},.7,true);
    assert.equal(g.signal,'pause');assert.equal(g.signature,'voice');
    assert.deepEqual(s.voice,atPause);assert(g.mist);
    const radii=[];
    s.layer=new PaintProbe(810,1440);
    s.layer.arc=(x,y,r)=>{if(x===0&&y===0)radii.push(r)};
    g.paint(c,pose);assert.equal(c.stack.length,0);
    assert(!g.q.seal);assert.equal(s.board.name,'Luna');
    assert(radii.length>0&&radii.every(Number.isFinite));
    return radii
  }
  const a=[[14,.73],[4,.02],[10,.41]];
  const b=[[8,.41],[4,.02],[16,.73]];
  const ordinary=draw(a,false);
  assert.deepEqual(draw(a,true),ordinary);
  assert.notDeepEqual(draw(b,false),ordinary)
});

test('a rotating body can lead the eyes by two samples without being called a shrug',()=>{
 const {gift:g,pose,frames}=scene();
 g.offer(5,'Miu');frames(65);
 for(let i=0;i<3;i++)frames(3,{ly:pose.ly-27,sy:pose.sy+26,roll:pose.roll+.066+i*.031,sampleId:i+1});
 assert(!g.q.caught);
 frames(3,{ly:pose.ly-29,sy:pose.sy+27,roll:.23,sampleId:4});
 frames(3,{ly:pose.ly-30,sy:pose.sy+28,roll:.25,sampleId:5});
 assert.equal(g.q.catchKind,'tilt');
 g.reset();g.offer(5,'Mei');frames(65);
 for(let i=0;i<4;i++)frames(3,{ly:pose.ly-32,roll:pose.roll+.01,sampleId:i});
 assert.equal(g.q.catchKind,'shoulder');
});

test('identical camera pixels disallow head and shoulder drift until there is movement',()=>{
 const {gift:g,pose,frames}=scene();
 g.offer(5,'Mei');frames(65);
 for(let i=0;i<12;i++)frames(3,{ly:pose.ly-41,roll:pose.roll+.33,moving:[false,false,false],sampleId:i});
 assert.equal(g.q.catchKind,'flow');assert(!g.q.boost);
 for(let i=0;i<6;i++)frames(3,{ly:pose.ly-41,roll:pose.roll-.28,moving:[true,false,false],sampleId:i+12});
 assert.equal(g.q.boost,'tilt');assert.equal(g.hits.filter(type=>type==='tilt').length,1)
});

test('real-time single, simultaneous and staggered gifts have a bounded visible duration at 15–60 fps',()=>{
 const api=engine(),pose=api.photoPose(),names=['Luna','星月','Noah'];
 for(const hz of [15,24,30,60])for(const times of [[0],[0,0,0],[0,2.16,4.32],Array(10).fill(0)]){
   const g=api.LiveGift.live(()=>.75),dt=1/hz;
   let next=0;
   for(let n=0;n<8*hz&&!g.done;n++){
     while(next<times.length&&n/hz>=times[next]){
       const i=next++,ticket={eventId:i,senderId:i,group:true,sharedSlots:times.length,practice:true,lastArrival:times.at(-1)};
       const before=g.clock;
       assert.equal(g.offer(5,names[i]||'viewer'+i,ticket),i?'join':'start');
       assert.equal(g.q.shared.at(-1).name,names[i]||'viewer'+i);
       assert.equal(g.q.shared.at(-1).arrivedAt,before);
       assert.equal(g.offer(5,names[i]||'viewer'+i,ticket),'duplicate');
       assert.equal(g.clock,before);assert.equal(g.queue.length,0)
     }
     g.step(dt,pose);
     if(g.elapsed<=1.5)assert.equal(g.phase,'arrive');
     if(g.elapsed>1.6&&g.elapsed<2.1)assert.equal(g.phase,'shoulder');
     assert(!g.mist&&!g.canSign);
     assert.equal(g.crowded,next>3)
   }
   assert(g.done);assert.equal(next,times.length);
   assert.equal(g.ensemble,next>1);assert.equal(g.q.shared.length,next);
   assert(g.q.shared.every(person=>person.count===5));
   const finishes=g.events.filter(e=>e.type==='done');
   assert.equal(finishes.length,1);
   assert.equal(g.events.filter(e=>e.type==='join').length,times.length-1);
   assert.equal(g.events.filter(e=>e.type==='send').length,1);
   const msg=hz+' Hz '+times+' elapsed '+g.elapsed;
   if(times.length===1)assert(Math.abs(g.elapsed-4.7)<.15,msg);
   else{
     const target=times.at(-1)>0?6.6:6;
     assert(g.elapsed>=target-1e-8&&g.elapsed<=target+2*dt+1e-8,msg);
     assert(g.elapsed-g.q.shared.at(-1).received>=2.28-1e-8,msg)
   }
 }
});
test('each client has its own immediate receipt and a single shared clock',()=>{
 const api=engine(),g=api.LiveGift.live(()=>.75),pose=api.photoPose();
 const send=i=>g.offer(5,i<3?'Luna':'Guest'+i,{eventId:i,group:true,senderId:i,practice:true});
 for(let i=1;i<=10;i++){
   assert.equal(send(i),i===1?'start':'join');
   assert.equal(send(i),'duplicate');
   assert.equal(g.q.shared.at(-1).received,0);
   assert.equal(g.queue.length,0)
 }
 const ids=g.q.shared.map(person=>person.key);
 assert.equal(new Set(ids).size,10);
 assert.equal(g.q.shared.reduce((n,person)=>n+person.count,0),50);
 const before=g.q,head=g.senderKey,events=g.events.slice();
 for(let i=0;i<10;i++){
    assert(g.viewAs(ids[i]));
    assert.equal(g.name,i<2?'Luna':'Guest'+(i+1));
    assert.equal(g.q,before);assert.equal(g.clock,0);assert.equal(g.senderKey,head);
    const c=new PaintProbe();
    api.giftReceipt(c,{width:32},g,pose);
    assert.deepEqual(c.text,[g.name,'×5'])
 }
 assert.deepEqual(g.events,events);
 assert.equal(g.viewAs('unknown'),false);
 assert.equal(g.viewer.key,'id:10');
 for(let i=0;i<135;i++)g.step(1/30,pose);
 assert(g.active&&g.q.sent&&!g.mist);
 const phase=[g.elapsed,g.clock,g.q.age,g.phase];
 assert(g.viewAs('id:2'));assert.deepEqual([g.elapsed,g.clock,g.q.age,g.phase],phase);
 assert.deepEqual(g.q.shared.map(x=>x.key),ids);
 assert.equal(send(11),'queue');assert.equal(send(11),'duplicate');
 assert.equal(g.queue.length,1);assert.equal(g.queue[0].key,'id:11')
});
test('the fourth guest enables client switching without resetting a live round',()=>{
 const api=engine(),g=api.LiveGift.live(()=>.75),pose=api.photoPose();
 const join=i=>g.offer(5,'Guest'+i,{eventId:i,senderId:i,group:true,practice:true});
 for(let i=1;i<=3;i++)join(i);
 for(let j=0;j<48;j++)g.step(1/30,pose);
 assert.equal(g.crowded,false);
 const water=g.water,at=g.clock;
 for(let i=4;i<=10;i++)assert.equal(join(i),'join');
 assert(g.crowded);assert.equal(g.water,water);assert.equal(g.clock,at);assert.equal(g.phase,'shoulder');
 assert.equal(g.q.shared.at(-1).received,g.elapsed);assert.equal(g.queue.length,0);
 for(let j=0;j<180;j++)g.step(1/30,pose);
 assert(g.done);assert.equal(g.events.filter(e=>e.type==='done').length,1)
});

const roomNames=['Luna','星月','Noah','Kai','晴天','Ivy','Leo','泡芙','Yuki','小满'];

// Check the actual names printed inside the bubbles, not the receipt list.
// A name counts as seen only when its text is painted with visible opacity.
function roomScene(){
  const {LiveGift,ensembleScene,photoPose,steamState,draws}=new Function(src+`
    const draws=[],bubble=chorusPearl;
    chorusPearl=(c,person,point,sec,energy,personal)=>{
      const before=c.text.length;
      bubble(c,person,point,sec,energy,personal);
      if(c.text.slice(before).join('')===person.name)
        draws.push({key:person.key,name:person.name,personal:!!personal});
    };
    steamFinish=()=>{throw Error('unexpected shared mirror')};
    function chorusWave(){throw Error('unexpected horizontal waveform')}
    return {LiveGift,ensembleScene,photoPose,steamState,draws}
  `)();
  const g=LiveGift.live(()=>.81),pose=photoPose(),c=new PaintProbe();
  c.fillText=function(name){if(this.globalAlpha>.01)this.text.push(name)};
  const draw=role=>{
    const clock=[g.clock,g.elapsed,g.q.age,g.q.focusKey];
    draws.length=c.text.length=0;
    ensembleScene(c,pose,g,role);
    assert.equal(c.stack.length,0);assert.equal(c.globalAlpha,1);
    assert.deepEqual([g.clock,g.elapsed,g.q.age,g.q.focusKey],clock);
    assert(!g.mist&&!g.canSign&&!g.q.seal);assert.equal(steamState.board,null);
    assert(draws.length<=4,role+' exceeds four names at '+g.elapsed);
    assert.equal(new Set(draws.map(d=>d.key)).size,draws.length);
    for(const d of draws)assert.equal(d.personal,role==='sender'&&d.key===g.q.focusKey);
    return draws.slice()
  };
  return {g,pose,draw}
}

test('the sending client highlights its own bubble on the first frame, even for equal nicknames',()=>{
  const {g,draw}=roomScene();
  const names=roomNames.slice();names[1]=names[0];
  for(const [i,name] of names.entries()){
    assert.equal(g.offer(5,name,{group:true,eventId:i,senderId:i,practice:true}),i?'join':'start')
  }
  const host=draw('host'),audience=draw('audience');
  assert(host.length&&audience.length);
  for(const [i,name] of names.entries()){
    const key='id:'+i;
    assert(g.viewAs(key));
    assert.deepEqual(draw('sender').filter(d=>d.personal),[{key,name,personal:true}]);
    assert.deepEqual(draw('host'),host);assert.deepEqual(draw('audience'),audience)
  }
  assert.equal(g.elapsed,0);assert.equal(g.events.length,10)
});

test('each perspective shows all ten names in waves of at most four without mirror lettering',()=>{
  const {g,draw,pose}=roomScene(),roles=['host','sender','audience'];
  const seen=roles.map(()=>new Set()),hz=20;
  for(const [i,name] of roomNames.entries())g.offer(5,name,{group:true,eventId:i,senderId:i,practice:true});
  assert(g.viewAs('id:9'));
  for(let frame=0;frame<7*hz&&!g.done;frame++){
    for(const [j,role] of roles.entries()){
      const active=draw(role);
      if([17,58,95].includes(frame))assert.equal(active.length,4,role+' at '+frame/hz+'s');
      for(const {name} of active)seen[j].add(name)
    }
    g.step(1/hz,pose)
  }
  assert(g.done);
  for(const [j,role] of roles.entries())assert.deepEqual(seen[j],new Set(roomNames),role)
});

test('three simultaneous or staggered ×5 tickets show only arrived names and no signatures',()=>{
  for(const times of [[0,0,0],[0,2.16,4.32]]){
    const {g,draw,pose}=roomScene(),seen=new Set();
    let next=0;
    for(let frame=0;frame<240&&!g.done;frame++){
      while(next<times.length&&frame*dt>=times[next]){
        const i=next++;
        g.offer(5,roomNames[i],{group:true,eventId:i,senderId:i,practice:true,sharedSlots:3,lastArrival:times.at(-1)})
      }
      for(const {name} of draw('audience')){
        assert(roomNames.slice(0,next).includes(name));seen.add(name)
      }
      g.step(dt,pose)
    }
    assert(g.done);assert.deepEqual(seen,new Set(roomNames.slice(0,3)))
  }
});

test('the group bubble keeps its path outside the sample face and reaches the shoulder before release',()=>{
 const {LiveGift,photoPose,ensembleHero}=new Function(src+';return {LiveGift,photoPose,ensembleHero}')();
 const p=photoPose(),g=LiveGift.live();
 for(let i=0;i<10;i++)g.offer(5,'A'+i,{group:true,eventId:i,senderId:i,practice:true});
 let first=0,atRest=0;
 for(let j=0;j<89;j++){
   const {x,y,r}=ensembleHero(p,g);
   if(!j)first=y;
   if(j===46)atRest=y;
   assert(Math.hypot((x-p.cx)/(p.rx*.85+r),(y-p.cy)/(p.ry*.85+r))>.985,'face clearance at '+j);
   g.step(1/30,p);
 }
 assert(atRest>first+190);assert(ensembleHero(p,g).y<atRest-100)
});
