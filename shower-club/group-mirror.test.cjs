const {test}=require('node:test');
const assert=require('node:assert/strict');
const {src}=require('./build.cjs');

// Record the paths sent to the brush without requiring a platform font service.
function fixture(){
  const api=new Function(src+`
    const strokes=[],stars=[],drops=[];
    wipePath=(ctx,paths)=>{if(paths.length)strokes.push(paths)};
    veilStar=(ctx,...args)=>stars.push(args);
    mirrorDrop=(ctx,...args)=>drops.push(args);
    lightPool=()=>{};
    steamWindow=()=>({cx:240,cy:350,rx:90,ry:110,board:{center:82.5,size:1}});
    return {sharedMirror,steamFinish,steamState,strokes,stars,drops}
  `)();
  const noop=()=>{};
  const ctx={save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,moveTo:noop,
    fillRect:noop,quadraticCurveTo:noop,arc:noop,clearRect:noop,drawImage:noop,
    lineTo:noop,stroke:noop,createLinearGradient:()=>({addColorStop:noop})};
  ctx.canvas=api.steamState.layer={width:810,height:1440,getContext:()=>ctx};
  api.steamState.plate={};
  // A two-character stroke envelope supplied by the glyph cache.
  for(const name of ['星月','晴天','泡芙','小满']){
    api.steamState.fonts.set(name,{strokes:[[[155,46,0],[325,126,188]]],total:188,width:7})
  }
  return {...api,ctx}
}
test('two and three names fit the glass without extra strokes or stars',()=>{
  const {ctx,sharedMirror,strokes,stars}=fixture();
  for(const names of [['Luna','星月'],['Luna','星月','Noah'],['Luna','Luna','Luna']]){
    const board={center:82.5,size:1},q={shared:names.map((name,key)=>({name,key}))};
    strokes.length=0;sharedMirror(ctx,q,board,3.5);
    assert.equal(board.slots.length,names.length);
    assert.deepEqual(strokes,board.slots.map(s=>s.shape.strokes));
    assert.deepEqual(stars,[]);
    let right=37.5;
    for(const {shape,x,cy,dx,dy,scale} of board.slots){
      const pts=shape.strokes.flat();
      const xs=pts.map(p=>x+(p[0]-dx)*scale),ys=pts.map(p=>cy+(p[1]-dy)*scale);
      assert(Math.min(...xs)>right+8&&Math.max(...xs)<442.5);
      assert(Math.min(...ys)>66&&Math.max(...ys)<136);
      assert(Math.max(...ys)-Math.min(...ys)>31);
      right=Math.max(...xs)
    }
  }
});
test('automatic mist keeps only the nickname and cursor droplet, even for a rare gift',()=>{
  for(const rare of [false,true]){
    const {ctx,steamFinish,steamState:s,strokes,stars,drops}=fixture();
    const q={combo:10,signature:'timed'};
    s.rare=rare;s.hit=rare?3.27:Infinity;
    steamFinish(ctx,null,q,5.4,'Luna');
    assert.equal(strokes.length,1);
    assert(drops.some(([, , ,alpha])=>alpha===.94),'cursor droplet must remain');
    for(const age of [2.36,2.9,3.49,4.3]){
      strokes.length=0;steamFinish(ctx,null,q,4+age,'Luna');
      assert.deepEqual(strokes,[s.fonts.get('Luna').strokes]);
      assert.deepEqual(stars,[]);
      assert(!q.seal)
    }
  }
});
test('manual drawing and its cursor keep their original strokes and glint',()=>{
  const {ctx,steamFinish,steamState:s,strokes,stars}=fixture();
  const lines=[[[102,92],[130,89],[147,120]],[[154,80],[170,105]]];
  s.lines=structuredClone(lines);s.manual=true;
  steamFinish(ctx,null,{combo:10},5.5,'Luna');
  assert.equal(stars.length,1);
  strokes.length=0;steamFinish(ctx,null,{combo:10},7.49,'Luna');
  assert.deepEqual(strokes,[lines]);assert.deepEqual(s.lines,lines)
});
test('the strokes arrive in sequence and stay fully written for the souvenir',()=>{
  const {ctx,sharedMirror,strokes}=fixture(),board={center:82.5,size:1};
  const q={shared:['Luna','星月','Noah'].map(name=>({name}))};
  const draw=age=>{strokes.length=0;sharedMirror(ctx,q,board,age);return strokes.length};
  assert.equal(draw(.33),0);assert.equal(draw(.46),1);assert.equal(draw(.65),2);
  assert.equal(draw(.89),3);assert.equal(draw(2.55),3);
  const full=board.slots.map(s=>s.shape.strokes);
  assert.deepEqual(strokes,full);draw(3.5);assert.deepEqual(strokes,full)
});
