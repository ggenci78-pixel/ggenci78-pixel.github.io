'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');
const {LiveGift,photoPose,ensembleHero}=new Function(src+';return {LiveGift,photoPose,ensembleHero}')();
function play(n,hz,condition){
 const g=LiveGift.live(()=>.8),p=photoPose(),stamps={};
 g.offer(n,'Luna',{group:true,direct:true,rare:false});
 for(let i=0;i<7*hz&&!g.done;i++){
   const t=i/hz,loud=condition==='voice'&&t>1.62&&t<2.36;
   const pose={...p,sampleId:i};
   if(condition==='missing')pose.quality=0;
   if(condition==='tilt'&&t>1.59)pose.roll=.35;
   g.step(1/hz,pose,loud?.78:.015,condition==='voice');
   if(i===0)assert(g.water.particles.length>0&&g.name==='Luna');
   if(g.mist)stamps.mist??=i;
   for(const event of g.hits.splice(0)){
     if(event==='land')assert(g.q.caught,'no separate wait for an action');
     if(event==='land'||event==='flow'||event==='done')stamps[event]=i
   }
   if(g.q.sent)stamps.release??=i
 }
 assert(g.done);assert.equal(stamps.flow,stamps.land);
 assert.equal(stamps.mist!=null,n===10);assert(g.elapsed<5.7);
 assert.equal(g.events.filter(s=>s.type==='send').length,1);
 assert(!g.events.some(e=>e.type==='tap'));
 return {stamps,g}
}
test('live effects start with water and a name, with the same timing even without a face, a tap or sound',()=>{
 for(const hz of [15,30,60])for(const n of [1,3,5,10]){
   const {stamps}=play(n,hz,'silent');
   for(const mode of ['missing','tilt','voice']){
     const trial=play(n,hz,mode);
     assert.deepEqual(trial.stamps,stamps);
     if(mode==='voice'&&n===10)assert.equal(trial.g.signature,'voice');
     if(mode==='tilt')assert.equal(trial.g.q.boost,'tilt')
   }
 }
});
test('a small movement across the camera center cannot swap the bubbles during a bounce',()=>{
 const g=LiveGift.live(),p={...photoPose(),rx:149,ry:167};
 g.offer(5,'Luna',{direct:true});
 for(let i=0;i<77;i++){
   p.cx=i%2?236:244;g.step(1/30,p);
   assert.equal(ensembleHero(p,g).side,-1)
 }
});
test('a second five upgrades the same name in flight and writes a single signature',()=>{
 const g=LiveGift.live(),p=photoPose(),ticket={direct:true,group:true,senderId:1};
 assert.equal(g.offer(5,'Luna',{...ticket,eventId:1}),'start');
 for(let i=0;i<63;i++)g.step(1/30,p);
 assert(g.q.caught&&!g.q.sent);
 assert.equal(g.offer(5,'Luna',{...ticket,eventId:2}),'combo');
 assert(g.canSign);assert.equal(g.queue.length,0);
 for(let i=0;i<150;i++)g.step(1/30,p);
 assert(g.done&&g.last.name==='Luna'&&g.last.count===10)
});
