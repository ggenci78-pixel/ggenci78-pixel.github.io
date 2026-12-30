'use strict';
// Check local exposure and shoulder suppression with the real tracking worker.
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
   p.setDefaultTimeout(120000);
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
   await p.goto((process.env.URL||'https://ggenci78-pixel.github.io/shower-club/')+'?glow=1&auto=1&practice=1&show=voice&tier=5&v=50');
   await p.waitForSelector('#demo:enabled');
   assert.equal(await p.locator('#warmSample').getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('#modes button').count(),2);
   assert.equal(await p.locator('#guide .noticed').count(),0);
   assert.equal(await p.evaluate(()=>testInputs.tracks.length),0);
   await p.evaluate(()=>{
     window.noticed=new Set();
     new MutationObserver(rows=>rows.forEach(({target})=>{
       if(target.classList.contains('noticed'))window.noticed.add(target.id)
     })).observe(document.getElementById('guide'),{attributes:true,subtree:true,attributeFilter:['class']})
   });
   assert.equal(await p.locator('#demo').innerText(),'暖房样片');
   assert.match(await p.locator('#source').textContent(),/样片 · 模拟音量/);
   await p.click('#send');
   await p.waitForFunction(()=>document.querySelector('#source').textContent==='样片 · 模拟音量');
   await p.evaluate(async image=>{
     const img=new Image();img.src='data:image/webp;base64,'+image;await img.decode();
     const cam=testInputs.cam=document.createElement('canvas');cam.width=540;cam.height=960;
     const c=cam.getContext('2d'),k=Math.max(540/img.width,960/img.height);
     const draw=()=>c.drawImage(img,(540-img.width*k)/2,(960-img.height*k)/2,k*img.width,k*img.height);
     draw();setInterval(draw,38)
   },fs.readFileSync('art/daylight.webp').toString('base64'));
   const click=id=>p.locator('#'+id).click();
   await p.evaluate(()=>{window.firstGift=0;const orig=LiveGift.prototype.begin;LiveGift.prototype.begin=function(...a){const f=orig.apply(this,a);if(!window.firstGift)window.firstGift=performance.now();return f}});
   assert(await p.evaluate(()=>document.scripts[0].textContent.includes('function drawLips')));const now=await p.evaluate(()=>performance.now());await click('camera');await p.evaluate(()=>{let t=document.querySelector('#track');new MutationObserver(()=>console.log('status',t.textContent)).observe(t,{childList:true,subtree:true})});await p.waitForFunction(()=>window.firstGift>0,null,{timeout:5000});const onset=(await p.evaluate(()=>window.firstGift))-now;console.log('first rehearsal',onset);assert(onset<2200);
   await p.waitForFunction(()=>document.querySelector('#track').textContent.includes('头肩跟随中'));
   assert.match(await p.locator('#source').textContent(),/未开麦/);
   await click('microphone');await p.waitForFunction(()=>parseInt(document.querySelector('#meter').style.getPropertyValue('--level'))>20);

   await p.evaluate(()=>{
     const previous=LiveGift.prototype.step;
     window.liveMotion={frames:0,exposureFrames:0,shoulder:0,heard:0,peak:0};
     LiveGift.prototype.step=function(...args){
       const state=window.liveMotion;
       const before=this.q?.response?.shoulder;
       const val=previous.apply(this,args);state.frames++;
       if(this.q?.response?.heard&&this.q.impact&&this.elapsed-this.q.landedSec>.35)state.heard++;
       state.peak=Math.max(state.peak,this.q?.response?.level||0);
       if(args[1]?.exposure?.length===1536)state.exposureFrames++;
       if(this.q?.response?.shoulder&&before!==this.q.response.shoulder)state.shoulder++;
       return val
     }
   });
   await p.waitForFunction(()=>liveMotion.frames>=95&&liveMotion.exposureFrames>5&&liveMotion.heard>=4,null,{timeout:15000});
   const measured=await p.evaluate(()=>liveMotion);console.log('No bounce during fixed camera + modulated mic',measured);assert.equal(measured.shoulder,0);
   assert.match(await p.locator('#source').textContent(),/已开麦/);
   assert(measured.peak>.25);
   await p.waitForFunction(()=>window.noticed.has('guideVoice'),null,{timeout:5000});
   assert.deepEqual(await p.evaluate(()=>Array.from(window.noticed)),['guideVoice']);
   assert.equal(await p.locator('#guideTitle').innerText(),'让发顶和双肩入镜');
   if(process.env.RECORD_FIXTURE){
     assert(!await p.isChecked('#includeMic'));
     for(const audio of [false,true]){
       if(audio){await click('tools');await p.check('#includeMic');await p.keyboard.press('Escape')}
       await click('tools');await click('record');
       await p.waitForFunction(()=>document.querySelector('#record').getAttribute('aria-pressed')==='true');
       await p.waitForTimeout(4300);
       const old=await p.locator('#take').getAttribute('href');
       await click('endTake');
       await p.waitForFunction(old=>{
         const link=document.querySelector('#take');return !link.hidden&&link.getAttribute('href')!==old
       },old);
       const [file]=await Promise.all([p.waitForEvent('download'),click('take')]);
       const format=file.suggestedFilename().split('.').pop();
       await file.saveAs('qa/record-'+(audio?'level':'silent')+'.'+format);
       console.log('saved synthetic output',format,audio)
     }
     await p.setViewportSize({width:390,height:844});
     await p.waitForTimeout(230);await p.screenshot({path:'qa/small50.jpg'});
   }
   const detail=await p.evaluate(()=>({secure:isSecureContext,model:document.querySelector('#track').textContent,level:document.querySelector('#meter').style.getPropertyValue('--level')}));
   await click('quit');await p.waitForFunction(()=>testInputs.tracks.every(t=>t.readyState==='ended'));
   await p.waitForFunction(()=>document.querySelector('#source').textContent==='样片 · 模拟音量');
   assert.equal(await p.locator('#warmSample').getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('#guide .noticed').count(),0);
   assert(detail.secure);assert.deepEqual(errors,[]);console.log('Pose tracking and synthetic microphone OK, released both inputs',detail)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})