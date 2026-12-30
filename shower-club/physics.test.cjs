'use strict';
// Simulated, repeatable tracker coordinates. No camera, network or canvas
// backend is needed. Exercise the renderer source without a second model.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');
const api=()=>new Function(src+`;return {
  LiveGift,DotShower,Side,photoPose,silkPath,LAND_AT,lettering,chorusLayout,waterInk,fallLines,
  label(g,p){airClock=g.clock;return g.water.foam.layout(p).find(s=>s.label)}
}`)();

test('a bubble crests above the sleeve, touches at the catch gate and rebounds on either side',()=>{
  const {photoPose,silkPath,LAND_AT}=api(),p=photoPose();
  for(const side of [-1,1]){
    const at=t=>silkPath(p,t,side);
    const land=at(LAND_AT),contact=land.contact;
    const d=Math.hypot(land.x-contact.x,land.y-contact.y);
    assert(Math.abs(d-land.r)<.001,'the bottom of the film meets the slope');
    assert(at(LAND_AT-.35).y<land.y-15);
    assert(at(LAND_AT+.06).squash>.11);
    assert(at(LAND_AT+.20).squash<0);
    assert(at(LAND_AT+.20).y<land.y-4);
    assert(Math.abs(at(LAND_AT+.6).squash)<.003);
    const raised={...p,[side<0?'ly':'sy']:(side<0?p.ly:p.sy)-32};
    assert(Math.abs(silkPath(raised,LAND_AT,side).y-land.y+32)<.001);
  }
});

test('four bubbles drift independently and preserve their clearance through name changes',()=>{
  const {LiveGift,photoPose,chorusLayout}=api(),p=photoPose();
  for(const count of [4,10]){
    const g=LiveGift.live(()=>.75);
    for(let i=0;i<count;i++)g.offer(5,'u'+i,{group:true,senderId:i,eventId:i,practice:true});
    g.viewAs(g.q.shared.at(-1).key);
    const views=['host','sender','audience'].map(role=>({role,prev:new Map(),level:[0,0],full:0}));
    for(let frame=0;frame<180;frame++){
      for(const v of views){
        const notes=chorusLayout(p,g,v.role),at=v.role+' at '+frame;
        for(const [i,b] of notes.entries()){
          const old=v.prev.get(b.person.key);
          if(old)assert(Math.hypot(b.x-old.x,b.y-old.y)<13,'abrupt move '+at);
          v.prev.set(b.person.key,b);
          for(const a of notes.slice(0,i)){
            const gap=Math.hypot(b.x-a.x,b.y-a.y)-1.08*(b.r+a.r);
            assert(gap>30,'crowded films '+at);
          }
        }
        if(notes.length===4&&notes.every(b=>b.a>.5)){
          v.full++;
          const byLane=notes.sort((a,b)=>a.lane-b.lane);
          for(const j of [0,1]){
            if(Math.abs(byLane[2*j].y-byLane[2*j+1].y)<15)v.level[j]++;
          }
        }
      }
      g.step(1/30,p);
    }
    for(const v of views){
      assert.equal(v.prev.size,count);
      assert(v.full>60);
      for(const n of v.level)assert(n<v.full*.25,'prolonged alignment in '+v.role);
    }
  }
});

test('contact, rolling and free drops clear the raised crown without lifting the sleeves',()=>{
  const {DotShower,Side,photoPose}=api(),base=photoPose(),water=new DotShower();
  let contacts=0,sliding=0;
  for(let i=0;i<100;i++){
    const scale=1.37+.05*Math.sin(i*.09);
    const p={...base,crown:Array(17).fill(scale)};
    for(const side of [-1,1]){
      assert.deepEqual(new Side(p,side).at(.63),new Side(base,side).at(.63));
      assert.equal(new Side(p,side).arc(0).y,p.cy-p.ry*scale);
    }
    water.step(1/30,p);
    for(const b of water.particles){
      const u=Math.abs((b.x-p.cx)/p.rx);
      if(u>.73||b.y>=p.cy)continue;
      assert(b.y<=p.cy-scale*p.ry*Math.sqrt(1-u*u)+1,'drop entered the forehead');
      if(b.mode===1)contacts++;
      if(b.mode===2)sliding++;
    }
  }
  assert(contacts>100&&sliding>100);
});

test('the resting name springs up and ripples without a tap; a tilt sends it higher',()=>{
  const {LiveGift,photoPose,label}=api(),p=photoPose();
  const heights=[];
  for(const tilt of [false,true]){
    const g=new LiveGift(()=>.74);
    g.offer(5,'Luna',{rare:false});
    const step=(n,pose=p)=>{for(let i=0;i<n;i++)g.step(1/30,pose)};
    step(76);
    const resting=label(g,p);
    assert.equal(resting.rebound,-1);
    if(tilt)step(3,{...p,roll:p.roll+.29});
    else step(14);
    assert.equal(g.q.catchKind,tilt?'tilt':'flow');
    assert.equal(g.q.air,0);
    step(10);
    const released=label(g,p);
    assert(released.rebound>.32&&released.rebound<.35);
    assert(released.y<resting.y-12);
    assert(released.x+released.r<p.cx-.89*p.rx);
    assert(released.x-released.r>37.5);
    heights.push(resting.y-released.y);
  }
  assert(heights[1]>heights[0]+15,'equal time since lift, same pose and sender')
});

