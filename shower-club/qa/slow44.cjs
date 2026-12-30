'use strict';
// Cold start regression. Delay the pose worker for 16.5 seconds.
// Synthetic camera and microphone only. No landmark or pose injection.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');

(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio']});
 try{
   const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const start=Date.now();
   const info=(...msg)=>console.log(((Date.now()-start)/1000).toFixed(2),...msg);
   p.on("response",r=>info(r.status(),r.url().split('shower-club/').pop().slice(0,80),r.headers()['content-type']));
   p.on("requestfinished",r=>info("done",r.url().split('shower-club/').pop().slice(0,80)));
   p.on("requestfailed",r=>info("fail",r.failure(),r.url().slice(0,120)));
   p.on("console",c=>info('msg',c.text().slice(0,200)));
   p.on("worker",w=>info("worker",w.url()));
   p.setDefaultTimeout(60000);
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
   await p.route('**/vision/pose.worker.js*',async r=>{await new Promise(d=>setTimeout(d,16500));await r.continue()});
   await p.goto('http://127.0.0.1:5209/?glow=1&auto=1&practice=1&show=voice');
   await p.waitForSelector('#daySample:enabled');
   await p.evaluate(async image=>{
     const img=new Image();img.src='data:image/webp;base64,'+image;await img.decode();
     const cam=testInputs.cam=document.createElement('canvas');cam.width=540;cam.height=960;
     const c=cam.getContext('2d'),k=Math.max(540/img.width,960/img.height);
     const draw=()=>c.drawImage(img,(540-img.width*k)/2,(960-img.height*k)/2,k*img.width,k*img.height);
     draw();setInterval(draw,38)
   },fs.readFileSync('art/daylight.webp').toString('base64'));
   const click=id=>p.locator('#'+id).click();
   await p.evaluate(()=>{window.firstGift=0;const orig=LiveGift.prototype.begin;LiveGift.prototype.begin=function(...a){const f=orig.apply(this,a);if(!window.firstGift)window.firstGift=performance.now();return f}});
   const now=await p.evaluate(()=>performance.now());await click('camera');await p.evaluate(()=>{let t=document.querySelector('#track');new MutationObserver(()=>console.log('status',t.textContent)).observe(t,{childList:true,subtree:true})});await p.waitForFunction(()=>window.firstGift>0,null,{timeout:5000});const onset=(await p.evaluate(()=>window.firstGift))-now;console.log('first gift',onset);assert(onset<2200);
   await p.waitForFunction(()=>document.querySelector('#track').textContent.includes('头肩跟随中'));
   await click('microphone');await p.waitForFunction(()=>parseInt(document.querySelector('#meter').style.getPropertyValue('--level'))>20);

   const detail=await p.evaluate(()=>({secure:isSecureContext,model:document.querySelector('#track').textContent,level:document.querySelector('#meter').style.getPropertyValue('--level')}));
   await click('quit');await p.waitForFunction(()=>testInputs.tracks.every(t=>t.readyState==='ended'));
   assert(detail.secure);assert.deepEqual(errors,[]);console.log('Late Pose takeover and synthetic microphone OK, released both inputs',detail)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})