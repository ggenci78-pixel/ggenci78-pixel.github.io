'use strict';
// From this project folder run node qa/move49.cjs 5208 5209 (local servers).
// A camera pan, not a head turn. The synthetic portrait moves as one rigid
// body. A small greyscale marker at the lower corner encodes the displayed
// video displacement to avoid counting captureStream delay as tracking lag.
// No hardware access, fabricated pose landmarks, or scripted gesture events.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const digest=data=>require('node:crypto').createHash('sha256').update(data).digest('hex').slice(0,16);
const image=fs.readFileSync('art/daylight.webp').toString('base64');
async function trial(browser,port){
 const p=await browser.newPage({permissions:[],viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   const test=window.panTest={rows:[],t:Infinity,shoulders:0,tilts:0,frames:0,lost:0};
   Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(o){
     if(!o.video||o.audio!==false)throw Error('Synthetic video only');
     const stream=test.cam.captureStream(30);
     test.track=stream.getVideoTracks()[0];return stream
   }}})
 });
 const page=await p.goto('http://127.0.0.1:'+port+'/?glow=1&auto=1&practice=1&show=voice&tier=5');
 const html=digest(await page.body()),motionSource=digest(await (await p.request.get('http://127.0.0.1:'+port+'/vision/motion.mjs')).body());
 await p.waitForSelector('#daySample:enabled');
 await p.evaluate(async image=>{
   const test=window.panTest;
   const img=new Image();img.src='data:image/webp;base64,'+image;await img.decode();
   const cam=test.cam=document.createElement('canvas');cam.width=540;cam.height=960;
   const c=cam.getContext('2d'),z=1.16*Math.max(540/img.width,960/img.height);
   const swatch=document.createElement('canvas');swatch.width=swatch.height=1;
   const marker=swatch.getContext('2d',{willReadFrequently:true});
   const draw=()=>{
     const t=(performance.now()-test.t)/1000-1.4;
     const x=t>0&&t<7?30*Math.sin(2*Math.PI*t/3.5):0;
     c.drawImage(img,(540-img.width*z)/2-x*4/3,(960-img.height*z)/2,z*img.width,z*img.height);
     const grey=128+Math.round(3*x);
     c.fillStyle='rgb('+[grey,grey,grey].join(',')+')';c.fillRect(0,950,10,10)
   };
   draw();setInterval(draw,25);
   const step=LiveInput.prototype.step,advance=LiveGift.prototype.step;
   LiveInput.prototype.step=function(dt){
     const pose=step.call(this,dt);
     if(this.mode==='camera'&&performance.now()>=test.t){
       const t=(performance.now()-test.t)/1000-1.4;
       test.frames++;
       if(this.trackerMode!=='pose'||!pose||pose.quality<.22)test.lost++;
       else{
         marker.drawImage(this.video,4,954,1,1,0,0,1,1);
         const x=(marker.getImageData(0,0,1,1).data[0]-128)/3;
         test.rows.push([t,x,pose.cx,pose.cy-crownRadius(pose,0),pose.sampleId])
       }
     }
     return pose
   };
   LiveGift.prototype.step=function(...args){
     const before=this.q?.response?.shoulder,tilt=this.q?.response?.tilt;
     const val=advance.apply(this,args);
     if(performance.now()>=test.t){
       if(this.q?.response?.shoulder&&before!==this.q.response.shoulder){
         test.shoulders++;
         test.events??=[];const [t,x]=test.rows.at(-1)||[],pose=args[1];
         test.events.push({t,x,side:this.q.response.shoulder.dir,cy:pose.cy,ly:pose.ly,sy:pose.sy,rx:pose.rx,moving:pose.moving,rising:pose.rising})
       }
       if(this.q?.response?.tilt&&tilt!==this.q.response.tilt)test.tilts++
     }
     return val
   }
 },image);
 await p.click('#camera');
 await p.waitForFunction(()=>document.querySelector('#track').textContent.includes('头肩跟随中'));
 await p.waitForTimeout(530);
 await p.evaluate(()=>panTest.t=performance.now());
 await p.waitForTimeout(9700);
 const {rows,frames,lost,shoulders,tilts,events}=await p.evaluate(()=>{
    const {rows,frames,lost,shoulders,tilts,events}=panTest;
    panTest.t=Infinity;return {rows,frames,lost,shoulders,tilts,events}
 });
 await p.click('#quit');await p.waitForFunction(()=>panTest.track.readyState==='ended');await p.close();
 assert.deepEqual(errors,[]);
 const initial=rows.filter(([t])=>t<-.12),motion=rows.filter(([t])=>t>.1&&t<7.1);
 assert(initial.length>=8&&motion.length>=60);
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 const rnd=x=>Math.round(x*100)/100;
 const baseX=mean(initial.map(r=>r[2])),baseY=mean(initial.map(r=>r[3])),baseTag=mean(initial.map(r=>r[1]));
 assert(Math.abs(baseTag)<=1);
 const errorsX=motion.map(([,tag,x])=>Math.abs(x-baseX-(tag-baseTag))).sort((x,y)=>x-y);
 const tags=motion.map(r=>r[1]);
 assert(Math.max(...tags)>27&&Math.min(...tags)<-27);
 const stats={port,html,motionSource,browser:browser.version(),frames,lost,uniquePoseSamples:new Set(rows.map(r=>r[4])).size,stillFrames:initial.length,panFrames:motion.length,
    xMeanAbsoluteError:rnd(mean(errorsX)),xP95AbsoluteError:rnd(errorsX[Math.floor(.95*errorsX.length)]),
    stillXDeviation:rnd(mean(initial.map(r=>Math.abs(r[2]-baseX)))),
    crownYDeviation:rnd(mean(motion.map(r=>Math.abs(r[3]-baseY)))),shoulders,tilts,events};
 console.log(stats);return stats
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio']});
 try{
   const ports=process.argv.slice(2).map(Number);if(!ports.length)ports.push(5209);
   for(const port of ports){
     assert(Number.isInteger(port)&&port>1024&&port<65536);
     const data=await trial(b,port);
     const path='qa/'+(process.env.FINAL?'finalMove49-':'move49-')+port+'.json',previous=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):null;
     const trials=previous?(previous.trials||[previous]):[];
     trials.push(data);
     fs.writeFileSync(path,JSON.stringify({fixture:'daylight.webp, ±30 px horizontal camera pan, 2 cycles in 7 s, 405×720 tracker space, relative to static baseline',trials},null,2)+'\n');
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
