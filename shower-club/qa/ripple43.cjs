'use strict';
// PORT=5204 node start.cjs
// NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules" node qa/ripple43.cjs
// Pixel-level check of the production Canvas 2D water layer using only
// synthetic amplitude and the fixed studio pose. No camera, mic or network.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='http://127.0.0.1:5204';
(async()=>{
  const browser=await chromium.launch({
    headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--mute-audio','--disable-background-networking']
  });
  try{
    const page=await browser.newPage({permissions:[],serviceWorkers:'block'}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.addInitScript(()=>{
      window.requests=0;
      const deny=()=>{window.requests++;throw Error('Hardware and workers disabled')};
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:deny,getDisplayMedia:deny}});
      window.Worker=class{constructor(){deny()}};
      window.requestAnimationFrame=()=>0;
    });
    await page.goto(origin+'/?glow=1');
    await page.waitForFunction(()=>!document.getElementById('send').disabled,null,{polling:70});
    const report=await page.evaluate(async()=>{
      await document.fonts.ready;
      const fps=30,W=405,H=720,offset=37.5,p={...photoPose(),quality:1,roll:0,
        leftQuality:1,rightQuality:1,moving:[false,false,false]};
      const round=x=>Math.round(x*100)/100;
      const median=xs=>xs.length?xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)]:null;
      function surface(){
        const c=document.createElement('canvas');c.width=W;c.height=H;
        return c.getContext('2d',{willReadFrequently:true})
      }
      const pen=surface(),layer=surface();
      pen.translate(-offset,0);
      // Isolate the actual layer drawn by LiveGift.paint. Keep the surrounding
      // timing, occlusion, alpha and transform, and composite onto the real scene.
      const render=resonance.paint;
      resonance.paint=function(c,...args){
        if(c!==pen)return render.call(this,c,...args);
        layer.save();layer.setTransform(c.getTransform());layer.globalAlpha=c.globalAlpha;
        render.call(this,layer,...args);layer.restore();
        c.save();c.resetTransform();c.globalAlpha=1;c.drawImage(layer.canvas,0,0);c.restore()
      };
      // Sweep one ray per degree, starting at the chin, positive to the right.
      // A narrow local alpha maximum tracks the water edge rather than ambient
      // bloom. Ignore weak maxima and let the median reject isolated highlights.
      const rays=Array.from({length:360},(_,i)=>{
        const a=i*Math.PI/180,dx=Math.sin(a),dy=Math.cos(a);
        const pixels=[];
        for(let r=110;r<=214;r++){
          const x=Math.floor(p.cx-offset+r*dx),y=Math.floor(p.cy+r*dy);
          pixels.push(x<0||x>=W||y<0||y>=H?-1:4*(y*W+x)+3)
        }
        return pixels
      });
      function radial(data){
        const radii=rays.map(ray=>{
          let best=26,radius=null;
          for(let j=5;j<ray.length-5;j++){
            // Require both neighbours to be on screen. Otherwise a bright
            // side glow against blank offscreen pixels looks like a crest.
            if(ray[j-5]<0||ray[j+5]<0)continue;
            const peak=data[ray[j]]-.5*(data[ray[j-5]]+data[ray[j+5]]);
            if(peak>best){best=peak;radius=j+110}
          }
          return radius
        });
        let sectors=0;
        for(let i=0;i<360;i+=10)if(radii.slice(i,i+10).filter(Number.isFinite).length>=5)sectors++;
        return {radii,sectors}
      }
      const modes=['mute','steady','soft','pulse','late','phrase','five'],stats={},snapshots={},onset=19;
      const probe=[18,33,76,80,85,99,120];
      for(const mode of modes){
        const g=LiveGift.live(()=>.8),tier=mode==='five'?5:10;
        g.offer(tier,'Luna',{direct:true,group:true,rare:false,senderId:1});
        const samples=snapshots[mode]={};
        const trial=stats[mode]={tier,visibleSectorsOf36:{},mistFrames:0,maxMistLayerPixels:0,voiceMistFrames:0};
        let frame=0;
        while(!g.done&&frame<190){
          p.sampleId=Math.floor(frame/2);
          const level=mode==='mute'?0
            :mode==='late'?(frame>=99&&frame%15<10 ? .93 : 0)
            :mode==='phrase'?((frame>=51&&frame<66)||frame>=96 ? .77 : 0)
            :mode==='pulse'&&frame>=onset&&frame<onset+4 ? .97
            :mode==='soft'||mode==='pulse' ? .28 : .82;
          g.step(1/fps,p,level,mode!=='mute');
          frame++;
          if(g.done)break;
          const mist=g.canSign&&g.mistAge>=0;
          if(mist)trial.firstMistFrame??=frame;
          const phase=(mode==='soft'||mode==='pulse')&&frame>=onset&&frame<=46;
          // Inspect every frame from mist onset through disappearance for a
          // sustained tone, repeated attacks and a validated vocal signature.
          if(!probe.includes(frame)&&!phase&&!(mist&&['steady','late','phrase'].includes(mode)))continue;
          layer.clearRect(0,0,W,H);
          pen.clearRect(offset,0,W,H);g.paint(pen,p);
          const pixels=layer.getImageData(0,0,W,H).data;
          if(mist){
            trial.mistFrames++;
            if(g.q.response.level>.35)trial.voiceMistFrames++;
            let painted=0;
            for(let j=3;j<pixels.length;j+=4)if(pixels[j])painted++;
            trial.maxMistLayerPixels=Math.max(trial.maxMistLayerPixels,painted)
          }
          if(phase||probe.includes(frame)){
            const {radii,sectors}=radial(pixels);
            samples[frame]=radii;
            if(probe.includes(frame))trial.visibleSectorsOf36[frame]=sectors
          }
        }
        Object.assign(trial,{finished:g.done,frames:frame,signature:g.signature})
      }
      // Compare the SAME frames and head pose with and without a short vocal
      // attack on a constant quiet note. Estimate crest arrival from measured
      // radial shifts, without reading the animation's delays or parameters.
      const peaks=[],series=[];
      for(let f=onset;f<=46;f++){
        const shifts=snapshots.pulse[f].map((r,i)=>{
          const ref=snapshots.soft[f][i];
          return r===null||ref===null?null:r-ref
        });
        const row={ms:Math.round((f-onset)*1000/fps)};
        for(const [side,sign] of [['left',-1],['right',1]]){
          for(const angle of [25,55,85,115,145,170]){
            const vals=[];
            for(let d=-13;d<=13;d++){
              const v=shifts[(360+sign*(angle+d))%360];
              if(v!==null)vals.push(v)
            }
            row[side+angle]=vals.length>=10?median(vals):null
          }
        }
        series.push(row)
      }
      for(const key of Object.keys(series[0]).slice(1)){
        const valid=series.filter(r=>r[key]!==null).sort((a,b)=>b[key]-a[key]);
        peaks.push({sector:key,peakPx:valid[0]?.[key]??null,peakMs:valid[0]?.ms??null})
      }
      return {fps,canvas:[W,H],onsetSec:round(onset/fps),shortToneMs:Math.round(4000/fps),
        angleOrigin:'bottom, toward top on each side',stats,peaks,series,hardwareRequests:window.requests}
    });
    fs.writeFileSync(path.join(__dirname,'ripple43.json'),JSON.stringify({...report,errors},null,2));
    console.table(report.peaks);
    for(const [mode,t] of Object.entries(report.stats))console.log(mode,t);
    assert.equal(report.hardwareRequests,0);assert.deepEqual(errors,[]);
    const {mute,steady,soft,pulse,late,phrase,five}=report.stats;
    for(const t of Object.values(report.stats)){
      assert(t.finished);
      if(t.tier===10){
        assert.equal(t.frames,mute.frames,'Input must not change the gift duration');
        assert.equal(t.maxMistLayerPixels,0,'Water ring leaked into the signature')
      }
    }
    assert.equal(phrase.signature,'voice','Check an actual captured phrase, too');
    for(const t of [steady,late,phrase]){
      assert(t.mistFrames>=60&&t.voiceMistFrames>=20,'Insufficient coverage during mist');
      assert.equal(t.firstMistFrame,t.frames-t.mistFrames,'Every mist frame must be observed')
    }
    assert.equal(mute.visibleSectorsOf36[33],0,'Unexpected voice ring before landing');
    for(const t of [mute,steady,soft,pulse,five])assert(t.visibleSectorsOf36[80]>=24,'Missing automatic or vocal contour before mist');
    assert(five.visibleSectorsOf36[99]>=24&&!five.mistFrames,'Five gifts should retain the wave without a mirror');
    for(const side of ['left','right']){
      const arrival=report.peaks.filter(p=>p.sector.startsWith(side)&&p.peakPx>=4);
      assert(arrival.length>=4,'No measurable pulse on the '+side);
      assert(arrival.at(-1).peakMs-arrival[0].peakMs>=150,'No propagation on the '+side)
      for(let i=1;i<arrival.length;i++){
        assert(arrival[i].peakMs>=arrival[i-1].peakMs-34,'Out-of-order crest on the '+side)
      }
      const troughs=arrival.filter(({sector,peakMs})=>report.series.some(
        row=>row.ms>peakMs&&row.ms<peakMs+200&&row[sector]<=-3));
      assert(troughs.length>=3,'Missing trailing water trough on the '+side)
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
