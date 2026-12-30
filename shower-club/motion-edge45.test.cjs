'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

// Synthetic sleeve seam on the same 54 x 96 grid as the worker. Landmarks
// arrive in anatomical order. The result must follow screen position.
function sample(lift=0,right=false,contrast=22,width=13,light=0){
 const points=Array.from({length:13},()=>[.5,.43,1]);
 points[7]=[.69,.42,1];points[8]=[.31,.42,1];
 points[11]=[.9,(545-(right?lift:0))/720,.98];
 points[12]=[.1,(530-(right?0:lift))/720,.98];
 const frame=new Uint8ClampedArray(54*96*4);
 for(let y=0;y<96;y++)for(let x=0;x<54;x++){
   const side=right?53-x:x,active=side>=1&&side<=width;
   const edge=(right?67:65)-(active?lift/7.5:0);
   const shade=135+light-contrast*Math.max(0,Math.min(y-edge,1));
   const i=(54*y+x)*4;
   frame[i]=frame[i+1]=frame[i+2]=shade;frame[i+3]=255
 }
 return [frame,points]
}

test('subpixel sleeve changes accumulate directional evidence on the correct side',async()=>{
 const {MotionGate}=await import('./vision/motion.mjs');
 for(const hz of [6,8,12,15])for(const right of [false,true])for(const contrast of [22,-22]){
   const gate=new MotionGate();let detected=false;
   for(let n=0;n<=hz;n++){
     const t=n/hz,lift=6.5*Math.min(1,t/.54);
     const motion=gate.read(...sample(lift,right,contrast),1000*t);
     assert.equal(motion.length,3);assert(!motion[0]);
     if(gate.rising.some(Boolean)){
       detected=true;assert.deepEqual(gate.rising,[!right,right]);
       assert.deepEqual(motion,[false,!right,right])
     }
   }
   assert(detected,JSON.stringify({hz,right,contrast}))
 }
});

test('descending cloth, a narrow flicker, and uniform exposure changes are not rising edges',async()=>{
 const {MotionGate}=await import('./vision/motion.mjs');
 for(const contrast of [22,-22,60,-60]){
   for(const [lift,width,light] of [[-7,13,0],[7,3,0],[0,13,16],[0,13,-21],[0,13,0]]){
     const gate=new MotionGate();
     gate.read(...sample(0,false,contrast),0);
     gate.read(...sample(lift,false,contrast,width,light),170);
     assert.deepEqual(gate.rising,[false,false])
   }
 }
});

test('a fast lift survives a short sample gap, expires at rest and clears on tracking loss',async()=>{
 const {MotionGate}=await import('./vision/motion.mjs');
 const gate=new MotionGate();
 gate.read(...sample(0,false,44),0);
 gate.read(...sample(5,false,44),70);
 assert.deepEqual(gate.rising,[true,false]);
 gate.read(...sample(5,false,44),220);
 gate.read(...sample(5,false,44),520);
 assert.deepEqual(gate.rising,[true,false]);
 gate.read(...sample(5,false,44),590);
 assert.deepEqual(gate.rising,[false,false]);
 gate.read(...sample(10,false,44),660);
 assert.deepEqual(gate.rising,[true,false]);
 gate.read(sample(10)[0],[],730);
 assert.deepEqual(gate.rising,[false,false])
});
