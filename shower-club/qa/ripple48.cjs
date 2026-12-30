'use strict';
// Start with PORT=5208 node start.cjs, then node qa/ripple48.cjs.
// Only local fixtures and synthetic signal levels. No camera or audio device.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='http://127.0.0.1:5208';
async function measure(){
  await document.fonts.ready;
  const fps=30,W=405,H=720,offset=37.5;
  const p={...photoPose(),quality:1,roll:0,leftQuality:1,rightQuality:1,moving:[false,false,false]};
  const context=()=>{
    const el=document.createElement('canvas');el.width=W;el.height=H;
    return el.getContext('2d',{willReadFrequently:true})
  };
  const scene=context(),wave=context();
  scene.translate(-offset,0);
  let calls=0;
  // Tap only the wave. Sleeve sparks drawn by sing() and the splash drawn by
  // tide.stage() are not evidence of a ring. Keep production timing and masks.
  window.probeWater=(draw,c,...args)=>{
    if(c!==scene)return draw(c,...args);
    ++calls;
    wave.save();wave.setTransform(c.getTransform());wave.globalAlpha=c.globalAlpha;
    draw(wave,...args);wave.restore();
    c.save();c.resetTransform();c.globalAlpha=1;c.drawImage(wave.canvas,0,0);c.restore()
  };
  const sectors=new Uint8Array(W*H);
  // Clockwise angular distance, starting at the chin, right half first.
  for(let i=0;i<sectors.length;i++){
    const dx=i%W+offset+.5-p.cx,dy=Math.floor(i/W)+.5-p.cy;
    sectors[i]=Math.floor((360+Math.atan2(dx,dy)*180/Math.PI)%360/10)
  }
  const round=x=>Math.round(x*100)/100;
  function capture(){
    scene.clearRect(offset,0,W,H);
    wave.clearRect(0,0,W,H);
    calls=0
  }
  function read(){
    const bins=new Float64Array(36);
    let count=0,power=0;
    if(calls){
      const data=wave.getImageData(0,0,W,H).data;
      for(let i=0;i<sectors.length;i++){
        const a=data[4*i+3];
        if(!a)continue;
        count++;
        // Squared alpha discounts background bloom without relying on tint.
        const w=(a/255)**2;
        power+=w;bins[sectors[i]]+=w
      }
    }
    return {power:round(power),count,coverage:bins.filter(v=>v>=.5).length,bins:Array.from(bins)}
  }
  const onset=80,cut=77,span=30;
  const rows={},trials={};
  for(const mode of ['mute','steady','stop','soft','pulse','mirror','shared']){
    const g=LiveGift.live(()=>.8),tier=['mirror','shared'].includes(mode)?10:5;
    const send=id=>g.offer(tier,'Guest '+id,{direct:true,group:true,rare:false,senderId:id});
    send(1);if(mode==='shared')send(2);
    const log=rows[mode]={},full=mode==='steady'||mode==='mute';
    let frame=0,land=null,first=null,pre=0,mistFrames=0,loudMist=0,maxMist=0,firstMist=null;
    while(!g.done&&frame<260){
      p.sampleId=Math.floor(frame/2);
      const level=mode==='mute'||mode==='stop'&&frame>=cut ? 0 :
        mode==='pulse'&&frame>=onset&&frame<onset+4 ? .98 :
        mode==='soft'||mode==='pulse' ? .22 : .86;
      g.step(1/fps,p,level,mode!=='mute');
      frame++;
      if(g.done)break;
      const mist=(g.canSign||g.groupSign)&&g.mistAge>=0;
      if(g.q.impact)land??=frame;
      const probe=full||mist||frame===80||
        (mode==='stop'&&frame>=cut&&frame<=120)||
        ((mode==='pulse'||mode==='soft')&&frame>=onset&&frame<=onset+span);
      if(!probe)continue;
      capture();g.paint(scene,p);
      const pic=read();log[frame]=pic;
      if(!land)pre=Math.max(pre,pic.count);
      if(first===null&&pic.power>=1)first=frame;
      if(mist){
        firstMist??=frame;mistFrames++;
        if(g.q.response?.level>.4)loudMist++;
        maxMist=Math.max(maxMist,pic.count)
      }
    }
    const keys=Object.keys(log);
    const sample=key=>[Number(key),log[key].power,log[key].coverage];
    trials[mode]={frames:frame,done:g.done,land,firstMist,mistFrames,loudMist,maxMist,
      ...(full?{preLandingPixels:pre,firstVisible:first,delayMs:Math.round((first-land)*1000/fps)}:{}),
      samples:keys.filter(k=>k%8===0&&k>=40&&k<=120&&(!firstMist||k<firstMist)).map(sample)}
  }
  const mean=(mode,from,to)=>{
    let sum=0;
    for(let i=from;i<=to;i++)sum+=rows[mode][i].power;
    return round(sum/(to-from+1))
  };
  const power={};
  for(const mode of ['steady','mute','stop'])power[mode]={crest:mean(mode,77,83),tail:mean(mode,113,119)};
  // Compare a four-frame attack against a soft note with the same onset,
  // sender, pose and phase. Track the moving bright front on both banks.
  const peaks={};
  for(const side of ['left','right']){
    peaks[side]=[];
    for(const angle of [45,90,135]){
      let peak=0,peakMs=null;
      for(let f=onset;f<=onset+span;f++){
        let excess=0;
        for(let i=0;i<18;i++){
          if(Math.abs(i*10+5-angle)>20)continue;
          const k=side==='left'?35-i:i;
          excess+=rows.pulse[f].bins[k]-rows.soft[f].bins[k]
        }
        if(excess>peak){peak=excess;peakMs=Math.round((f-onset)*1000/fps)}
      }
      peaks[side].push({angle,peak:round(peak),peakMs})
    }
  }
  return {fps,canvas:[W,H],signal:{onset,cut,pulseFrames:4},samples:'[frame, sum(alpha²), active 10° sectors]',
    power,peaks,trials,hardwareRequests:window.hardwareRequests}
}
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio','--disable-background-networking'],
    executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const page=await browser.newPage({permissions:[],serviceWorkers:'block'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,async route=>{
      const req=route.request();
      if(new URL(req.url()).origin!==origin)return route.abort();
      if(req.resourceType()!=='document')return route.continue();
      // Wrap the real call in memory. Neither source files nor signal values
      // inside the running renderer are replaced. No test hook in production.
      const response=await route.fetch(),html=await response.text();
      const signature='function wave(c,p,g,k,a,r,wet,voice){';
      assert.equal(html.split(signature).length,2,'Expected one production wave renderer');
      const wrapper='function wave(c,...args){return window.probeWater?window.probeWater(drawMeasuredWave,c,...args):drawMeasuredWave(c,...args)}';
      await route.fulfill({response,body:html.replace(signature,wrapper+'\n'+signature.replace('wave(','drawMeasuredWave('))})
    });
    await page.addInitScript(()=>{
      window.hardwareRequests=0;
      const denied=()=>{window.hardwareRequests++;throw Error('Hardware disabled')};
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:denied,getDisplayMedia:denied}});
      window.Worker=class{constructor(){denied()}};
      window.requestAnimationFrame=()=>0
    });
    const close=process.argv.includes('--close');
    await page.goto(origin+'/?glow=1'+(close?'&light=day&close=1':''));
    await page.waitForSelector('#daySample:enabled');
    if(close)assert(await page.evaluate(()=>photoPose().rx>140&&photoPose().exposure?.length===1536));
    await page.waitForFunction(()=>!document.querySelector('#send').disabled,null,{polling:60});
    const result=await page.evaluate(measure);
    fs.writeFileSync(path.join(__dirname,close?'bright48.json':'ripple48.json'),JSON.stringify({...result,errors},null,2)+'\n');
    console.log(result.power,result.peaks);
    const {trials:t,power:p}=result;
    for(const [mode,r] of Object.entries(t))console.log(mode,r.frames,r.delayMs??'-',r.mistFrames,r.maxMist);
    assert.deepEqual(errors,[]);assert.equal(result.hardwareRequests,0);
    for(const r of Object.values(t))assert(r.done);
    for(const r of [t.mute,t.steady]){
      assert.equal(r.preLandingPixels,0,'Ring visible before impact');
      assert(r.firstVisible>r.land&&r.delayMs>=100&&r.delayMs<950,'Expected a visible pause between splash and ripple')
    }
    assert.equal(t.mute.frames,t.steady.frames);
    assert(p.mute.crest>1,'A muted gift still needs a brief visible echo');
    assert(p.steady.crest>1.5*p.mute.crest,'Singing does not sufficiently amplify the water');
    assert(p.stop.tail<.35*p.steady.tail,'Voice has stopped but an outline remains');
    assert(p.mute.tail<.45*p.mute.crest,'The automatic echo should dissipate');
    assert(t.steady.samples.some(([f,,coverage])=>f>=72&&coverage>=19),'Missing wraparound response');
    for(const r of [t.mirror,t.shared]){
      assert(r.mistFrames>=60&&r.loudMist>=40&&r.firstMist+r.mistFrames===r.frames);
      assert.equal(r.maxMist,0,'Wave must be suppressed through the entire mirror phase');
      assert(r.samples.some(([f,power])=>f===80&&power>1),'Mirror scene did not exercise the ring')
    }
    for(const [side,peaks] of Object.entries(result.peaks)){
      assert(peaks.every(p=>p.peak>1),'No visible pulse on '+side);
      assert(peaks[2].peakMs-peaks[0].peakMs>=100,'Wave failed to travel on '+side);
      for(let i=1;i<peaks.length;i++)assert(peaks[i].peakMs>=peaks[i-1].peakMs-34,'Reversed propagation on '+side)
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
