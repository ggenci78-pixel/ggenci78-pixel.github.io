'use strict';
// Compare the two rendered trajectories against the same automatic flight,
// holding the underlying head/shoulder coordinates constant for the readout.
const test=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');
const {LiveGift,photoPose,ensembleHero,replyPearl}=new Function(src+';return {LiveGift,photoPose,ensembleHero,replyPearl}')();

function session(){
 const ref=photoPose(),g=LiveGift.live(()=>.8);
 g.offer(10,'Luna',{direct:true,rare:false});g.timelineOnly=true;
 let frame=0;
 function read(){
   const main=ensembleHero(ref,g),other=replyPearl(ref,g,main);
   return [main.y,other?.y]
 }
 function run(n,kind='',side=0,strength=0,visible=true){
   for(let k=0;k<n;k++){
     const tilt=kind==='tilt',left=kind==='shoulder'&&side<0,right=kind==='shoulder'&&side>0;
     g.step(1/30,{...ref,quality:visible?1:0,leftQuality:1,rightQuality:1,
       sampleId:Math.floor(frame++/2),roll:tilt?strength*side:0,
       moving:[tilt,left,right],ly:ref.ly-(left?ref.rx*strength:0),sy:ref.sy-(right?ref.rx*strength:0)})
   }
   const r=g.q.response,real=read();
   g.q.response={accent:0,level:0};
   const auto=read();g.q.response=r;
   return auto.map((y,i)=>y-real[i])
 }
 function gestures(){return g.events.filter(e=>e.type==='tilt'||e.type==='shoulder').map(e=>e.type)}
 return {run,g,gestures}
}

test('a held lean changes both heights in opposite directions, proportionally and without retriggering',()=>{
 for(const side of [-1,1]){
   const {run,gestures}=session();
   const near=side<0?0:1,far=1-near;
   run(17);
   const light=run(15,'tilt',side,.12);
   assert(light[near]<-10&&light[far]>10);
   const deep=run(27,'tilt',side,.22);
   assert(deep[near]<light[near]-15&&deep[far]>light[far]+15);
   const neutral=run(12);
   assert(neutral.every(d=>Math.abs(d)<2));
   assert.deepEqual(gestures(),['tilt'])
 }
});
test('a shoulder modulates only its own held pearl and can hand off directly to the other shoulder',()=>{
 for(const side of [-1,1]){
   const {run,gestures,g}=session();
   const near=side<0?0:1,far=1-near;
   run(14);
   const light=run(16,'shoulder',side,.11);
   assert(light[near]>17&&Math.abs(light[far])<1);
   const high=run(28,'shoulder',side,.21);
   assert(high[near]>light[near]+20&&Math.abs(high[far])<1);
   const swapped=run(17,'shoulder',-side,.18);
   assert.equal(g.q.response.move.dir,-side);
   assert(swapped[far]>45&&Math.abs(swapped[near])<1);
   assert.deepEqual(gestures(),['shoulder','shoulder'])
 }
});
test('a released or lost pose cannot replay a boost on the automatic rebound',()=>{
 for(const kind of ['tilt','shoulder'])for(const visible of [true,false]){
   const {run,gestures,g}=session();
   run(14);run(14,kind,-1,.21);
   run(14,kind,-1,visible?0:.21,visible);
   const after=run(17);
   assert(g.q.caught&&g.q.impact==null); // Timeline-only run.
   assert(after.every(d=>Math.abs(d)<.5));
   assert.deepEqual(gestures(),[kind])
 }
});
test('small shoulder-height reversals during one bilateral shrug never multiply the splash',()=>{
 const {g,gestures}=session(),p=photoPose();
 for(let n=0;n<74;n++){
   const up=n>=10,other=n>=34&&n<53;
   g.step(1/30,{...p,quality:1,leftQuality:1,rightQuality:1,sampleId:Math.floor(n/2),roll:0,
     moving:[false,up,up],ly:p.ly-(up?.15*p.rx:0),sy:p.sy-(up?(other?.16:.14)*p.rx:0)})
 }
 assert.deepEqual(gestures(),['shoulder']);
 assert.equal(g.q.response.move.dir,-1)
});

test('size changes during camera warm-up cannot suppress a real lift or create one on their own',()=>{
 for(const active of [true,false]){
   const g=LiveGift.live(()=>.9),ref=photoPose();
   g.offer(10,'Luna',{direct:true,rare:false});g.timelineOnly=true;
   for(let n=0;n<54;n++){
     const later=n>=25,lift=active&&later;
     g.step(1/30,{...ref,rx:later?103:117,cy:later?338:345,ly:lift?459:477,sy:later?484:480,
       quality:1,leftQuality:1,rightQuality:1,sampleId:Math.floor(n/3),roll:0,
       moving:[false,lift,false],rising:[lift,false]})
   }
   assert.equal(g.events.filter(e=>e.type==='shoulder').length,active?1:0)
 }
});

test('a soft lift in the signature phase answers only at the shoulder, with no return of the wave',()=>{
 const {run,g,gestures}=session();
 run(105);assert(g.mist);
 run(8,'shoulder',1,.055);
 assert.deepEqual(gestures(),['shoulder']);assert(g.q.response.move.uncovered);
 assert.equal(g.rippleGain,0)
});
