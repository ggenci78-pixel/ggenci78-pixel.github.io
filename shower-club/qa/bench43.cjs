'use strict';
// Real-time 60 second run of the production sampler, tracker and loop.
// Synthetic camera and microphone only. No landmark or pose injection.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const os=require('node:os');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio']});
 try{
   const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/^https?:/,r=>new URL(r.request().url()).origin==='http://127.0.0.1:5207'?r.continue():r.abort());
   await p.addInitScript(()=>{
     const sources=window.testInputs={tracks:[],runs:0};
     Object.defineProperty(navigator,'mediaDevices',{value:Object.freeze({
       async getUserMedia(o){
         let stream;
         if(o.video&&o.audio===false)stream=sources.cam.captureStream(24);
         else if(o.audio&&o.video===false){
           const ctx=sources.ctx=new AudioContext(),sink=ctx.createMediaStreamDestination();
           const gain=ctx.createGain(),osc=ctx.createOscillator();
           osc.frequency.value=310;gain.gain.value=0;osc.connect(gain).connect(sink);
           await ctx.resume();osc.start();stream=sink.stream;
           // A fixed diagnostic signal with pauses, routed to the test stream only.
           for(let i=0;i<68;i++){
             const t=ctx.currentTime+1.13*i;
             gain.gain.setValueAtTime(0,t);
             gain.gain.linearRampToValueAtTime(.13,t+.11);
             gain.gain.linearRampToValueAtTime(.042,t+.51);
             gain.gain.linearRampToValueAtTime(0,t+.72)
           }
         }else throw Error('Unexpected input request');
         sources.tracks.push(...stream.getTracks());return stream
       }
     })})
   });
   await p.goto('http://127.0.0.1:5207/?glow=1&auto=1&practice=1&show=voice');
   await p.waitForSelector('#daySample:enabled');
   await p.evaluate(async image=>{
     const img=new Image();img.src='data:image/webp;base64,'+image;await img.decode();
     const cam=testInputs.cam=document.createElement('canvas');cam.width=540;cam.height=960;
     const c=cam.getContext('2d'),k=Math.max(540/img.width,960/img.height);
     const draw=()=>c.drawImage(img,(540-img.width*k)/2,(960-img.height*k)/2,k*img.width,k*img.height);
     draw();setInterval(draw,38)
   },fs.readFileSync('art/daylight.webp').toString('base64'));
   const click=id=>p.locator('#'+id).click();
   await click('camera');await p.waitForFunction(()=>document.querySelector('#track').textContent.includes('头肩跟随中'));
   await click('microphone');await p.waitForFunction(()=>parseInt(document.querySelector('#meter').style.getPropertyValue('--level'))>20);
   await click('tools');await p.locator('#developer summary').click();await click('bench');
   await p.waitForFunction(()=>!document.querySelector('#report').disabled,null,{timeout:90000,polling:250});
   await click('tools');
   const [dl]=await Promise.all([p.waitForEvent('download'),click('report')]);
   const result=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
   await click('close');
   await click('quit');
   await p.waitForFunction(()=>testInputs.tracks.every(t=>t.readyState==='ended'));
   const report={processor:os.cpus()[0].model,arch:os.arch(),system:os.type()+' '+os.release(),browser:'Chrome '+b.version()+' headless',
     input:'540x960, 24 fps canvas capture of fixed daylight.webp, periodic synthetic microphone amplitude, real local Pose Lite worker, looping x10',
     excludes:'Physical camera, microphone, display latency and human motion accuracy',result,errors};
   console.log(report);
   fs.writeFileSync('qa/bench46.json',JSON.stringify(report,null,2)+'\n');
   assert.deepEqual(errors,[]);assert.equal(result.tracker,'pose');assert(result.poseFrames>0);
   assert(result.frames>100&&result.seconds>=60)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
