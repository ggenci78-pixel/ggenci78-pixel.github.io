'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {LiveGift,photoPose,tide,Side,silkContact,ensembleHero,LAND_AT}=
  new Function(require('./build.cjs').src+';return {LiveGift,photoPose,tide,Side,silkContact,ensembleHero,LAND_AT}')();
const close={...photoPose(),cy:302,rx:146,ry:162,crown:Array(17).fill(1.24),ly:492,sy:496,lx:40,sx:440};
test('a slide stays outside the face and ends on the same sleeve as the bubble',()=>{
 for(const base of [photoPose(),close])for(const cx of [195,240,276]){
   const p={...base,cx,lx:base.lx+cx-240,sx:base.sx+cx-240};
   const g=LiveGift.live(()=>.9);
   g.offer(5,'Luna',{direct:true,rare:false});
   while(g.clock<LAND_AT)g.step(1/30,p,.88,true);
   const hit=g.q.impact;
   const point=t=>tide.slidePoint(p,hit.side,hit,t);
   let last=point(0);
   for(let i=1;i<=240;i++){
     const v=point(i/240);
     assert(Math.hypot((v.x-p.cx)/p.rx,(v.y-p.cy)/p.ry)>.88);
     assert(Math.hypot(v.x-last.x,v.y-last.y)<8);
     assert(v.y>=last.y-.001);
     last=v
   }
   assert.equal(last.x,hit.x);assert.equal(last.y,hit.y)
 }
});
test('a measured landing is deterministic at 15, 30 and 60 fps with or without sound',()=>{
 for(const fps of [15,30,60])for(const singing of [false,true]){
   const g=LiveGift.live(()=>.8),p=photoPose();
   g.offer(10,'Luna',{direct:true,rare:false});
   while(g.clock<LAND_AT-.15)g.step(1/fps,p,singing?.87:0,singing);
   const b=ensembleHero(p,g,LAND_AT);
   const expected=silkContact(new Side(p,b.side),b.x,b.r,0);
   while(!g.q.impact)g.step(1/fps,p,singing?.87:0,singing);
   assert.equal(g.q.impact.x,expected.x);assert.equal(g.q.impact.y,expected.y);
   assert(Math.abs(1.52-g.q.landedSec)<1e-5)
 }
});
