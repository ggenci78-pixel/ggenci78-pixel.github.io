// Standalone end-to-end check of the shipped three-view demo. Runs on loopback.
// node compare-check.cjs  |  Optional: CHROME_PATH and TAKE_SHOTS=1.
'use strict';
const {chromium}=require('playwright');
const {serve}=require('./start.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ids=['hostView','senderView','audienceView'];
const guests=['Luna','星月','Noah','Kai','晴天','Ivy','Leo','泡芙','Yuki','小满'];
const shots=process.env.TAKE_SHOTS==='1';

// Observe the calls that reach each real canvas. Keep the renderer intact:
// labels can arrive as individual glyphs, and the autograph is vector ink.
async function observePainting(page){
 await page.evaluate(({ids,guests})=>{
  const views=window.__paintTrace={};
  let signed=new WeakMap();
  const remember=(trace,name)=>{if(trace&&!trace.ink.includes(name))trace.ink.push(name)};
  for(const id of ids){
   const canvas=document.getElementById(id),ctx=canvas.getContext('2d');
   const trace=views[id]={names:[],batches:[],maxNames:0,wave:false,rain:false,film:false,ink:[],lastLabel:''};
   const write=ctx.fillText;
   let label='';
   ctx.fillText=function(text,...args){
    if(this.globalAlpha>.05)trace.lastLabel=(label+=text);
    return write.call(this,text,...args)
   };
   // Solo renders the original LiveGift into a single shared surface.
   const draw=ctx.drawImage;
   ctx.drawImage=function(source,...args){
    const result=draw.call(this,source,...args);
    if(this.globalAlpha>.05&&signed.has(source))remember(trace,signed.get(source));
    return result
   };
   new MutationObserver(()=>{
    // A name can be painted one glyph at a time. Count it once when the
    // frame is committed, independently for each of the three canvases.
    const batch=guests.filter(name=>label.includes(name));
    trace.maxNames=Math.max(trace.maxNames,batch.length);
    for(const name of batch)if(!trace.names.includes(name))trace.names.push(name);
    if(batch.length&&!trace.batches.includes(batch.join('|')))trace.batches.push(batch.join('|'));
    label=''
   }).observe(canvas,{attributes:true,attributeFilter:['data-frame']})
  }
  // Grade 3 is the large nickname bubble. Inspect its actual source layer
  // before the transparent film is flattened onto the opaque portrait.
  const membrane=window.membrane;
  window.membrane=function(ctx,r,t,grade,...rest){
   const trace=views[ctx.canvas.id];
   if(!trace||trace.film||grade!==3||r<10||ctx.globalAlpha<.4)return membrane.apply(this,arguments);
   const draw=ctx.drawImage;
   ctx.drawImage=function(source,...args){
    const result=draw.call(this,source,...args);
    if(source instanceof HTMLCanvasElement){
     const data=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
     let blue=0;
     for(let i=0;i<data.length;i+=4){
      if(data[i+3]>20&&data[i+3]<240&&data[i+2]>data[i]+25)blue++
     }
     if(blue>40&&this.globalAlpha>.2)trace.film=true
    }
    return result
   };
   try{return membrane.apply(this,arguments)}finally{ctx.drawImage=draw}
  };
  // Check the whole replay, even after the visible text has been recorded.
  // Every automatic wipe must be a prefix of Luna's handwritten strokes.
  // Only the moving tip can lie between two points. A clear or white
  // underline is an extra path just as much as a rainbow underline.
  const wipe=window.wipePath;
  let ink=null;
  window.__beginInkReplay=()=>{
   signed=new WeakMap();
   for(const view of Object.values(views))view.ink=[];
   ink=window.__inkReplay={wipes:0,complete:0,extra:0,firstExtra:null}
  };
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  window.wipePath=function(ctx,paths,...rest){
   if(ink&&paths.some(line=>line.length)){
    const letters=window.steamFit(ctx,'Luna').strokes;
    let complete=paths.length===letters.length;
    const valid=paths.every((line,i)=>{
     const expected=letters[i];
     if(!expected||!line.length||line.length>expected.length)return false;
     if(line.length!==expected.length)complete=false;
     return line.every((point,j)=>{
      const end=expected[j];
      if(distance(point,end)<1e-6)return true;
      complete=false;
      if(!j||i!==paths.length-1||j!==line.length-1)return false;
      const start=expected[j-1];
      return distance(point,start)+distance(point,end)-distance(start,end)<1e-6
     })
    });
    ink.wipes++;
    if(!valid){
     ink.extra++;
     ink.firstExtra??={at:document.getElementById('compareRange').valueAsNumber,from:paths[0][0],to:paths.at(-1).at(-1)}
    }else if(complete)ink.complete++
   }
   return wipe.call(this,ctx,paths,...rest)
  };
  // A call can return early when an effect is transparent. Verify pixels
  // changed, once per visible layer, instead of counting calls alone.
  for(const key of ['steamFinish','glassAutograph','drawReplyWave','fallLines']){
   const render=window[key];
   if(typeof render!=='function')continue;
   window[key]=function(ctx,...args){
    // drawReplyWave(null, ...) can register an origin without drawing.
    if(!ctx)return render.call(this,ctx,...args);
    const trace=views[ctx.canvas.id],wave=key==='drawReplyWave',name=args[3];
    const rain=key==='fallLines';
    const reply=args[2];
    const active=wave?reply?.sent&&reply.age>.14&&reply.age<1.05:
     rain?args[3]>.05&&args[1]?.particles?.length>0:
     key==='steamFinish'?args[2]>4.8&&args[2]<8.9:args[2]>.5;
    const seen=wave?!trace||trace.wave:rain?!trace||trace.rain:signed.has(ctx.canvas);
    if(!active||seen)return render.call(this,ctx,...args);
    const pixels=()=>new Uint32Array(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data.buffer);
    const before=pixels(),stroke=ctx.stroke;
    let result,white=false;
    if(wave||rain)ctx.stroke=function(...params){
     if(this.globalAlpha>0&&this.strokeStyle==='#ffffff')white=true;
     return stroke.call(this,...params)
    };
    try{result=render.call(this,ctx,...args)}
    finally{if(wave||rain)ctx.stroke=stroke}
    if(pixels().some((n,i)=>n!==before[i])){
     if(wave)trace.wave=white;
     else if(rain)trace.rain=white;
     else {signed.set(ctx.canvas,name);remember(trace,name)}
    }
    return result
   }
  }
 },{ids,guests})
}

async function switchSender(page,sender,initialName){
 const target=guests.find(name=>name!==initialName);
 // A selection change while paused must affect only the middle image.
 await page.evaluate(ids=>{
  window.__viewPixels=()=>ids.map(id=>{
   const c=document.getElementById(id);
   return new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)
  });
  window.__beforeSwitch=window.__viewPixels()
  window.__paintTrace.senderView.lastLabel=''
 },ids);
 await sender.selectOption({label:target});
 const changes=await page.evaluate(async()=>{
  await new Promise(requestAnimationFrame);
  const changes=window.__viewPixels().map((row,i)=>{
   let count=0;
   for(let j=0;j<row.length;j++)if(row[j]!==window.__beforeSwitch[i][j])count++;
   return count
  });
  delete window.__beforeSwitch;delete window.__viewPixels;
  return changes
 });
 assert.deepEqual(changes.map(n=>n>0),[false,true,false],'Pixels changed per role '+JSON.stringify(changes));
 const label=await page.evaluate(()=>window.__paintTrace.senderView.lastLabel);
 assert(label.includes(target),'The selected name should be painted immediately '+JSON.stringify({target,label}));
 return {from:initialName,to:target,changes}
}

