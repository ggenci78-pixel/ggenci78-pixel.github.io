'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');
const {LiveGift,photoPose,ensembleHero,tide}=new Function(src+';return {LiveGift,photoPose,ensembleHero,tide}')();
test('the impact clock starts only once at the sleeve, before any delayed gesture',()=>{
 const p=photoPose();
 for(const direct of [true,false])for(const fps of [15,30,60]){
   const g=LiveGift.live(()=>.8);
   g.offer(10,'Luna',{practice:true,direct,rare:false});
   while(g.clock<1.9){
     assert.equal(g.q.impact,undefined);g.step(1/fps,p)
   }
   const first=g.q.impact;
   assert(Math.abs(g.q.landedSec-1.52)<1e-6);
   assert(first.x<130&&first.y>409&&first.y<437);
   assert.equal(!!g.q.caught,direct);
   while(!g.q.sent){
     g.step(1/fps,p);
     assert.equal(g.q.impact,first);
     assert(Math.abs(g.q.landedSec-1.52)<1e-6)
   }
   const start=ensembleHero(p,g);
   for(let j=0;j<Math.ceil(.32*fps);j++)g.step(1/fps,p);
   const after=ensembleHero(p,g);
   // A delayed launch may already have passed the crest of the bounce.
   assert(Math.hypot(after.y-start.y,after.x-start.x)>7)
 }
});
test('a detached water droplet decelerates, falls, and can be replayed in any frame order',()=>{
 const d={vx:144,vy:-242,drag:.41};
 const sample=t=>tide.projectile(d,t);
 const x=sample(.21);
 assert(x.y<0&&x.vy<0&&x.vx<d.vx);
 assert(sample(.5).vy>0);
 assert(sample(.65).y>0);
 assert.deepEqual(sample(.21),x)
});
