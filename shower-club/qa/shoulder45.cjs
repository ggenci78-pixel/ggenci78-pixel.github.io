'use strict';
// node qa/shoulder45.cjs [--json] [--report] [--pixels] [--baseline=/path/to/v44]
// Deterministic pose-level replay, 30 Hz stage. This exercises the recognizer
// and both bubble trajectories, not hardware, inference or screen latency.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL}=require('node:url');
const root = path.resolve(__dirname, '..');
const prior = process.argv.find(a => a.startsWith('--baseline='))?.slice(11);
const baseline = prior ? path.resolve(prior) : path.join(root, '../reflection44');
const rates = [8, 12, 15], sides = [-1, 1];
const round = x => Math.round(10 * x) / 10;
const sideName = s => s === -1 ? 'L' : 'R';
const cases = [];
for (const hz of rates) {
  for (const side of sides) {
    for (const amp of [.05, .06]) {
      cases.push({kind:'lift', hz, side, amp, starts:[.62], hold:.25});
    }
    cases.push({kind:'held', hz, side, amp:.06, starts:[.62], hold:1.54});
    cases.push({kind:'repeat', hz, side, amp:.06, starts:[.62, 1.94], hold:.25});
    // The larger pearl touches the sleeve at about 1.52 s. A detected
    // lift should not be counted as visible if its entire kick was masked.
    cases.push({kind:'landing', hz, side, amp:.06, starts:[1.17], hold:.29});
    cases.push({kind:'quickLanding', hz, side, amp:.06, starts:[1.17], hold:.13, ramp:.13});
  }
  for (const kind of ['sing','nod','sway','rock','breath','inhale','tilt','spike','stale','uncertain']) {
    cases.push({kind,hz});
  }
}
function pulse(t, hold=.25, ramp=.16) {
  const a=Math.max(0,Math.min(1,t/ramp,(ramp+hold+ramp-t)/ramp));
  return a*a*(3-2*a);
}
function pose(base, trial, id) {
  const {kind,hz,side,amp,hold,starts}=trial;
  const t=id/hz, rx=base.rx;
  const p={...base,sampleId:id,quality:1,leftQuality:1,rightQuality:1,roll:0,
    moving:[false,false,false]};
  const u=Math.sin(5.6*t),v=Math.sin(8.1*t),f=Math.sin(3.1*t);
  if (starts) {
    const lift=amp*Math.max(...starts.map(b=>pulse(t-b,hold,trial.ramp)));
    p[side<0?'ly':'sy']-=lift*rx;
    p.moving[side<0?1:2]=lift>0;
  } else if (kind==='nod') {
    p.cy+=rx*.12*v;
    p.ly+=rx*.007*u;p.sy-=rx*.006*u;
    p.moving=[true,true,true];
  } else if (kind==='sway'||kind==='rock') {
    // All three anchors move together in the frame.
    for (const x of ['cx','lx','sx']) p[x]+=rx*.15*f;
    for (const y of ['cy','ly','sy']) p[y]+=rx*.11*u;
    if(kind==='rock'){
      // Chest and shoulder line rotate together in time with a small sway.
      p.ly-=.041*rx*f;p.sy+=.041*rx*f;p.roll=.047*f;
    }
    p.moving=[true,true,true];
  } else if (kind==='breath'||kind==='inhale') {
    const up=rx*(kind==='inhale'?.048:.028)*(1-Math.cos(4*t))/2;
    p.ly-=up;p.sy-=up*(kind==='inhale'?.96:.87);
    p.moving=[false,true,true];
  } else if (kind==='tilt') {
    const lean=pulse(t-.62,.53);
    p.roll=.17*lean;p.ly-=.027*lean*rx;p.sy+=.026*lean*rx;
    p.moving=[true,true,true];
  } else if (kind==='spike'||kind==='stale'||kind==='uncertain') {
    const up=kind==='spike' ? +(id===hz) : pulse(t-.62);
    p.ly-=rx*.085*up;
    p.moving[1]=kind!=='stale' && up>0;
    if (kind==='uncertain') p.leftQuality=.17;
  }
  return p;
}

function load(directory) {
  const cwd=process.cwd();
  try {
    const {src}=require(path.join(directory,'build.cjs'));
    return new Function(src+';return {LiveGift,photoPose,ensembleHero,replyPearl}')();
  } finally { process.chdir(cwd); }
}

