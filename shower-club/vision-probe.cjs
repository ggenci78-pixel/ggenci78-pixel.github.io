// Real MediaPipe CPU inference on a synthetic, silent camera stream. No device
// requests are forwarded. Optional: install Playwright and set CHROME_PATH.
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const os=require('node:os');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const file=f=>path.join(__dirname,f);
const read=name=>fs.readFileSync(file(name),'utf8');
const types={'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const url=req.url.slice(1);
 if(!url){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Pose test</title><link rel="icon" href="data:,">');return}
 if(!/^(vision\/(?:wasm\/)?[\w.-]+|art\/portrait.webp)$/.test(url)||url.includes('..')||!fs.existsSync(file(url))){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(url)]||'application/octet-stream'});fs.createReadStream(file(url)).pipe(res)
});
(async()=>{
 const app='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const executablePath=process.env.CHROME_PATH||(fs.existsSync(app)?app:undefined);
 const b=await chromium.launch({executablePath,headless:true,args:['--use-fake-device-for-media-stream']});
 try{
 await new Promise((r,e)=>{server.once('error',e);server.listen(0,'127.0.0.1',r)});
 const p=await b.newPage();
 p.on('pageerror',e=>console.error(e));
 await p.goto('http://127.0.0.1:'+server.address().port);
 await p.addScriptTag({content:[read('water.js'),read('gift.js'),read('input.js')].join('\n;\n')});
 const result=await p.evaluate(async()=>{
 const img=new Image();img.src='art/portrait.webp';await img.decode();
 const c=document.createElement('canvas');c.width=540;c.height=960;
 const ctx=c.getContext('2d'),sw=img.width*960/img.height;
 let angle=0,blank=false;
 function draw(){
   ctx.save();ctx.fillStyle='#4742a1';ctx.fillRect(0,0,540,960);
   ctx.translate(270,440);ctx.rotate(angle);
   if(!blank)ctx.drawImage(img,-sw/2,-440,sw,960);ctx.restore()
 }
 draw();
 const stream=c.captureStream(30),timer=setInterval(draw,33);
 Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(){return stream}}});
 const input=new LiveInput(),event=new GiftReply();
 if(!await input.camera())throw Error(input.error);
 let prev=performance.now(),last=0,mode='warm',p,events=[],trace=[],speeds=[],activeGesture='';
 const sample=async(n,fn)=>{
   const start=performance.now(),row=[];
   while(row.length<n){
     if(performance.now()-start>22000)throw Error('Pose test timeout '+input.trackerNote);
     if(input.trackerMode==='local'&&!mode.startsWith('fallback'))throw Error(input.trackerNote);
     await new Promise(r=>setTimeout(r,30));
     const now=performance.now(),dt=Math.min(.15,(now-prev)/1000);prev=now;
     p=input.step(dt);
     const kind=event.gesture(p,p.quality<.22,dt);
     if(kind&&kind!==activeGesture)events.push([mode,kind]);
     activeGesture=kind;
     if(p.sampleId===last||input.trackerMode==='loading')continue;
     last=p.sampleId;
     if(fn)fn(row.length);
     if(row.length||p.quality>0||mode==='blank')row.push(p);
     if(mode!=='warm'&&!mode.startsWith('fallback')&&input.inferenceMs)speeds.push(input.inferenceMs);
   }
   trace.push({mode,samples:n,valid:row.filter(x=>x.quality>.22).length,
    firstSignalChange:row.findIndex(x=>mode==='blank'?x.quality<.22:x.quality>.22)+1,
    finalRoll:+p.roll.toFixed(2),rx:Math.round(p.rx),cy:Math.round(p.cy),quality:+p.quality.toFixed(2)});
 };
 try{
 await sample(9);
 mode='neutral';event.rebase();await sample(30);
 mode='rotation';await sample(19,i=>{angle=Math.min(.34,(i+1)*.061)});
 mode='blank';blank=true;await sample(10);
 mode='return';blank=false;angle=0;await sample(10);
 const engine=input.trackerMode,session=input.session;
 // Exercise the same failure path used for browsers without worker support.
 session.fail('test');
 const terminated=!session.worker;
 mode='fallback';event.rebase();await sample(12);
 mode='fallbackRotation';await sample(18,i=>{angle=Math.min(.34,(i+1)*.041)});
 speeds=speeds.sort((a,b)=>a-b);
 return {trace,events,engine,terminated,n:speeds.length,medianMs:speeds[Math.floor(speeds.length*.5)],p95Ms:speeds[Math.ceil(speeds.length*.95)-1],sortedWorkerMs:speeds};
 }finally{input.dispose();clearInterval(timer)}
 });
 assert.equal(result.engine,'pose');
 assert.equal(result.terminated,true);
 assert.equal(result.trace.find(x=>x.mode==='blank').quality,0);
 assert(result.trace.find(x=>x.mode==='return').quality>.22);
 assert.equal(result.events.some(([mode])=>['neutral','blank','return','fallback'].includes(mode)),false);
 assert.deepEqual(result.events.find(([mode])=>mode==='rotation'),['rotation','tilt']);
 assert.deepEqual(result.events.find(([mode])=>mode==='fallbackRotation'),['fallbackRotation','tilt']);
 const report={
   test:'node vision-probe.cjs',
   browser:'Headless Chromium '+b.version(),node:process.version,
   os:os.type()+' '+os.release()+' '+os.arch(),cpu:os.cpus()[0].model,
   source:'Synthetic silent camera stream. Existing art/portrait.webp at 540 × 960, 30 fps. No physical device.',
   protocol:'9 warm-up, 30 still, 19 rotation (0 to 0.34 radians), 10 solid color, 10 return. Repeat still and rotation after forcing local fallback.',
   metric:'CPU Pose Lite worker with silhouette, 288 × 512. Per-sample inference time excludes warm-up, browser transfer and rendering. Unit is ms. Trigger test uses GiftReply.gesture. One run, no estimate of human detection accuracy.',
   ...result
 };
 console.log(JSON.stringify(report,null,2));
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
