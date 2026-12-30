'use strict';
// NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules" node qa/response.cjs
// 30 Hz deterministic synthetic signals; no camera, microphone or inference.
// --full measures every paint call. By default sample the rebound every 2 ticks.
// Reported milliseconds measure CPU calls only, never device FPS or GPU completion.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const full=process.argv.includes('--full'),round=x=>Math.round(x*10)/10;
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio']});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.mediaCalls=0;
   Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){window.mediaCalls++;throw Error('QA forbids hardware')}}});
   // Leave the studio's clock stopped. The test drives the real gift engine.
   window.requestAnimationFrame=()=>0;
  });
  await p.goto('http://127.0.0.1:5209/?glow=1');
  await p.waitForFunction(()=>!document.getElementById('send').disabled,null,{polling:80});
  const results=await p.evaluate(async full=>{
   await document.fonts.ready;
   const ref=photoPose(),canvas=document.createElement('canvas');
   canvas.width=720;canvas.height=1280;
   const pen=canvas.getContext('2d',{alpha:false});pen.scale(720/405,1280/720);pen.translate(-37.5,0);
   let trial,frame;
   for(const [name,role] of [['chorusPearl','main'],['paintReplyPearl','reply'],['steamFinish','mist']]){
    const draw=window[name];if(typeof draw!=='function')throw Error('Missing '+name);
    window[name]=function(c,...args){
     const v=draw.call(this,c,...args);
     if(c!==pen||c.globalAlpha<.3)return v;
     if(role==='mist'){if(args[2]>6.4&&args[2]<7.9)trial.mist=true;return v}
     const bubble=role==='main'?args[1]:args[0];
     if(bubble.a>.3&&bubble.r>4)trial[role][frame]={x:bubble.x,y:bubble.y,r:bubble.r,energy:role==='reply'?args[1]:args[3]};
     return v
    }
   }
   const out={};
   for(const mode of ['still','shoulder','left','right','quiet','voice']){
    trial=out[mode]={main:{},reply:{},cost:[],mist:false};
    const g=LiveGift.live(()=>.8),audio=mode==='quiet'||mode==='voice';
    g.offer(10,'Luna',{direct:true,group:true,rare:false,senderId:1});
    for(frame=0;frame<210&&!g.done;frame++){
     const time=frame/30;
     const active=frame>=48&&frame<61;
     const lift=active&&mode==='shoulder';
     const roll=active?(mode==='left'?-.31:mode==='right'?.31:0):0;
     const pose={...ref,quality:1,leftQuality:1,rightQuality:1,sampleId:Math.floor(frame/2),
       ly:ref.ly-(lift?ref.rx*.24:0),roll,moving:[!!roll,lift,false]};
     const level=mode==='voice'&&time>=1.6&&time<2.37?.63+.25*Math.cos(24*time):.01;
     const start=performance.now();
     g.step(1/30,pose,level,audio);
     if(g.q.boost&&!trial.detect){trial.detect=g.q.boost;trial.responseMs=Math.round((frame-48)*1000/30)}
     if(g.q.sent)trial.release??=frame;
     if(full||frame===0||frame===134||(frame>=40&&frame<=98&&frame%2===0)){
      pen.clearRect(37.5,0,405,720);g.paint(pen,pose);
      trial.cost.push(performance.now()-start)
     }
    }
    trial.signature=g.signature;trial.done=g.done;trial.frames=frame
   }
   return out
  },full);
  assert.equal(await p.evaluate(()=>window.mediaCalls),0);assert.deepEqual(errors,[]);
  const peaks=(a,b,role)=>{
   let max=0,up=0,radius=0,energy=0,dx=0;
   for(const [f,pos] of Object.entries(a[role])){
    const old=b[role][f];if(!old||f<48)continue;
    max=Math.max(max,Math.hypot(pos.x-old.x,pos.y-old.y));
    up=Math.max(up,old.y-pos.y);
    radius=Math.max(radius,Math.abs(pos.r-old.r));
    energy=Math.max(energy,Math.abs(pos.energy-old.energy));
    if(Math.abs(pos.x-old.x)>Math.abs(dx))dx=pos.x-old.x;
   }
   return {travel:round(max),dx:round(dx),lift:round(up),radius:round(radius),energy:round(energy)}
  };
  const {still,shoulder,left,right,quiet,voice}=results;
  const cost=Object.values(results).flatMap(g=>g.cost).sort((a,b)=>a-b);
  const scores={};
  for(const [mode,run] of Object.entries(results)){
   const ref=mode==='voice'?quiet:still,m=peaks(run,ref,'main'),r=peaks(run,ref,'reply');
   scores[mode]={event:run.detect||'-',delayMs:run.responseMs??'-',mainDx:m.dx,mainRise:m.lift,replyMove:r.travel,replyDr:r.radius,replyGain:r.energy,signature:run.signature,frames:run.frames};
  }
  const separation=peaks(left,right,'main').travel;
  console.log('Synthetic pose + amplitude, 405 × 720 stage, 30 Hz clock and 15 Hz pose IDs. No media or inference.');
  console.table(scores);
  console.log({tiltSeparation:separation,paintedFrames:cost.length,stepAndPaintCpuP95Ms:round(cost[Math.ceil(cost.length*.95)-1])});
  for(const [mode,r] of Object.entries(results)){
   assert(r.done&&r.mist&&r.main[0],mode+' needs immediate feedback, signature and completion');
   assert.equal(r.frames,still.frames);assert.equal(r.release,still.release)
  }
  assert(!still.detect&&!quiet.detect&&!voice.detect);
  assert.equal(shoulder.detect,'shoulder');assert.equal(left.detect,'tilt');assert.equal(right.detect,'tilt');
  assert.equal(voice.signature,'voice');assert.notEqual(quiet.signature,'voice');
  assert(scores.shoulder.mainRise>20,'Shoulder boost should exceed 20 stage units');
  assert(separation>5,'Opposite tilts should yield distinct main paths');
  assert(scores.voice.replyMove+scores.voice.replyDr>2,'Voice should move or swell the small pearl');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