// Optional end-to-end check from synthetic grayscale pixels through each
// version's own edge gate. Landmarks are still given, never inferred.
function pixels(gate, base, trial, p) {
  const {width:w,height:h}=gate;
  const pixels=new Uint8ClampedArray(w*h*4);
  const input=trial.kind==='stale'?base:p;
  const point=(x,y)=>[(x-37.5)/405,y/720,1];
  const landmarks=Array.from({length:13},()=>point(p.cx,p.cy));
  landmarks[7]=point(p.cx+.68*p.rx,p.cy);
  landmarks[8]=point(p.cx-.68*p.rx,p.cy);
  landmarks[11]=point(p.sx,p.sy);
  landmarks[12]=point(p.lx,p.ly);
  for(let x=0;x<w;x++){
    const dx=37.5+(x+.5)*405/w-input.cx;
    const seam=(Math.abs(dx)<.8*input.rx
      ?input.cy+dx*Math.tan(input.roll)
      :(dx<0?input.ly:input.sy)-.37*input.rx)*h/720;
    for(let y=0;y<h;y++){
      const i=4*(y*w+x);
      const a=140-36*Math.max(0,Math.min(1,y+.5-seam));
      pixels[i]=pixels[i+1]=pixels[i+2]=a;pixels[i+3]=255;
    }
  }
  p.moving=gate.read(pixels,landmarks,p.sampleId*1000/trial.hz);
  if(gate.rising)p.rising=gate.rising.slice();
}
function replay(api, trial, gate) {
  const {LiveGift,photoPose,ensembleHero,replyPearl}=api;
  const g=LiveGift.live(()=>.8),base=photoPose();
  g.offer(10,'Luna',{direct:true,rare:false});
  g.timelineOnly=true;
  const events=[];
  function visible(p) {
    const large=ensembleHero(p,g);
    return [large,replyPearl(p,g,large)].filter(b=>b && (b.a??1)>.35);
  }
  let p;
  for(let frame=0; frame<84; frame++){
    const t=frame/30;
    // Hold samples between camera updates. Display ticks do not constitute
    // additional evidence of a lift. Voice input continues on every trial.
    const sampleId=Math.floor(frame*trial.hz/30);
    if(p?.sampleId!==sampleId){
      p=pose(base,trial,sampleId);
      if(gate)pixels(gate,base,trial,p);
    }
    const gain=.32+.21*Math.sin(t*12)+.1*Math.sin(t*6);
    g.step(1/30,p,gain,true);
    const r=g.q.response;
    const e=r?.move;
    if(!e)continue;
    if(events.at(-1)?.at!==e.at) {
      events.push({kind:e.kind,dir:e.dir,at:e.at,peak:0,opposite:0});
    }
    const event=events.at(-1);
    if(e.kind!=='shoulder'||g.elapsed-e.at>.49) continue;
    const current=visible(p);
    // Counterfactual: same sampled landmarks, flight, age and voice.
    // Remove only the gesture track. The regular rebound must not pass.
    g.q.response={...r,move:null,shoulder:null,raised:0};
    const automatic=visible(p);
    g.q.response=r;
    for(const b of current) {
      const idle=automatic.find(q=>q.side===b.side);
      if(!idle)continue;
      const delta=idle.y-b.y, key=b.side===event.dir?'peak':'opposite';
      event[key]=Math.max(event[key],delta);
    }
  }
  const lifts=events.filter(e=>e.kind==='shoulder');
  const tilts=events.filter(e=>e.kind==='tilt');
  const gestures=events.map(e=>e.kind==='tilt'?'tilt':sideName(e.dir));
  const delay=trial.starts?lifts.map((e,i)=>Math.round((e.at-trial.starts[i])*1000)): [];
  // 15 stage pixels = about 1/5 of the main bubble's diameter. This is a
  // QA visibility floor, not a claim about perceptual testing on devices.
  const ok=trial.starts
    ? lifts.length===trial.starts.length && !tilts.length && lifts.every((e,i)=>
        e.dir===trial.side && delay[i]>=0 && delay[i]<500 && e.peak>=15 && e.peak>e.opposite)
    : !lifts.length && tilts.length===Number(trial.kind==='tilt');
  return {case:trial.kind,hz:trial.hz,side:trial.side?sideName(trial.side):'',amp:trial.amp,
    gestures:gestures.join(' ')||'-',delayMs:delay.join('/'),risePx:lifts.map(e=>round(e.peak)).join('/'),
    farPx:lifts.map(e=>round(e.opposite)).join('/'),ok};
}
async function run(dir) {
  const api=load(dir);
  const Gate=process.argv.includes('--pixels') ?
    (await import(pathToFileURL(path.join(dir,'vision/motion.mjs')).href)).MotionGate : null;
  const rows=cases.map(trial=>replay(api,trial,Gate?new Gate():null));
  const group={};
  for(const row of rows){
    const key=row.case;
    const item=group[key]??={passed:0,trials:0};
    item.trials++;if(row.ok)item.passed++;
  }
  return {input:Gate?'synthetic edges + poses':'synthetic poses',group,rows};
}
(async()=>{
const before=fs.existsSync(path.join(baseline,'build.cjs'))?await run(baseline):null;
const current=await run(root);
if(process.argv.includes('--json'))console.log(JSON.stringify({before,current},null,2));
else{
  console.log(current.input,'• 30 Hz stage, 8/12/15 Hz poses. Values are stage pixels and simulated ms.');
  const fmt=item=>item.passed+'/'+item.trials;
  console.table(Object.entries(current.group).map(([name,x])=>({scenario:name,
    ...(before?{baseline:fmt(before.group[name])}:{}),current:fmt(x)})));
  console.table(current.rows.filter(row=>!row.ok||row.case==='lift'));
}
if(!process.argv.includes('--report')&&current.rows.some(row=>!row.ok))process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