async function check(browser,url,width,height,solo){
 const scene=solo?'solo':'crowd';
 const phases=['entry','land','echo',...(solo?['signature']:[]),'done'];
 const chapter=solo?'signature':'echo';
 const errors=[];
 const page=await browser.newPage({viewport:{width,height}});
 const click=id=>page.locator('#'+id).click();
 const until=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:25000});
 const range=page.locator('#compareRange');
 const sender=page.locator('#compareSender');
 const selected=()=>sender.evaluate(el=>el.selectedOptions[0]?.textContent.trim());
 const shot=async name=>{
  if(shots)await page.screenshot({path:'qa/trio-'+width+'-'+scene+'-'+name+'.jpg',quality:94})
 };
 const snapshot=()=>page.evaluate(ids=>({
  phase:document.querySelector('#compare').dataset.phase,
  at:document.querySelector('#compareRange').valueAsNumber,
  frames:ids.map(id=>document.getElementById(id).dataset.frame)
 }),ids);
 const sceneReady=async single=>{
  const count=single?10:50;
  await until(n=>Number(document.querySelector('#hostTotal').textContent)===n,count);
  assert.equal(await sender.isDisabled(),single,'Only multi-sender mode allows switching people');
  const who=await selected();
  assert(who,'Expected a selected sender');
  if(!single){
   const names=await sender.locator('option').allTextContents();
   assert.deepEqual([...names].sort(),[...guests].sort(),'The list must contain each participant once');
   assert(guests.includes(who))
  }
  return who
 };
 const receipts=async(single=solo,via='compareGuests')=>{
  const who=await selected();
  await click(via);
  await page.locator('#orders').waitFor({state:'visible'});
  const rows=await page.locator('#records div').allInnerTexts();
  assert.equal(rows.length,single?1:10,'Scene switches, seeking and replaying must not duplicate gifts');
  const amount=single?/×\s*10\b/:/×\s*5\b/;
  for(const guest of single?[who]:guests)assert.equal(rows.filter(t=>t.includes(guest)&&amount.test(t)).length,1,guest);
  await page.locator('#orders .x').click();
  return rows.length
 };
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 try{
  // Observe public DOM only. Snapshot the initial receipts before the rolling
  // activity log can evict them. Sample the three frame IDs in one paint tick.
  await page.addInitScript(ids=>{
   const trace=window.__compareTrace={receipts:null,frames:0,mismatch:null,phases:[]};
   const observer=new MutationObserver(()=>{
    const log=document.querySelector('#events');
    if(!log||!log.querySelector('li[data-event="send"]'))return;
    trace.receipts=[...log.querySelectorAll('li[data-event]')]
     .filter(li=>['join','send'].includes(li.dataset.event))
     .map(li=>({kind:li.dataset.event,at:li.textContent.match(/([\d.]+)\s*s\b/)?.[1]??null}));
    observer.disconnect()
   });
   observer.observe(document,{childList:true,subtree:true});
   const tick=()=>{
    requestAnimationFrame(tick);
    const root=document.querySelector('#compare');
    if(!root||root.hidden||!root.getClientRects().length)return;
    const frames=ids.map(id=>document.getElementById(id)?.dataset.frame);
    if(!frames.some(Boolean))return;
    trace.frames++;
    if((!frames.every(Boolean)||new Set(frames).size!==1)&&!trace.mismatch)trace.mismatch=frames;
    const phase=root.dataset.phase;
    if(phase&&trace.phases.at(-1)!==phase)trace.phases.push(phase)
   };
   requestAnimationFrame(tick)
  },ids);
  await page.goto(url+(solo?'&solo=1':''));
  await page.locator('#compare').waitFor({state:'visible'});
  assert.equal(await page.locator('#compare canvas').count(),3);
  for(const id of ids)await page.locator('#compare #'+id).waitFor({state:'visible'});
  assert.deepEqual(await range.evaluate(el=>[el.type,el.min,el.max]),['range','0','1000']);
  const initialName=await sceneReady(solo);
  if(await page.locator('#compareLoop').getAttribute('aria-pressed')==='true')await click('compareLoop');
  await until(()=>window.__compareTrace.receipts&&window.__compareTrace.frames>1&&document.querySelector('#compareRange').valueAsNumber>40);
  const first=await page.evaluate(()=>window.__compareTrace.receipts);
  assert.deepEqual(first.map(r=>r.kind),[...Array(solo?0:9).fill('join'),'send'],JSON.stringify(first));
  assert(first[0].at!==null&&first.every(r=>r.at===first[0].at),'All arrivals must share a timestamp');
  await click('comparePlay');
  const frozen=await snapshot();
  await page.waitForTimeout(400);
  assert.deepEqual(await snapshot(),frozen,'Pause must freeze the playhead and all three canvases');
  assert(frozen.at>0&&frozen.at<1000);
  // Sample the opening portrait before the blue mist can change its tint.
  const warmth=await page.evaluate(ids=>ids.map(id=>{
   const sample=document.createElement('canvas');
   sample.width=36;sample.height=64;
   const c=sample.getContext('2d');
   c.drawImage(document.getElementById(id),0,0,36,64);
   const data=c.getImageData(0,0,36,64).data;
   let diff=0;
   for(let i=0;i<data.length;i+=4)diff+=data[i]-data[i+2];
   return +(diff/(36*64)).toFixed(2)
  }),ids);
  assert(warmth.every(delta=>delta>0),'Expected the warm singer on every canvas '+JSON.stringify(warmth));

  // Measure all canvases simultaneously, without scrolling any into view.
  const layout=await page.evaluate(async ids=>{
   const canvases=ids.map(id=>document.getElementById(id));
   const ratios=await new Promise(resolve=>{
    const visible=new Map();
    const observer=new IntersectionObserver(entries=>{
     for(const e of entries)visible.set(e.target,e.intersectionRatio);
     if(visible.size===canvases.length){observer.disconnect();resolve(canvases.map(c=>visible.get(c)))}
    });
    canvases.forEach(c=>observer.observe(c))
   });
   return {
    scrollWidth:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth),
    views:canvases.map((c,i)=>{
     const b=c.getBoundingClientRect();
     return {id:c.id,x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),ratio:+ratios[i].toFixed(3)}
    })
   }
  },ids);
  assert(layout.scrollWidth<=width+1,JSON.stringify(layout));
  for(const v of layout.views){
   assert(v.w>0&&v.h>0&&v.ratio>=.98&&v.x>=-1&&v.y>=-1&&v.x+v.w<=width+1&&v.y+v.h<=height+1,JSON.stringify(v))
  }
  await shot('paused');
  await click('comparePlay');
  await until(t=>document.querySelector('#compareRange').valueAsNumber>t+35,frozen.at);
  await click('comparePlay');
  const beforeSeek=await snapshot();
  await range.press('Home');
  await until(()=>document.querySelector('#compareRange').valueAsNumber===0);
  const home=await snapshot();
  assert.notDeepEqual(home.frames,beforeSeek.frames,'Home must rewind the rendered views');
  await range.press('PageUp');
  await until(frame=>document.querySelector('#compareRange').valueAsNumber>0&&document.querySelector('#hostView').dataset.frame!==frame,home.frames[0]);
  const seek=await snapshot();
  assert.equal(new Set(seek.frames).size,1,'Keyboard seek must move the three views together');
  await range.press('End');
  await until(()=>document.querySelector('#compareRange').valueAsNumber===1000);
  const initialOrders=await receipts();
  await observePainting(page);
  await page.locator('#compare [data-chapter="'+chapter+'"]').click();
  await until(key=>document.querySelector('#compare').dataset.phase===key,chapter);
  const jumped=await snapshot();
  assert(jumped.at>0&&jumped.at<1000);
  await page.waitForTimeout(200);
  assert.deepEqual(await snapshot(),jumped,'Chapter shortcuts should pause on the selected frame');
  await shot(chapter);
  // Compare a single paint in the same JS turn. Normalize the pixel area so
  // changing canvas resolution alone cannot masquerade as a different view.
  const content=await page.evaluate(ids=>{
   const canvases=ids.map(id=>document.getElementById(id));
   const scratch=document.createElement('canvas');
   scratch.width=270;scratch.height=480;
   const ctx=scratch.getContext('2d',{willReadFrequently:true});
   const bytes=canvases.map(c=>{
    ctx.clearRect(0,0,270,480);ctx.drawImage(c,0,0,270,480);
    return new Uint32Array(ctx.getImageData(0,0,270,480).data.buffer)
   });
   const differences=[[0,1],[0,2],[1,2]].map(([a,b])=>{
    let n=0;
    for(let i=0;i<bytes[a].length;i++)if(bytes[a][i]!==bytes[b][i])n++;
    return n
   });
   return {frames:canvases.map(c=>c.dataset.frame),nonblank:bytes.every(row=>row.some(x=>x!==row[0])),differences}
  },ids);
  assert(content.frames.every(Boolean)&&new Set(content.frames).size===1,JSON.stringify(content));
  assert(content.nonblank,'One or more canvases are blank');
  if(!solo)assert(content.differences.every(n=>n>0),'Crowd views are identical '+JSON.stringify(content));
  const switched=solo?null:await switchSender(page,sender,initialName);
  if(switched){
   assert.equal(await selected(),switched.to);
   assert.deepEqual(await snapshot(),jumped,'Switching a sender must keep the current frame');
   await shot('other-sender')
  }
  await page.locator('#compareReplay').evaluate(button=>{
   button.addEventListener('click',()=>{
    window.__compareTrace.phases=[];
    window.__beginInkReplay()
   },{capture:true,once:true})
  });
  await click('compareReplay');
  await until(()=>document.querySelector('#compare').dataset.phase==='entry'&&document.querySelector('#compareRange').valueAsNumber<250);
  await until(()=>document.querySelector('#compare').dataset.phase==='done'&&window.__compareTrace.phases.at(-1)==='done');
  const finalOrders=await receipts();
  const trace=await page.evaluate(()=>window.__compareTrace);
  const visited=trace.phases.slice(trace.phases.indexOf('entry'));
  assert.deepEqual(visited,phases,'Replay should traverse all phases once');
  assert.equal(trace.mismatch,null,'Frame mismatch '+JSON.stringify(trace.mismatch));
  const paint=await page.evaluate(()=>window.__paintTrace);
  const inkReplay=await page.evaluate(()=>window.__inkReplay);
  assert.equal(inkReplay.extra,0,'Unexpected automatic path outside Luna lettering '+JSON.stringify(inkReplay));
  if(solo){
   assert.equal(initialName,'Luna');
   assert(inkReplay.complete>0,'No complete Luna signature was painted during replay');
  }else assert.equal(inkReplay.wipes,0,'Crowd replay must not draw any automatic ink');
  for(const id of ids){
   const view=paint[id],info=id+' '+JSON.stringify(view);
   assert.deepEqual(view.ink,solo?[initialName]:[],info);
   if(!solo){
    assert(view.rain,'No white shower strokes painted on '+id);
    assert(view.film,'No translucent blue nickname bubble painted on '+id);
    assert(view.wave,'No visible white reply ripple painted on '+id);
    assert.deepEqual([...view.names].sort(),[...guests].sort(),info);
    assert(view.maxNames<=4,'More than four names in one frame '+info);
    assert(view.batches.length>1,'Expected rotating groups of names on '+id)
   }
  }
  await click(solo?'sceneCrowd':'sceneSolo');
  await sceneReady(!solo);
  const otherOrders=await receipts(!solo,'hostGifts');
  await click(solo?'sceneSolo':'sceneCrowd');
  await sceneReady(solo);
  const restoredOrders=await receipts();
  assert.equal(await page.evaluate(()=>window.__compareTrace.mismatch),null,'Frame mismatch during scene change');
  await click('compareExit');
  await page.locator('#compare').waitFor({state:'hidden'});
  await page.locator('#screen').waitFor({state:'visible'});
  await page.locator('#send').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  return {scene,width,height,layout,arrivals:first.length,arrivalTime:first[0].at,pausedAt:frozen.at,seekTo:seek.at,
   chapter,switched,initialOrders,finalOrders,otherOrders,restoredOrders,phases:visited,framesChecked:trace.frames,
   content,warmth,paint,inkReplay,exited:true}
 }catch(error){
  const state=await snapshot().catch(()=>null);
  console.error(JSON.stringify({scene,viewport:[width,height],state,errors}));
  throw error
 }finally{await page.close()}
}

(async()=>{
 const server=serve(0);
 let browser;
 try{
  await new Promise((ok,no)=>server.once('listening',ok).once('error',no));
  const url='http://127.0.0.1:'+server.address().port+'/?trio=1';
  if(shots)fs.mkdirSync('qa',{recursive:true});
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined),
   headless:true,args:['--use-fake-device-for-media-stream','--mute-audio']});
  const results=[];
  for(const [width,height] of [[1440,900],[390,844],[320,568]]){
   for(const solo of [false,true])results.push(await check(browser,url,width,height,solo))
  }
  console.log(JSON.stringify({pass:true,browser:browser.version(),results},null,2))
 }finally{await browser?.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
