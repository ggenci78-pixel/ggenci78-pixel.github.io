'use strict';
// UI test with pose samples injected at the engine boundary. A canvas track and short amplitude pulses are connected
// to a MediaStream destination only. No hardware, output device or order API.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--disable-background-networking']});
try{
 const p=await b.newPage({viewport:{width:1440,height:900},permissions:[],serviceWorkers:'block'});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 p.setDefaultTimeout(28000);
 await p.addInitScript(()=>{
   const q=window.synth={calls:[],tracks:[],events:[],peak:0,beats:0,rounds:0,paid:0,sigs:[],captured:{},captions:[]};
   Object.defineProperty(navigator,'mediaDevices',{value:Object.freeze({
     async getUserMedia(opt){
       let src;
       if(opt.video&&opt.audio===false){
         q.calls.push('video'); src=q.cam.captureStream(24)
       }else if(opt.audio&&opt.video===false){
         q.calls.push('mic');const ctx=q.ctx=new AudioContext();
         const srcNode=ctx.createOscillator(),gain=q.gain=ctx.createGain(),sink=ctx.createMediaStreamDestination();
         srcNode.frequency.value=310;gain.gain.value=0;srcNode.connect(gain).connect(sink);
         await ctx.resume();srcNode.start();src=sink.stream
       }else throw Error('Unsupported');
       q.tracks.push(...src.getTracks());return src
     }
   })});
 });
 await p.goto('http://127.0.0.1:5206/?glow=1&auto=1&practice=1');
 await p.waitForSelector('#daySample:enabled');
 await p.evaluate(async data=>{
   const im=new Image();im.src='data:image/webp;base64,'+data;await im.decode();
   const q=window.synth,c=q.cam=document.createElement('canvas');c.width=540;c.height=960;
   const pen=c.getContext('2d'),k=Math.max(540/im.width,960/im.height);
   const draw=()=>pen.drawImage(im,(540-im.width*k)/2,(960-im.height*k)/2,k*im.width,k*im.height);draw();setInterval(draw,37);
   const viewer=document.getElementById('viewer'),screen=document.getElementById('screen');
   const check=text=>{
     if(q.rounds===2&&/触发|歪头|抬肩|肩抬起|肩头水花|水珠转向|听见你了|水光随|声音回应|声纹随音量/.test(text)){
       if(!q.captions.includes(text))q.captions.push(text)
     }
   };
   // Catch even momentary captions between the two screenshots.
   new MutationObserver(()=>check(viewer.innerText)).observe(viewer,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
   const context=screen.getContext('2d');
   for(const method of ['fillText','strokeText']){
     const original=context[method];
     context[method]=function(text,...args){check(text);return original.call(this,text,...args)}
   }
   // Hold the next studio tick only after the selected frame is fully
   // rendered. Screenshot latency must not shift the visual comparison.
   const request=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=callback=>{
     if(callback.name==='loop'&&q.capture){
       q.resume=()=>{q.capture=null;q.resume=null;request(callback)};
       return 0
     }
     return request(callback)
   };
   const step=LiveGift.prototype.step,begin=LiveGift.prototype.begin;
   LiveGift.prototype.begin=function(n,name,opt,...tail){
     if(opt.eventId!=null)q.paid++;
     else if(!opt.practice&&opt.direct)q.rounds++;
     return begin.call(this,n,name,opt,...tail)
   };
   LiveGift.prototype.step=function(dt,pose,level,hasAudio){
     const t=this.elapsed;
     if(q.rounds===2&&q.gain){
       const up=t>=.85&&t<1.55,turn=t>=3.51&&t<4.52;
       pose={...pose,quality:1,leftQuality:1,rightQuality:1,ly:pose.ly-(up?pose.rx*.18:0),roll:turn?.188:0,moving:[turn,up,false],sampleId:Math.floor(t*17)};
     }
     if(q.gain){
       q.gain.gain.value=t>.33&&t<.68||t>1.42&&t<2.26||t>3.62&&t<4.14?.105:0;
       q.peak=Math.max(q.peak,level||0)
     }
     step.call(this,dt,pose,level,hasAudio);
     if(q.rounds===2&&this.q?.response?.move){
       const m=this.q.response.move;
       if(q.events.at(-1)?.at!==m.at)q.events.push({at:m.at,kind:m.kind,dir:m.dir});
       const age=this.elapsed-m.at;
       if(age>=.29&&q.captured[m.kind]===undefined){
         q.captured[m.kind]=Number(age.toFixed(3));q.capture=m.kind
       }
     }
     if(q.gain&&this.q?.response){
      assertReal(this);
      q.beats=Math.max(q.beats,this.q.response.beats.length);
      if(this.signature&&!q.sigs.includes(this.signature))q.sigs.push(this.signature)
     }
     function assertReal(g){if(g.rehearsal)throw Error('sample signal leaked to camera')}
   }
 },fs.readFileSync('art/daylight.webp').toString('base64'));
 const click=k=>p.locator('#'+k).click();
 await p.screenshot({path:'qa/warm41.jpg',quality:90});
 await click('camera');
 await p.waitForFunction(()=>synth.rounds===1);
 await click('microphone');
 for(const [kind,file] of [['shoulder','shoulder41'],['tilt','turn41']]){
   await p.waitForFunction(k=>synth.capture===k&&!!synth.resume,kind,{polling:30});
   const age=await p.evaluate(k=>synth.captured[k],kind);
   assert(age>=.29&&age<=.41,'unexpected capture time for '+kind+' '+age);
   await p.screenshot({path:'qa/'+file+'.jpg',quality:90});
   await p.evaluate(()=>synth.resume())
 }
 await p.waitForFunction(()=>synth.rounds>=3);
 const result=await p.evaluate(()=>({events:synth.events,captured:synth.captured,captions:synth.captions}));
 console.log('reactions',result);
 assert.deepEqual(result.events.map(e=>e.kind),['shoulder','tilt']);
 assert.deepEqual(result.events.map(e=>e.dir),[-1,1]);
 assert.equal(await p.locator('#felt,#feltText').count(),0);
 assert.deepEqual(result.captions,[]);
 const summary=()=>p.evaluate(()=>{const {calls,peak,beats,rounds,paid,sigs}=synth;return {calls,peak,beats,rounds,paid,sigs}});
 let now=await summary();console.log(now);assert.deepEqual(now.calls,['video','mic']);assert.equal(now.paid,0);
 assert(now.peak>.25&&now.beats>0);assert(now.sigs.includes('voice'));
 await p.getByRole('button',{name:'停止循环'}).click();
 await p.waitForFunction(()=>document.getElementById('action').textContent==='重播特效');
 await click('send');await p.waitForFunction(()=>synth.paid===1);
 await click('quit');
 await p.waitForFunction(()=>synth.tracks.every(t=>t.readyState==='ended'));
 console.log('Stopped all tracks, one order',await summary(),errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

