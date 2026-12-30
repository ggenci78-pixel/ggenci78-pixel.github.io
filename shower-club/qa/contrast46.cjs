'use strict';
// Compare live rain only, before/after the production fallLines call.
// Start V45 at 5205 and V46 at 5206. Run node qa/contrast46.cjs [--json].
// Optional QA ports via --ports=5205,5206. No hardware, uploads or photos.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ports=(process.argv.find(s=>s.startsWith('--ports='))?.slice(8)||'5205,5206').split(',');
const json=process.argv.includes('--json');

async function measure(){
  await document.fonts.ready;
  const W=405,H=720,hw=720,hh=1280,scale=hw/W,offset=37.5;
  const context=(w,h)=>{
    const node=document.createElement('canvas');
    node.width=w;node.height=h;
    return node.getContext('2d',{alpha:false,willReadFrequently:true})
  };
  const ctx=context(hw,hh),screen=context(W,H),scene=context(hw,hh);
  const source=new LiveInput();
  const anchor={cx:240,cy:315,rx:122,ry:136,lx:76,ly:492,sx:405,sy:506,roll:0,
    quality:1,leftQuality:1,rightQuality:1,moving:[false,false,false]};
  const radius=anchor.ry*1.24;
  const rails=[new Side(anchor,-1),new Side(anchor,1)];
  const roi={rain:[],crown:[],sides:[],shoulders:[],face:[]};
  const path=new Int8Array(W*H).fill(-1);
  // Same crop, head and sleeve geometry for every scene. Ignore the top bar.
  for(let y=60;y<570;y++)for(let x=4;x<W-4;x++){
    const i=x+W*y,side=+(x+offset>anchor.cx),line=rails[side];
    const dx=Math.abs(x+offset-anchor.cx),dy=y-anchor.cy;
    const rim=dy<0?anchor.rx*Math.sqrt(Math.max(0,1-(dy/radius)**2)):line.hair(y);
    const gap=dx-rim;
    if(y<anchor.cy-radius-12&&dx<anchor.rx)roi.rain.push(i);
    if(Math.hypot(dx/anchor.rx,dy/anchor.ry)<.71)roi.face.push(i);
    if(y>=anchor.cy-radius-8&&y<line.base-17&&gap>=-8&&gap<24){
      const bin=Math.min(7,Math.floor((y-(anchor.cy-radius-8))/(line.base-17-(anchor.cy-radius-8))*8));
      path[i]=bin+side*8;
      roi[y<anchor.cy?'crown':'sides'].push(i);
    }
    if(dx>=line.start&&dx<line.end+12&&Math.abs(y-line.edge(Math.min(1,(dx-line.start)/line.span)))<17)
      roi.shoulders.push(i);
  }
  const splitRegions={left:roi.rain.filter(i=>i%W<W/2-12),right:roi.rain.filter(i=>i%W>W/2+12)};
  const pixels=()=>{screen.drawImage(ctx.canvas,0,0,W,H);return screen.getImageData(0,0,W,580).data};
  // Color difference in OKLab (scaled by 100). Removing a local 3 px
  // neighbourhood mean rejects broad washes, flat darkening and background
  // edges. Both lightness and chromatic reflections contribute to visibility.
  const lut=Float64Array.from({length:256},(_,i)=>{
    const u=i/255;return u<=.04045?u/12.92:((u+.055)/1.055)**2.4
  });
  const diff=new Float32Array(W*H*3);
  function changes(before,after){
    diff.fill(0);
    for(let i=0,j=0;i<after.length;i+=4,j+=3){
      if(after[i]===before[i]&&after[i+1]===before[i+1]&&after[i+2]===before[i+2])continue;
      for(const data of [before,after]){
        const r=lut[data[i]],g=lut[data[i+1]],b=lut[data[i+2]];
        const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
        const m=Math.cbrt(.21190350*r+.68069955*g+.10739696*b);
        const s=Math.cbrt(.08830246*r+.28171884*g+.62997870*b);
        const k=data===after?100:-100;
        diff[j]+=k*(.21045426*l+.79361779*m-.00407205*s);
        diff[j+1]+=k*(1.97799850*l-2.42859221*m+.45059371*s);
        diff[j+2]+=k*(.02590404*l+.78277177*m-.80867577*s);
      }
    }
  }
  const detail=(j)=>diff[j]-.25*(diff[j-9]+diff[j+9]+diff[j-9*W]+diff[j+9*W]);
  const round=n=>Math.round(n*100)/100;
  const rows=[];
  let inspect=null;
  const draw=window.fallLines;
  if(!draw)throw Error('Rain layer not found');
  window.fallLines=function(c,...args){
    if(c!==ctx||!inspect)return draw(c,...args);
    const before=pixels();
    const value=draw(c,...args);
    inspect(before,pixels(),args[1]);
    return value
  };
  for(const [name,wall] of [['white','#fff'],['warmWhite','#e7d9ca'],['gray','#999899'],['dark','#201c24'],['split','#fff']]){
    scene.setTransform(scale,0,0,scale,-offset*scale,0);
    scene.fillStyle=wall;scene.fillRect(offset,0,W,H);
    if(name==='split'){scene.fillStyle='#201c24';scene.fillRect(anchor.cx,0,W/2,H)}
    scene.fillStyle='#29232e';scene.beginPath();scene.ellipse(anchor.cx,anchor.cy,anchor.rx,radius,0,0,Math.PI*2);scene.fill();
    scene.fillRect(anchor.cx-anchor.rx,anchor.cy,anchor.rx*2,anchor.ly-anchor.cy);
    scene.fillStyle='#484757';scene.beginPath();scene.moveTo(anchor.lx-20,anchor.ly+30);
    for(const [n,rail] of rails.entries())for(let j=0;j<=30;j++){
      const pt=rail.at(n?j/30:1-j/30);scene.lineTo(pt.x,pt.y)
    }
    scene.lineTo(anchor.sx+20,anchor.sy+22);scene.lineTo(480,720);scene.lineTo(0,720);scene.fill();
    const p={...source.sampleSurface(scene.canvas,anchor),crown:Array(17).fill(1.24)};
    const g=LiveGift.live(()=>.8);
    g.offer(10,'Luna',{direct:true,group:true,rare:false,senderId:1});
    const regions=name==='split'?{...roi,...splitRegions}:roi;
    const zones=Object.fromEntries(Object.keys(regions).map(key=>[key,{samples:0,clear:0,strong:0,
      activeFrames:0,hist:new Uint32Array(120)}]));
    const seen=new Set(),arrived=new Set();
    let count=0,measured=0,filled=0;
    inspect=(before,after,water)=>{
      changes(before,after);count++;
      const bins=new Uint16Array(16);
      for(const [name,points] of Object.entries(regions)){
        const z=zones[name];
        let hits=0;
        for(const i of points){
          const j=i*3;
          const v=Math.min(Math.hypot(diff[j],diff[j+1],diff[j+2]),
            Math.hypot(detail(j),detail(j+1),detail(j+2)));
          z.hist[Math.min(119,Math.floor(v))]++;
          if(v>=6){
            hits++;if(path[i]>=0)bins[path[i]]++;
            if(v>=12)z.strong++
          }
        }
        z.samples+=points.length;z.clear+=hits;
        if(hits>=4)z.activeFrames++
      }
      // Ignore initial travel time when checking coverage along both edges.
      if(g.elapsed>=1.1){measured++;filled+=bins.filter(c=>c>=4).length}
      for(const d of water.particles){
        if(d.mode===2)seen.add(d);
        if(seen.has(d)&&[4,6,7].includes(d.mode))arrived.add(d)
      }
    };
    for(let f=0;f<72;f++){
      p.sampleId=Math.floor(f/2);g.step(1/30,p,0,false);
      if(f%3!==1)continue;
      ctx.resetTransform();ctx.drawImage(scene.canvas,0,0);
      ctx.setTransform(scale,0,0,scale,-offset*scale,0);
      g.paint(ctx,p)
    }
    if(count!==24)throw Error('Expected 24 production rain draws; got '+count);
    const areas={};
    for(const [key,z] of Object.entries(zones)){
      let sum=0,p99=0;
      for(const amount of z.hist){sum+=amount;if(sum>=.99*z.samples)break;p99++}
      areas[key]={clearPct:round(100*z.clear/z.samples),strongPct:round(100*z.strong/z.samples),
        p99,activeFrames:z.activeFrames};
    }
    rows.push({scene:name,measuredLight:p.light.map(round),localExposure:!!p.exposure,frames:count,areas,
      wetBinsOf16:round(filled/measured),sampledArcToSleeve:arrived.size})
  }
  source.dispose();
  return {rows,hardware:window.qaHardware}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--disable-background-networking']});
 const reports=[];
 try{
   for(const port of ports){
    assert.match(port,/^\d+$/);
    const origin='http://127.0.0.1:'+port,errors=[];
    const page=await browser.newPage({permissions:[],serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.addInitScript(()=>{
      window.qaHardware=0;
      const deny=()=>{window.qaHardware++;throw Error('No hardware allowed')};
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:deny,getDisplayMedia:deny}});
      window.Worker=class{constructor(){deny()}};
      window.requestAnimationFrame=()=>0
    });
    await page.goto(origin+'/?glow=1');
    await page.waitForFunction(()=>!document.getElementById('send').disabled,null,{polling:60});
    const data=await page.evaluate(measure);
    assert.equal(data.hardware,0);assert.deepEqual(errors,[]);
    reports.push({port,...data});
    await page.close();
   }
 }finally{await browser.close()}
 if(json)console.log(JSON.stringify(reports,null,2));
 else{
   console.log('Synthetic background, silent ×10. 24 samples over 2.4 s. Percentages of actual rain detail in each region. No motion or voice injection.');
   console.log('Clear and strong pixels require both absolute and local OKLab changes >=6 and >=12 respectively (100× scale).');
   console.table(reports.flatMap(({port,rows})=>rows.map(({scene,measuredLight,areas:a,wetBinsOf16,sampledArcToSleeve})=>({
      port,scene,light:measuredLight.join('/'),'rain%':a.rain.clearPct,'strongRain%':a.rain.strongPct,
      rainP99:a.rain.p99,'crown%':a.crown.clearPct,'sides%':a.sides.clearPct,'sleeve%':a.shoulders.clearPct,
      'wetBins/16':wetBinsOf16,trackedDrops:sampledArcToSleeve,'face%':a.face.clearPct
   }))));
   for(const report of reports){
     const {areas:a}=report.rows.find(row=>row.scene==='split');
     console.log(report.port,'split field clear rain % [white left, dark right]',a.left.clearPct,a.right.clearPct)
   }
   console.log('Wet bins = mean of 16 hair corridor segments with ≥4 clear pixels from 1.1 s. Tracked drops = sampled particles seen on the crown and later on the shoulder.');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
