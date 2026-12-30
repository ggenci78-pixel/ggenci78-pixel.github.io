'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');

function fixture(){
 const api=new Function(src+`
   const strokes=[],drops=[];
   wipePath=(c,paths)=>{if(paths.length)strokes.push(paths)};
   trailCursor=()=>{throw Error('compact signatures should not flash extra cursors')};
   mirrorDrop=(...args)=>drops.push(args);
   return {steamFinish,steamState,sharedMirror,photoPose,strokes,drops}
 `)();
 const noop=()=>{};
 const ctx={save:noop,restore:noop,clearRect:noop,drawImage:noop,scale:noop,
   fillRect:noop,translate:noop,fillText:noop,createLinearGradient:()=>({addColorStop:noop}),
   createRadialGradient:()=>({addColorStop:noop})};
 ctx.canvas=api.steamState.layer={width:810,height:1440,getContext:()=>ctx};
 api.steamState.plate={};api.steamState.windowMask={};
 for(const name of ['小满','星月','晴天','泡芙']){
   api.steamState.fonts.set(name,{strokes:[[[155,46,0],[325,126,188]]],total:188,width:7})
 }
 return {...api,ctx}
}
const members=['Luna','星月','Noah','Kai','晴天','Luna','Leo','泡芙','Yuki','小满']
 .map((name,i)=>({key:'id:'+i,name,count:10}));

test('four to ten public names fit two safe rows, including two accounts named Luna',()=>{
 for(let n=4;n<=10;n++){
   const {ctx,steamFinish,steamState,strokes,photoPose}=fixture();
   const people=members.slice(0,n),q={shared:people};
   steamFinish(ctx,photoPose(),q,6.5,people[0].name);
   const {slots}=steamState.board;
   assert.equal(strokes.length,n);
   assert.deepEqual(slots.map(s=>s.key),people.map(p=>p.key));
   assert.deepEqual(slots.map(s=>s.name),people.map(p=>p.name));
   assert.deepEqual(strokes,slots.map(s=>s.shape.strokes));
   const rows=[...new Set(slots.map(s=>s.cy))];
   assert.equal(rows.length,2);
   let bottom=62;
   rows.forEach((cy,i)=>{
     const row=slots.filter(s=>s.cy===cy);
     assert.equal(row.length,i?Math.floor(n/2):Math.ceil(n/2));
     assert.equal((row[0].x+row.at(-1).x)/2,240);
     let right=37.5,maxY=0;
     for(const {shape,x,dx,dy,scale} of row){
       const pts=shape.strokes.flat();
       const xs=pts.map(p=>x+(p[0]-dx)*scale),ys=pts.map(p=>cy+(p[1]-dy)*scale);
       const half=shape.width*scale*.5;
       assert(Math.min(...xs)-half>=right+8&&Math.max(...xs)+half<434);
       assert(Math.min(...ys)-half>=bottom+5&&Math.max(...ys)+half<145);
       right=Math.max(...xs)+half;maxY=Math.max(maxY,...ys.map(y=>y+half));
     }
     bottom=maxY
   })
 }
});

test('group writing advances in one pass and seeks or replaces an equal-length roster safely',()=>{
 const {ctx,sharedMirror,strokes}=fixture();
 const board={center:86,size:1},q={shared:members};
 const paint=age=>{strokes.length=0;sharedMirror(ctx,q,board,age);return strokes.length};
 assert.equal(paint(.32),0);assert.equal(paint(.40),1);
 assert.equal(paint(.73),5);assert.equal(paint(2.34),10);
 const complete=strokes.slice();
 assert.equal(paint(.4),1);paint(3.8);assert.deepEqual(strokes,complete);
 q.shared=members.slice().reverse();paint(3.8);
 assert.deepEqual(strokes,complete.reverse());
 assert.equal(board.slots[0].key,members.at(-1).key);
});

test('a tightly cropped crown moves the group inscription below the chin',()=>{
 const {ctx,steamFinish,steamState,photoPose}=fixture();
 const pose={...photoPose(),cy:252,ry:151};
 steamFinish(ctx,pose,{shared:members},7.5,members[0].name);
 assert(steamState.board.below);
 for(const slot of steamState.board.slots){
   assert(slot.cy-17>pose.cy+pose.ry);
   assert(slot.cy+17<600)
 }
});
