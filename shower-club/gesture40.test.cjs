'use strict';
// Synthetic input only. Exercise the worker's actual 54x96 gate, the
// landmark-to-stage conversion, the input filters and the gesture sampler.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const {GiftReply,LiveInput,landmarksToPose}=new Function(
  read('water.js')+'\n'+read('gift.js')+'\n'+
  'let convert;'+read('input.js').replace('return class LiveInput{','convert=landmarksToPose;return class LiveInput{')+
  ';return {GiftReply,LiveInput,landmarksToPose:convert}')();

function landmarks(roll,lift,right=false,confidence=.98){
 const points=[[240,310],[260,280],[277,280],[290,280],[220,280],[203,280],[190,280],
  [315,301],[165,301],[262,350],[218,350],[405,545],[78,530]];
 return points.map(([u,v],i)=>{
  const shoulder=i===(right?11:12);
  const y=i<11?v+(u-240)*Math.tan(roll):v-(shoulder?lift:0);
  return [(u-37.5)/405,y/720,shoulder?confidence:.98]
 })
}
function pixels(roll,lift,right=false,cloth=44){
 const a=new Uint8ClampedArray(54*96*4);
 for(let y=0;y<96;y++)for(let x=0;x<54;x++){
  let edge=right?67:65,contrast=cloth;
  if(x>=13&&x<=40){
    edge=36+(x-27)*Math.tan(roll);contrast=58
  }else if((x>40)===right)edge-=lift/7.5;
  const shade=135-contrast*Math.max(0,Math.min(y-edge,1)),idx=4*(x+54*y);
  a[idx]=a[idx+1]=a[idx+2]=shade;a[idx+3]=255
 }
 return a
}
async function trial({angle=0,up=0,hz=12,right=false,frozen=false,confidence=.98,cloth=44,direction=1}){
 const {MotionGate}=await import('./vision/motion.mjs');
 const gate=new MotionGate(),q=new GiftReply();
 const input=Object.assign(Object.create(LiveInput.prototype),{
   sampleId:0,mode:'camera',paused:true,clock:0
 });
 let sample=-1;
 const capture=[];
 for(let n=0;n<160;n++){
  const t=n/30;
  if(Math.floor(t*hz)>sample){
   sample=Math.floor(t*hz);
   // Slowly raise, hold over a second after the movement gate expires,
   // release, then repeat the same move. No timed expiry may rearm it.
   const phase=t%2.65;
   const amount=Math.max(0,Math.min(1,(phase-.34)/.56,(2.43-phase)/.38));
   const roll=angle*amount,lift=up*amount;
   const points=landmarks(roll,lift,right,confidence);
   const frame=frozen?pixels(0,0,right):pixels(roll,lift*direction,right,cloth);
   const moving=gate.read(frame,points,t*1000);
   input._acceptPose({...landmarksToPose(points),moving,rising:gate.rising.slice()})
  }
  const p=input.step(1/30),was=q.guard;
  q.gesture(p,false,1/30);
  if(q.guard&&q.guard!==was)capture.push([q.guard,t])
 }
 return capture
}

test('gentle tilt and shrug survive the pixel gate and two smoothing passes at 8–15 Hz',async()=>{
 for(const hz of [8,12,15]){
  for(const [intent,opts] of [
   ['tilt1',{angle:.125}],['tilt-1',{angle:-.125}],
   ['shoulder0',{up:14}],['shoulder1',{up:14,right:true}]
  ]){
   const events=await trial({...opts,hz});
   assert.deepEqual(events.map(([id])=>id),[intent,intent],JSON.stringify({hz,intent,events}));
   assert(events[0][1]<1.25,'should fire near the end of the gentle rise')
  }
 }
});
test('small motion, stale pixels and low confidence cannot authorize a lift',async()=>{
 for(const opts of [{angle:.052,up:5},{angle:.24,up:25,frozen:true},{up:28,confidence:.21}]){
   assert.deepEqual(await trial(opts),[])
 }
});
test('a slow sleeve edge can accumulate evidence without moving the other side',async()=>{
 const {MotionGate}=await import('./vision/motion.mjs');
 const gate=new MotionGate();
 for(let n=0;n<5;n++){
   const moving=gate.read(pixels(0,1.1*n),landmarks(0,1.1*n),67*n);
   if(n===1)assert.deepEqual(moving,[false,false,false]);
   if(n===4)assert.deepEqual(moving,[false,true,false])
 }
});

test('a small upward seam survives contrast changes, two filters and rearming on either side',async()=>{
 for(const hz of [6,8,12,15])for(const right of [false,true])for(const cloth of [22,44,-22]){
   const events=await trial({hz,right,up:6.5,cloth});
   assert.deepEqual(events.map(([id])=>id),Array(2).fill(right?'shoulder1':'shoulder0'),
     JSON.stringify({hz,right,cloth,events}))
 }
});
test('a landmark shift in the opposite direction to a visible sleeve cannot authorize a soft lift',async()=>{
 for(const right of [false,true]){
   assert.deepEqual(await trial({right,up:7,direction:-1}),[]);
 }
});
