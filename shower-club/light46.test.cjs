'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {waterInk,localExposure,preset,DotShower}=new Function(require('./build.cjs').src+
  ';return {waterInk,localExposure,preset,DotShower}')();
const {exposureMap,fitSurface}=new Function(fs.readFileSync(__dirname+'/input.js','utf8')
  .replace('return class LiveInput','return {exposureMap,fitSurface};class LiveInput')+';return LiveInput')();
const field=value=>new Uint8Array(160*240).fill(value);
test('a white wall and a dark lock in the same column get different water reflections',()=>{
  const gray=field(240);gray.fill(19,160*120);
  const p={...preset,roll:0};fitSurface(p,null,gray);
  const ink=waterInk({createLinearGradient:()=>({addColorStop(){}})},p);
  assert.equal(p.exposure.length,1536);
  assert.equal(ink.at(240,140),1);
  assert.equal(ink.at(240,420),0);
  assert.equal(ink.at(240,360),.5);
  assert(Number.isFinite(ink.at(240)))
});
test('exposure interpolates across the centre and clamps at frame edges',()=>{
  const gray=field(10);
  for(let i=0;i<240;i++)gray.fill(230,160*i+80,160*i+160);
  const e=exposureMap(gray);
  for(const y of [-42,0,510,720,800]){
    assert.equal(localExposure(e,-10,y),0);assert.equal(localExposure(e,240,y),.5);
    assert.equal(localExposure(e,490,y),1)
  }
});
test('small brightness noise is filtered, cuts adapt immediately, and a missing frame clears the map',()=>{
  const low=exposureMap(field(50)),high=exposureMap(field(255),low);
  assert(high[0]>.88&&high[0]<1);
  const gray=exposureMap(field(128)),target=exposureMap(field(137));
  const next=exposureMap(field(137),gray);
  assert(next[0]>gray[0]&&next[0]-gray[0]<(target[0]-gray[0])*.5);
  assert.equal(exposureMap(null,gray),null);assert.equal(low[0],0)
});
test('water tracks are short, continuous and reset between gifts',()=>{
  const flow=new DotShower(),p={...preset};let film=0,sleeve=0;
  for(let step=0;step<460;step++){
    flow.advance(1/120,p,true);
    for(const d of flow.particles){
      if(!d.npts)continue;
      assert(d.npts<=9&&Number.isFinite(d.fx));
      const last=p.cx+d.track[0]*p.rx;
      if(d.steps%2===1)assert(Math.abs(d.fx-last)<.001);
      if(d.mode===7){assert.equal(d.x,d.fx);sleeve++}
      if(d.mode===3&&Math.abs(d.x-d.fx)>2){
        assert(Math.abs(d.fx-p.cx)>=.91*p.rx-.001);film++
      }
    }
  }
  assert(film>0&&sleeve>0);flow.reset();assert.equal(flow.particles.length,0)
});
