'use strict';
// PORT=5210 node start.cjs
// NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules" node qa/counterfactual.cjs
// Optional: --times=1.58,2.05,2.95,4.18 --flat --full
// All cases share a fixed portrait. The simulated pose and amplitude are
// inputs to the production player, never to the portrait or physical devices.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const args=process.argv.slice(2);
const requested=(args.find(v=>v.startsWith('--times='))?.slice(8)||'1.58,2.05,2.95,4.18').split(',').map(Number);
assert(requested.length===4&&requested.every((n,i)=>n>=.04&&n<=5.3&&(!i||n-requested[i-1]>.04)),
  '--times requires four ascending times from 0.04 to 5.3 seconds, at least two ticks apart');
const settings={requested,flat:args.includes('--flat'),full:args.includes('--full')};
const base=path.resolve(__dirname,settings.flat?'counterfactual-flat':'counterfactual');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
   args:['--mute-audio','--disable-background-networking']});
 try{
   const page=await browser.newPage({permissions:[],serviceWorkers:'block'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/^https?:/,route=>new URL(route.request().url()).origin==='http://127.0.0.1:5210'?route.continue():route.abort());
   await page.addInitScript(()=>{
     window.hardwareRequests=0;
     const fail=()=>{window.hardwareRequests++;throw Error('Hardware and pose workers are disabled in this test')};
     Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:fail,getDisplayMedia:fail}});
     window.Worker=class {constructor(){fail()}};
     window.requestAnimationFrame=()=>0;
   });
   await page.goto('http://127.0.0.1:5210/?glow=1');
   await page.waitForFunction(()=>!document.querySelector('#send').disabled,null,{polling:75});
   const result=await page.evaluate(async({requested,flat,full})=>{
     await document.fonts.ready;
     const W=405,H=720,fps=30,ref=photoPose(),offset=37.5;
     const ticks=requested.map(t=>Math.round(t*fps));
     const round=n=>Math.round(n*1000)/1000;
     const seconds=ticks.map(n=>round(n/fps));
     function surface(width,height){
       const c=document.createElement('canvas');c.width=width;c.height=height;
       return c.getContext('2d',{alpha:false,willReadFrequently:true})
     }
     const scene=surface(W,H),pen=surface(W,H),sheet=surface(1100,2000);
     scene.fillStyle='#191f2b';scene.fillRect(0,0,W,H);
     if(!flat){
       const url=document.querySelector('.avatar').style.backgroundImage.match(/url\(["']?(data:[^"')]+)["']?\)/);
       if(!url)throw Error('Warm-room portrait was not ready');
       const image=new Image();image.src=url[1];await image.decode();
       const {tx,ty,z}=sampleView();
       scene.drawImage(image,tx-offset,ty,480*z,720*z);
     }
     const labels={still:'静止 · 关麦',shoulder:'抬肩 · 关麦',tilt:'向右歪头 · 关麦',voice:'静止 · 模拟音量'};
     sheet.fillStyle='#161719';sheet.fillRect(0,0,1100,2000);
     sheet.fillStyle='#ffdfb8';sheet.font='600 17px sans-serif';
     const left=i=>13+271*i;
     seconds.forEach((s,i)=>sheet.fillText(s.toFixed(2)+' s',left(i),25));
     const levels=[[.48,1.79],[1.92,2.31],[2.68,3.17],[3.82,4.47]];
     function volume(t,lateMuted){
       for(const [lo,hi] of levels){
         if(t<lo||t>=hi||lateMuted&&lo>3.8)continue;
         return (.81+.16*Math.sin(15.3*t))*Math.min(1,(t-lo)/.07,(hi-t)/.07)
       }
       return 0
     }
     // Exclude both bubble interiors and their brightest rims from the
     // difference masks. The comparison must capture more than a larger pearl.
     let bubbles=[];
     for(const [name,index] of [['chorusPearl',1],['paintReplyPearl',0]]){
       const draw=window[name];
       window[name]=function(c,...args){
         if(c===pen&&c.globalAlpha>.03){
           const b=args[index];bubbles.push({x:b.x,y:b.y,r:b.r*1.5+3})
         }
         return draw.call(this,c,...args)
       }
     }
     const captures={},trials={};
     for(const mode of [...Object.keys(labels),'quiet','lateMuted']){
       // 'quiet' controls for enabling audio. 'lateMuted' matches all vocal
       // input before the mist to isolate the last pulse from stored ink.
       const row=Object.keys(labels).indexOf(mode);
       const top=35+row*489;
       if(row>=0)sheet.fillText(labels[mode]+'    /    ×10',13,top+19);
       const audio=['voice','quiet','lateMuted'].includes(mode);
       const gift=LiveGift.live(()=>.8),frames=captures[mode]=[],events=[];
       const emit=gift.emit;
       gift.emit=function(type,...rest){
         events.push({type,seconds:round(this.elapsed)});
         return emit.call(this,type,...rest)
       };
       gift.offer(10,'Luna',{direct:true,group:true,rare:false,senderId:1});
       let frame=0;
       for(;frame<210&&!gift.done;frame++){
         const t=frame/fps,sampleId=Math.floor(frame/2),pTime=sampleId/15;
         const movement=Math.max(0,Math.min(1,(pTime-1.18)/.16,(1.92-pTime)/.21));
         const lift=mode==='shoulder'?movement:0,tilt=mode==='tilt'?movement:0;
         const pose={...ref,quality:1,leftQuality:1,rightQuality:1,sampleId,
           moving:[tilt>0,lift>0,false],ly:ref.ly-ref.rx*.23*lift,roll:.27*tilt};
         const level=audio&&mode!=='quiet'?volume(t,mode==='lateMuted'):0;
         gift.step(1/fps,pose,level,audio);
         const column=ticks.indexOf(frame+1);
         if(!full&&column<0&&frame%6!==0)continue;
         bubbles=[];
         pen.save();pen.drawImage(scene.canvas,0,0);pen.translate(-offset,0);gift.paint(pen,pose);pen.restore();
         if(column<0)continue;
         frames.push({data:pen.getImageData(0,0,W,H).data,bubbles,level:round(level)});
         if(row>=0)sheet.drawImage(pen.canvas,left(column),top+27,258,459)
       }
       trials[mode]={events,frames:frame,done:gift.done,signature:gift.signature,levels:frames.map(f=>f.level)}
     }
     function measure(a,b){
       const excluded=a.bubbles.concat(b.bubbles);
       const sums={crown:[0,0,0,0],perimeter:[0,0,0,0]};
       for(let y=45;y<562;y++)for(let i=0;i<W;i++){
         const x=i+offset+.5,dx=Math.abs(x-ref.cx),dy=y-ref.cy;
         const crown=dx<ref.rx*.88&&dy<-ref.ry*.78;
         // Do not count the signature itself as peripheral voice feedback.
         const perimeter=dy>-.52*ref.ry&&((dx>ref.rx*.95&&dy<ref.ry*1.98)||
           (dy>1.32*ref.ry&&Math.abs(y-(x<ref.cx?ref.ly:ref.sy))<82));
         if(!crown&&!perimeter)continue;
         if(excluded.some(b=>(b.x-x)**2+(b.y-y)**2<=b.r*b.r))continue;
         const total=crown?sums.crown:sums.perimeter,j=4*(y*W+i);
         const dr=a.data[j]-b.data[j],dg=a.data[j+1]-b.data[j+1],db=a.data[j+2]-b.data[j+2];
         const change=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db));
         total[0]++;total[1]+=change>=12;total[2]+=change;total[3]+=.213*dr+.715*dg+.072*db;
       }
       const metrics={};
       for(const [name,[n,changed,delta,gain]] of Object.entries(sums)){
         metrics[name]={pixels:n,changed,percent:round(100*changed/n),meanAbs:round(delta/n),lumaGain:round(gain/n)}
       }
       return metrics
     }
     const differences=[];
     for(const control of ['still','quiet','lateMuted']){
       for(const [i,t] of seconds.entries()){
         const {crown,perimeter}=measure(captures.voice[i],captures[control][i]);
         differences.push({control,t,crown,perimeter})
       }
     }
     return {image:sheet.canvas.toDataURL('image/jpeg',.94).split(',')[1],trials,seconds,differences,hardwareRequests:window.hardwareRequests}
   },settings);
   const {image,...report}=result;
   fs.writeFileSync(base+'.jpg',Buffer.from(image,'base64'));
   fs.writeFileSync(base+'.json',JSON.stringify({...settings,...report,errors},null,2));
   for(const [mode,run] of Object.entries(report.trials))console.log(mode,run.events.map(e=>e.type+'@'+e.seconds).join(' '));
   console.table(report.differences.map(({control,t,crown,perimeter})=>({
     control,t,crownPct:crown.percent,crownDelta:crown.meanAbs,crownGain:crown.lumaGain,
     bodyPct:perimeter.percent,bodyDelta:perimeter.meanAbs,bodyGain:perimeter.lumaGain
   })));
   console.log(base+'.jpg',base+'.json');
   assert.equal(report.hardwareRequests,0);assert.deepEqual(errors,[]);
   const {still}=report.trials;
   for(const [mode,run] of Object.entries(report.trials)){
     assert(run.done&&run.frames===still.frames,mode+' should finish on the automatic schedule');
     const motions=run.events.filter(e=>['shoulder','tilt'].includes(e.type)).map(e=>e.type);
     assert.deepEqual(motions,['shoulder','tilt'].includes(mode)?[mode]:[],mode+' motion events')
   }
   const paired=report.differences.filter(d=>d.control==='quiet');
   if(!args.some(s=>s.startsWith('--times='))){
     assert(paired.some(d=>d.t<2.5&&d.crown.changed>0),'No crown change during the fall or rebound');
     assert(paired.some(d=>d.t>2.5&&d.t<3.5&&d.perimeter.changed>0),'No perimeter change during the wave');
     const late=report.differences.find(d=>d.control==='lateMuted'&&d.t>3.8);
     assert.equal(late.perimeter.changed,0,'Late singing must leave the mirror perimeter clear')
   }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