test('a post-lift shoulder boost raises the same bubble without moving the launch clock',()=>{
  const {LiveGift,photoPose,label}=api(),p=photoPose();
  const samples=[];
  for(const boost of [false,true]){
    const g=new LiveGift(()=>.72);
    g.offer(5,'Luna',{rare:false});
    for(let i=1;i<=96;i++)g.step(1/30,p);
    const first=label(g,p),start=g.q.caughtAt;
    assert.equal(g.q.catchKind,'flow');
    for(let i=0;i<13;i++){
      // Raise the opposite shoulder so the label's own support is identical.
      g.step(1/30,boost&&i<3?{...p,sy:p.sy-30}:p);
      const current=label(g,p);
      assert(current&&current.r>18&&current.glyphSize>18);
      assert((current.x-p.cx)*(first.x-p.cx)>0);
    }
    assert.equal(g.q.caughtAt,start);assert.equal(g.q.catchKind,'flow');
    if(boost)assert.equal(g.q.boost,'shoulder');else assert(!g.q.boost);
    samples.push(label(g,p))
  }
  assert(samples[1].y<samples[0].y-15);
  assert(samples[1].rebound>.32&&samples[1].rebound<.35);
  assert(samples[0].rebound>.54)
});

test('beads roll down the moving sleeve, leave along its tangent and vacate their bins',()=>{
  const {DotShower,Side,photoPose}=api(),p=photoPose();
  const rain=new DotShower();
  const b={side:-1,mode:4,bin:11,u:.34,lift:1,h:1,delay:0,r:1,seed:.5,
    x:p.lx,y:p.ly,age:0,seconds:0,angle:0,shake:0};
  rain.particles.push(b);rain.bins[0][11]=1;
  rain.advance(1/120,p,false);
  assert.equal(b.mode,7);assert.equal(rain.bins[0][11],0);
  for(let j=1;j<=150&&b.mode===7;j++){
    const u=b.u;
    const moved={...p,ly:p.ly-20*Math.sin(j/19)};
    rain.advance(1/120,moved,false);
    assert(b.u>u);
    const pos=new Side(moved,-1).at(b.u,b.h);
    assert(Math.abs(b.x-pos.x)+Math.abs(b.y-pos.y)<.001);
  }
  assert.equal(b.mode,5);assert(b.vx<0&&b.vy>0);
  for(let j=0;j<100;j++)rain.advance(1/120,p,false);
  assert.equal(rain.particles.length,0)
});

test('the exposure snapshot stops the hidden rain simulation without freezing the gift clock',()=>{
  const {LiveGift,photoPose}=api(),p=photoPose(),g=new LiveGift(()=>.93);
  g.offer(10,'Luna',{demo:true,rare:false});
  for(let i=0;i<144&&!g.q.sent;i++)g.step(1/30,p);
  const water=g.water,initial=water.clock;
  assert(water.flight.sheet.length>0);
  for(let i=0;i<30;i++)g.step(1/30,p);
  assert.equal(water.clock,initial);
  assert(g.q.age>.97&&!g.mist&&g.mistAge>0&&g.mistAge<.1);
  for(let i=0;i<18;i++)g.step(1/30,p);
  assert.equal(water.clock,initial);
  assert(g.mist&&g.mistAge>.6)
});

test('nickname metrics are reused on the same surface and reset when the sender changes',()=>{
  const {lettering}=api();
  let calls=0;
  const noop=()=>{},ctx=new Proxy({
    measureText(){calls++;return {width:11}},
    createLinearGradient(){return {addColorStop:noop}}
  },{
    get(target,key){return key in target?target[key]:noop}
  });
  const name={x:100,y:370,glyphSize:29,phase:2,voice:.4};
  lettering(ctx,name,'LongBubbleName16');
  const first=calls;
  assert(first>0);
  lettering(ctx,name,'LongBubbleName16');assert.equal(calls,first);
  lettering(ctx,name,'星月');assert(calls>first);
});

test('gift film has a translucent core, cyan rim, pink reflection and a clear exterior',()=>{
  const {giftPlate}=new Function(src+';return {giftPlate}')();
  class Surface{
    getContext(){return this}
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}}
    putImageData(data){this.pixels=data.data}
  }
  const c={canvas:new Surface()},plate=giftPlate(c,false);
  const sample=(x,y)=>{
    const pos=t=>Math.floor((.5+t/2.28)*plate.width);
    const offset=(pos(x)+pos(y)*plate.width)*4;
    return plate.pixels.subarray(offset,offset+4)
  };
  const core=sample(0,0),cyan=sample(-.9,0),pink=sample(.64,.59);
  assert(core[3]>0&&core[3]<150);
  assert(cyan[1]>cyan[0]+60&&cyan[2]>cyan[0]+60);
  assert(pink[0]>pink[1]+45&&pink[2]>pink[1]+35);
  assert(cyan[3]>core[3]&&pink[3]>core[3]);
  assert.equal(sample(-1,-1)[3],0);
  assert.equal(giftPlate(c,false),plate)
});

