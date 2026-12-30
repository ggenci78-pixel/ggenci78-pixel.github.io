'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');
const {LiveGift,photoPose,ensembleHero,replyPearl}=new Function(src+';return {LiveGift,photoPose,ensembleHero,replyPearl}')();
function trace(dir,lift){
 const g=LiveGift.live(()=>.95),ref=photoPose(),out=[];
 g.offer(10,'Luna',{direct:true,rare:false});
 for(let i=0;i<162;i++){
   const up=lift&&i>=56&&i<102;
   const pose={...ref,quality:1,roll:0,sampleId:Math.floor(i/2),leftQuality:1,rightQuality:1,
     moving:[false,up&&dir<0,up&&dir>0],ly:ref.ly-(up&&dir<0?.16*ref.rx:0),sy:ref.sy-(up&&dir>0?.16*ref.rx:0)};
   g.step(1/30,pose,0,false);
   // Isolate the simulated impulse from the changed shoulder geometry.
   const main=ensembleHero(ref,g),answer=replyPearl(ref,g,main),r=g.q.response;
   out.push({left:main.y,right:answer?.y,hold:r.raised,dir:r.move?.dir})
 }
 return {frames:out,triggers:g.events.filter(e=>e.type==='shoulder')};
}
test('each shoulder leads its own reaction, holds it, and releases without an extra splash',()=>{
 const base=trace(0,false);
 assert.equal(base.triggers.length,0);
 for(const d of [-1,1]){
   const t=trace(d,true);assert.equal(t.triggers.length,1);
   const index=t.frames.findIndex(row=>row.dir===d)+2;
   const diff=key=>base.frames[index][key]-t.frames[index][key];
   const near=d===-1?'left':'right',far=d===-1?'right':'left';
   assert(diff(near)>diff(far)+6);
   assert(t.frames[95].hold>.6);assert(t.frames[125].hold<.02)
 }
});
