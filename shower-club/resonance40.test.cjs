'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {LiveGift,photoPose}=require('./build.cjs').engine();
function make(session){
 const g=LiveGift.live(()=>.77),p=photoPose();let frame=0;
 g.offer(10,'Luna',{direct:true,rare:false});g.cameraSession=session;
 function play(count,{lift=0,roll=0,level=0,hasAudio=false}={}){
   for(let i=0;i<count;i++){
     const pose={...p,quality:1,leftQuality:1,rightQuality:1,ly:p.ly-lift*p.rx,roll,
      sampleId:Math.floor(frame++/2),moving:[!!roll,!!lift,false]};
     g.step(1/30,pose,level,hasAudio)
   }
   return g.q.response
 }
 return {g,play}
}
test('only confirmed motion creates a fountain or turn, even during the autograph',()=>{
 const {g,play}=make({});
 const r=play(102);
 assert(!r.move&&g.mist);
 play(14,{lift:.12});assert.equal(r.move.kind,'shoulder');
 play(9);play(12,{roll:-.14});assert.equal(r.move.kind,'tilt');
 assert.equal(r.move.dir,-1);play(26);
 assert(g.done);assert.equal(g.signature,'timed');
 assert.equal(g.events.filter(i=>i.type==='shoulder'||i.type==='tilt').length,2)
});
test('staying tilted across camera previews cannot retrigger until the head returns',()=>{
 const session={};
 const one=make(session);one.play(22);one.play(141,{roll:.15});
 assert.equal(one.g.events.filter(i=>i.type==='tilt').length,1);
 const two=make(session),r=two.play(20,{roll:.15});assert(!r.move);
 two.play(11);two.play(10,{roll:.15});assert.equal(r.tilt.dir,1)
});
test('a held tone creates one onset, silence releases, and another phrase drives the late wave',()=>{
 const {g,play}=make();
 const tone={hasAudio:true,level:.69};
 const r=play(12,{hasAudio:true});assert.equal(r.beats.length,0);
 play(57,tone);assert.equal(r.beats.length,1);assert.equal(g.water.vocal,r);
 const forte=r.level;play(38,{hasAudio:true});assert(r.level<.02&&r.drive<.02);
 play(8,{hasAudio:true,level:.37});assert(r.level>.2&&r.level<forte&&g.mist);
 assert.equal(r.beats.length,2);
 play(3);assert.equal(g.water.vocal,null);assert(!r.heard&&!r.recent.length)
});
test('ten participants share the same signal without multiplying the gesture count',()=>{
 const g=LiveGift.live(()=>.77),pose=photoPose();
 for(let i=0;i<10;i++)g.offer(5,'Guest'+i,{direct:true,group:true,sharedSlots:3,rare:false,eventId:i,senderId:i});
 for(let f=0;f<190;f++)g.step(1/30,{...pose,quality:1,sampleId:f,roll:f>40?.14:0,moving:[true,false,false]},.55,true);
 assert.equal(g.events.filter(i=>i.type==='tilt').length,1);
 assert.equal(g.q.shared.length,10);assert(g.done&&!g.canSign)
})