test('five rounded capsules under the name retain their silhouette and react to volume',()=>{
  const {giftMeter}=new Function(src+';return {giftMeter}')();
  const trace=voice=>{
    let from,to;
    const heights=[],pearl={addColorStop(){}};
    const ctx=new Proxy({
      createLinearGradient(){return pearl},
      moveTo(x,y){from=y},lineTo(x,y){to=y},
      stroke(){if(this.strokeStyle===pearl)heights.push(to-from)}
    },{get:(obj,key)=>obj[key]??(()=>{})});
    giftMeter(ctx,{phase:.74,voice},11,false);
    assert.equal(ctx.lineCap,'round');
    assert.equal(heights.length,5);
    assert(heights[0]<heights[1]&&heights[1]<heights[2]&&heights[2]>heights[3]&&heights[3]>heights[4]);
    return heights
  };
  const quiet=trace(0),loud=trace(1);
  assert(loud.every((v,i)=>v>quiet[i]))
});

// Optional A/B microbenchmark. Supply a previous water.js explicitly.
// WATER_BASELINE=../v15-live/water.js node --test physics.test.cjs
// This reports CPU time for 180 simulation steps only, never device FPS.
if(process.env.WATER_BASELINE)test('compare water solvers on identical replay input',()=>{
  const fs=require('node:fs');
  const current=fs.readFileSync('water.js','utf8');
  const prior=fs.readFileSync(process.env.WATER_BASELINE,'utf8');
  assert(src.includes(current));
  const create=source=>new Function(source+';return {DotShower,photoPose}')();
  const runners=[create(src.replace(current,()=>prior)),create(src)];
  const poses=Array.from({length:180},(_,i)=>{
    const p=runners[1].photoPose(),dx=12*Math.sin(i/30);
    p.cx+=dx;p.lx+=dx;p.sx+=dx;p.ly-=14*Math.sin(i/15);
    return p
  });
  function run({DotShower,photoPose},mirror){
    const water=new DotShower();
    water.foam.resetClock(photoPose());
    const q=water.foam.reply={combo:mirror?5:3,people:[{}],caught:false,trace:[],sent:false,kind:'demo-release'};
    const started=performance.now();
    for(let i=0;i<180;i++){
      q.caught=i>=42;q.sent=i>=96;
      q.trace[0]=.4+.4*Math.sin(i/6);
      water.step(1/30,poses[i],true,.75);
    }
    return performance.now()-started
  }
  for(const mirror of [false,true]){
    const values=[[],[]];
    for(let round=0;round<11;round++){
      for(let j=0;j<2;j++){
        const which=(round+j)%2,ms=run(runners[which],mirror);
        if(round>=2)values[which].push(ms)
      }
    }
    const [baselineMs,currentMs]=values.map(arr=>+arr.sort((a,b)=>a-b)[4].toFixed(2));
    console.log({mode:mirror?'snapshot after 96 frames':'continuous rain',frames:180,baselineMs,currentMs})
  }
});


test('the light wall on one side does not tint the opposite shadow',()=>{
  const {waterInk,photoPose}=api(),p=photoPose();
  const c={createLinearGradient:()=>({addColorStop(){}})};
  const left=p.cx-p.rx,right=p.cx+p.rx;
  const dark=waterInk(c,p);
  assert.equal(dark.light,0);
  const mixed=waterInk(c,{...p,light:[1,0,0]});
  assert(mixed.at(left)>.8);
  assert.equal(mixed.at(right),0);
  const top=waterInk(c,{...p,light:[0,1,0]});
  assert.equal(top.at(p.cx),1);
});

test('water glints use simulation time, preserve drop physics and stay fine on white',()=>{
  const {photoPose,DotShower,fallLines}=api(),p={...photoPose(),light:[1,1,1]};
  const water=new DotShower();
  for(let i=0;i<200;i++)water.advance(1/120,p,true);
  const original=structuredClone(water.particles);
  const widths=[],noop=()=>{},gradient=()=>({addColorStop:noop});
  const c={createLinearGradient:gradient,createRadialGradient:gradient,globalAlpha:1,
    stroke(){widths.push(this.lineWidth)}};
  for(const key of ['beginPath','moveTo','lineTo','save','restore','fill','arc','translate',
    'scale','rotate','fillRect','bezierCurveTo','closePath'])c[key]=noop;
  function sample(){
    c.globalAlpha=1;
    fallLines(c,p,water,[],1);
    return water.glints.slice()
  }
  const a=sample();
  assert(a.length>0&&a.every(Number.isFinite));
  assert.deepEqual(sample(),a);
  water.clock+=.32;
  assert.notDeepEqual(sample(),a);
  assert.deepEqual(water.particles,original);
  assert(widths.length&&widths.every(w=>w>0&&w<2));
});
