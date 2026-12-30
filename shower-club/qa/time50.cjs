'use strict';
// Count complete playback frames, not CPU time or physical camera latency.
// The optional argument is a local earlier checkout of this same project.
const path=require('node:path'),assert=require('node:assert/strict');
function replay(folder) {
 const build=require(path.join(folder,'build.cjs'));
 const {LiveGift,photoPose}=new Function(build.src+';return {LiveGift,photoPose}')();
 const g=LiveGift.live(()=>.8);
 for(let i=0;i<10;i++)g.offer(10,'A'+i,{practice:true,group:true,sharedSlots:3,senderId:'x'+i,eventId:1+i,rare:i===0});
 let frames=0;
 while((!g.done||g.queue.length)&&frames<1800){g.step(1/30,photoPose(),0,false);frames++}
 assert(g.done&&!g.queue.length);
 return {version:require(path.join(folder,'package.json')).version,frames,seconds:frames/30}
}
const root=process.cwd();
if(process.argv[2])console.log(JSON.stringify(replay(path.resolve(process.argv[2]))));
console.log(JSON.stringify(replay(root)));
