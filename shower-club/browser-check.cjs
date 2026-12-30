// Browser exercise of the shipped entry point, running entirely on loopback.
// Run npm install and use CHROME_PATH if Chrome is installed elsewhere.
const {chromium}=require('playwright'),{serve}=require('./start.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
(async()=>{
 const server=serve(0),errors=[],checks=[],shots=!!process.env.TAKE_SHOTS;
 fs.mkdirSync('qa',{recursive:true}); await new Promise((ok,no)=>server.on('listening',ok).on('error',no));
 let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined),headless:true,args:['--use-fake-device-for-media-stream','--mute-audio']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(9000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 const url='http://127.0.0.1:'+server.address().port+'/';
 const click=id=>page.locator('#'+id).click();
 const shot=async name=>{if(shots)await page.screenshot({path:'qa/'+name+'.jpg',quality:94,fullPage:true})};
 const until=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:20000});
 const wait=text=>until(text=>document.querySelector('#tip').textContent.includes(text),text);
 const playing=on=>until(on=>document.querySelector('#play').classList.contains('playing')===on,on);
 const ready=()=>until(()=>document.querySelector('#relay').dataset.state==='idle'&&!document.querySelector('#send').disabled);
 const pick=async n=>{
  await page.locator('[data-n="'+n+'"]').click();
  assert.equal(await page.locator('#tiers [aria-pressed="true"]').getAttribute('data-n'),String(n))
 };
 const fog=visible=>until(visible=>document.body.classList.contains('fog')===visible,visible);
 const relayIs=state=>until(state=>document.querySelector('#relay').dataset.state===state,state);
 const activeGuests=count=>until(count=>!document.querySelector('#roster').hidden&&
  document.querySelectorAll('#roster li[data-phase="active"]').length===count,count);
 const guests=['Luna','星月','Noah'];
 const crowd=[...guests,'Kai','晴天','Ivy','Leo','泡芙','Yuki','小满'];
 const selectedViewer=idx=>until(idx=>{
  const list=[...document.querySelectorAll('#crowdRoster button')];
  const selected=list.filter(b=>b.getAttribute('aria-pressed')==='true');
  return list.length===10&&selected.length===1&&selected[0]===list[idx]&&
   document.querySelector('#relay').dataset.state==='running'
 },idx);
 const progress=()=>page.locator('#filmbar').evaluate(b=>Number(b.style.getPropertyValue('--t')));
 // Observe before navigation, including auto-start URLs. Keep a separate
 // record per send since the visible list is capped and reused across rounds.
 await page.addInitScript(()=>{
  const rounds=window.__giftRounds=[];
  new MutationObserver(changes=>{
   const log=document.getElementById('events'),roster=document.getElementById('roster');
   if(!log||!roster)return;
   const active=Array.from(roster.querySelectorAll('li[data-phase="active"]'),li=>li.textContent.trim());
   const incoming=changes.filter(change=>change.target===log)
     .map(change=>change.addedNodes[0]?.dataset?.event).filter(Boolean);
   for(const kind of incoming){
    if(kind==='send'){
     const buttons=[...document.querySelectorAll('#crowdRoster button')];
     rounds.push({events:[],arrivals:[],firstRosterJoins:[],mist:false,badgeShown:false,actions:[],
      first:{kinds:incoming.filter(k=>k==='send'||k==='join'),viewers:buttons.length,
       selected:buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')}})
    }
    const run=rounds.at(-1);
    if(!run||run.done)continue;
    run.events.push(kind);
    if(kind==='send'||kind==='join')run.arrivals.push({type:kind,active,visible:!roster.hidden,
      joins:run.events.filter(k=>k==='join').length});
    if(kind==='done')run.done=true
   }
   const run=rounds.at(-1);
   if(!run||run.finished)return;
   if(!roster.hidden&&active.length>run.firstRosterJoins.length)
    run.firstRosterJoins.push(run.events.filter(k=>k==='join').length);
   if(document.body.classList.contains('fog'))run.mist=true;
   if(document.querySelector('#pendingCount:not([hidden])'))run.badgeShown=true;
   const action=document.querySelector('#action:not([disabled])')?.textContent.trim();
   if(action&&!run.actions.includes(action))run.actions.push(action);
   if(run.done)run.finished=true
  }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','data-phase']})
 });
 const nextRound=()=>page.evaluate(()=>window.__giftRounds.length);
 const eventAt=(index,event)=>until(({index,event})=>window.__giftRounds[index]?.events.includes(event),{index,event});
 const reportAt=async index=>{
  await eventAt(index,'done');
  const reports=await page.evaluate(()=>window.__giftRounds);
  assert.equal(reports.length,index+1,'An extra round started');
  return reports[index]
 };
 let signatureAction;
 const automatic=async(index,release='timed',mirror=false)=>{
  const run=await reportAt(index),events=run.events;
  assert.deepEqual(events.filter(k=>['send','land','flow','timed','sustain','dip','pause','fall','tap','done'].includes(k)),
   ['send','land','flow',release,'done'],JSON.stringify(events));
  assert.equal(run.mist,mirror,JSON.stringify(run));
  assert.equal(run.badgeShown,false,'A single effect should never queue a gift');
  await fog(false);
  if(!mirror){
   // Identify the save action from an actual successful PNG export.
   assert(!run.actions.includes(signatureAction),'A non-mirror gift exposed the signature download')
  }
  return run
 };
 const signature=async(name,photo)=>{
  await fog(true);
  // The first visible personal receipt identifies the signer, even if
  // the status line shows the public mirror headcount.
  const badge=page.locator('#ownCard');
  assert(await badge.isVisible());
  assert.equal(await page.locator('#ownName').textContent(),name+' · ×10');
  assert.equal(await badge.getAttribute('aria-label'),'查看'+name+'的留名卡');
  if(shots){await page.waitForTimeout(1550);await shot(photo)}
 };
 const save=async id=>{
  const [f]=await Promise.all([page.waitForEvent('download'),click(id)]);
  const file=await f.path(),n=fs.statSync(file).size;
  assert(n>5000);
  if(id!=='take')assert.equal(fs.readFileSync(file).subarray(0,8).toString('hex'),'89504e470d0a1a0a','Expected a PNG');
  return n
 };
 await page.addInitScript(()=>{Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{throw new DOMException('Test denial','NotAllowedError')}}})});
 // Exercise silent auto-release explicitly. The warm sample now supplies
 // simulated voice on a manual send unless show=still is selected.
 await page.goto(url+'?show=still');await ready();
 assert.equal(await page.locator('#sender,#rename,#alias').count(),0,'No manual signature controls');
 for(const [width,height] of [[1440,900],[1280,720],[1024,768],[768,900],[430,932],[390,844],[375,812],[360,640],[320,568]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(200);
  const size=await page.evaluate(()=>({w:document.body.scrollWidth,h:document.body.scrollHeight,cta:Math.ceil(document.getElementById('send').getBoundingClientRect().bottom)}));
  assert(size.w<=width&&size.cta<=height&&size.h<=height,JSON.stringify({width,size}));
  await shot('home'+width);checks.push({width,height,...size})
 }
 await page.setViewportSize({width:1440,height:900});
 assert.deepEqual(await page.locator('#tiers [data-n]').evaluateAll(items=>items.map(b=>Number(b.dataset.n))),[1,3,5,10]);
 assert.equal(await page.locator('#tiers [aria-pressed="true"]').getAttribute('data-n'),'10');
 // Use the default selection without a tier click. Require the resulting
 // signature to be downloadable before sending a lower tier on the same page.
 await click('send');await signature('Luna','signature-desktop');
 await automatic(0,'timed',true);
 signatureAction=(await page.locator('#action').textContent()).trim();
 assert(signatureAction);
 checks.push('Default ×10 reaches the mirror with no extra tap, PNG '+await save('action')+' bytes');
 for(const tier of [5,3,1]){
  await pick(tier);
  const index=await nextRound(),release=tier===1?'fall':'timed';
  await click('send');await eventAt(index,release);
  if(shots){if(tier>1)await page.waitForTimeout(420);await shot('desktop-x'+tier)}
  await automatic(index,release);
  checks.push('Desktop ×'+tier+' completes '+release+' with no mirror or saved signature')
 }
 await click('history');
 const desktop=await page.locator('#records div').allInnerTexts();
 assert.deepEqual(desktop.map(s=>Number(s.match(/×\s*(\d+)/)?.[1])),[1,3,5,10]);
 assert(desktop.every(s=>s.includes('Luna')));
 await page.locator('#orders .x').click();
 await page.setViewportSize({width:390,height:844});
 await page.reload();await ready();
 await click('how');await page.locator('#help .primary').click();
 await click('heart');assert.equal(await page.locator('#heart span').textContent(),'129');
 await click('chat');assert(await page.locator('.room').isHidden());await click('chat');
 await click('camera');await page.waitForFunction(()=>!document.querySelector('#error').hidden);
 assert.match(await page.locator('#error').innerText(),/权限/);await click('demo');
 await click('voiceOnly');await page.waitForFunction(()=>!document.querySelector('#error').hidden);
 assert.match(await page.locator('#error').innerText(),/麦克风/);await click('demo');
 checks.push('Help, heart, comments and denied camera/microphone');
 await pick(1);
 await click('send');await click('send');await click('send');
 await eventAt(0,'timed');await shot('echo');
 assert.equal((await automatic(0)).events.filter(k=>k==='combo').length,2);
 await click('history');
 const rows=page.locator('#records div');
 const singles=await rows.allInnerTexts();
 assert.equal(singles.length,3);
 assert(singles.every(text=>text.includes('Luna')&&/×\s*1\b/.test(text)),JSON.stringify(singles));
 await page.locator('#orders .x').click();
 checks.push('Mobile three gifts combine, reply, echo, end, order history');
 // One shared effect builds from 1 to 3 active viewers. Pause after the first
 // join and use only the player controls while the automatic sequence runs.
 await relayIs('idle');
 const relayIndex=await nextRound();
 await click('multi');await click('stagger');await relayIs('running');await activeGuests(1);
 await activeGuests(2);
 await click('play');await playing(false);await page.waitForTimeout(400);
 await relayIs('running');await activeGuests(2);await click('play');
 await activeGuests(3);await shot('relay-live');
 await relayIs('done');
 const observed=await automatic(relayIndex);
 assert.deepEqual(observed.firstRosterJoins,[0,1,2]);
 assert.deepEqual(observed.arrivals.map(row=>row.type),['send','join','join']);
 for(const [i,row] of observed.arrivals.entries()){
  assert(row.visible,'Roster must be visible on the first frame of each gift');
  assert.equal(row.joins,i,JSON.stringify(row));
  assert.equal(row.active.length,i+1,JSON.stringify(row));
  assert(row.active.every((name,j)=>name.includes(guests[j])),JSON.stringify(row))
 }
 checks.push(observed);
 await click('history');
 const history=await rows.allInnerTexts();
 assert.equal(history.length,singles.length+guests.length);
 for(const [i,who] of [...guests].reverse().entries()){
  const text=history[i];
  assert(text.includes(who)&&/×\s*5\b/.test(text),text)
 }
 assert.deepEqual(history.slice(guests.length),singles);
 await shot('relay-history');
 await page.locator('#orders .x').click();
 checks.push('Staggered ×5 gifts pause and resume with three named receipts and no mirror');
 await click('multi');await click('stagger');await relayIs('running');await activeGuests(1);await activeGuests(2);
 await click('relay');await relayIs('idle');await fog(false);
 assert(await page.locator('#pendingCount').isHidden());
 assert(await page.locator('#roster').isHidden());
 assert(await page.locator('#send').isEnabled());
 checks.push('Relay replays from one guest and stops without a lingering effect');
 await click('tools');await click('write');
 const box=await page.locator('#screen').boundingBox();
 await page.mouse.move(box.x+32,box.y+46);await page.mouse.down();await page.mouse.move(box.x+130,box.y+130,{steps:12});await page.mouse.up();
 const imageBytes=await save('saveInk');await click('replay');await playing(true);await playing(false);await click('undo');await click('exitInk');
 checks.push('Mobile drawing, replay, undo and PNG '+imageBytes+' bytes');
 await click('wide');await page.keyboard.press('Escape');assert(!(await page.locator('body').getAttribute('class')||'').includes('clean'));
 await click('tools');await page.locator('#delay').check();await click('close');await click('send');assert.match(await page.locator('#send').innerText(),/取消/);await click('send');
 const fixedIndex=await nextRound();
 await click('tools');await page.locator('#delay').uncheck();await click('fixed');
 await playing(true);await click('play');await playing(false);await click('play');
 await fog(true);if(shots){await page.waitForTimeout(1000);await shot('rainbow')}
 const fixed=await reportAt(fixedIndex);
 assert(fixed.mist&&fixed.events.includes('demo-release'),JSON.stringify(fixed));
 checks.push('Last signature PNG '+await save('action')+' bytes');await click('again');
 checks.push('Focus, escape, delayed send/cancel, test replay, pause, resume and prism');
 if(await page.locator('#record').isEnabled()){
  await click('tools');await click('record');await click('send');await page.waitForTimeout(1300);await click('endTake');
  await page.locator('#take').waitFor();const videoBytes=await save('take');
  checks.push('Canvas video exported '+videoBytes+' bytes')
 }
 await page.goto(url+'?relay=1');await relayIs('running');await activeGuests(1);await activeGuests(2);
 await click('relay');await relayIs('idle');
 checks.push('Direct ?relay=1 link starts the shared gift and accepts stop');
 await page.goto(url+'?burst=1');await relayIs('running');await activeGuests(3);
 await eventAt(0,'timed');await shot('burst-echo');await relayIs('done');
 const burst=await automatic(0);
 assert.deepEqual(burst.first.kinds,['send','join','join']);
 assert.equal(burst.arrivals.length,3);
 await click('history');
 const simultaneous=await rows.allInnerTexts();
 assert.equal(simultaneous.length,3);
 for(const [i,who] of [...guests].reverse().entries()){
  assert(simultaneous[i].includes(who)&&/×\s*5\b/.test(simultaneous[i]),simultaneous[i])
 }
 await page.locator('#orders .x').click();
 checks.push('Three simultaneous ×5 gifts, one echo, three receipts, no mirror');
 await click('play');await activeGuests(3);await click('relay');await relayIs('idle');
 await click('action');await activeGuests(3);await click('relay');await relayIs('idle');
 checks.push('Simultaneous replay and poster control');
 await page.goto(url+'?ten=1');await relayIs('running');await selectedViewer(9);
 await eventAt(0,'send');
 const first=await page.evaluate(()=>window.__giftRounds[0].first);
 assert.deepEqual(first.kinds,['send',...Array(9).fill('join')]);
 assert.equal(first.viewers,10);assert.equal(first.selected,9);
 const viewers=page.locator('#crowdRoster button');
 const labels=await viewers.evaluateAll(items=>items.map(el=>[el.textContent,el.getAttribute('aria-label'),el.title].join(' ')));
 assert(labels.every((s,i)=>s.includes(crowd[i])),JSON.stringify(labels));
 await wait('小满');
 await until(()=>!!document.querySelector('#events li[data-event="land"]'));
 await click('play');await playing(false);
 const pausedAt=await progress();
 assert(pausedAt>0);
 for(const [width,height] of [[320,568],[1440,900],[390,844]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(180);
  const layout=await page.evaluate(()=>({
   width:innerWidth,body:document.body.scrollWidth,root:document.documentElement.scrollWidth,
   roster:document.querySelector('#crowdRoster').getBoundingClientRect().right
  }));
  assert(Math.max(layout.body,layout.root,layout.roster)<=width+1,JSON.stringify(layout));
  await selectedViewer(9)
 }
 assert.equal(await progress(),pausedAt,'Pause must freeze the gift timeline');
 await click('play');await wait('小满');
 await viewers.nth(1).click();await selectedViewer(1);await wait('星月');
 assert(await progress()>=pausedAt-.01,'Changing viewer restarted the effect');
 await shot('ten-viewer');
 await viewers.nth(9).click();await selectedViewer(9);await wait('小满');
 await eventAt(0,'timed');await shot('ten-echo');
 await relayIs('done');
 const trace=await automatic(0);
 assert.equal(trace.arrivals.length,10);
 checks.push({ten:trace});
 await click('history');
 const tenRows=await rows.allInnerTexts();
 assert.equal(tenRows.length,10);
 for(const [i,who] of [...crowd].reverse().entries()){
  const receipt=tenRows[i];
  assert(receipt.includes(who)&&/×\s*5\b/.test(receipt),receipt)
 }
 await shot('ten-history');await page.locator('#orders .x').click();
 await click('play');await selectedViewer(9);await click('relay');await relayIs('idle');
 await click('multi');await click('ten');await selectedViewer(9);await click('relay');await relayIs('idle');
 await fog(false);assert(await page.locator('#pendingCount').isHidden());
 checks.push('Ten concurrent ×5 gifts, first-frame receipts, pause, perspective switch, no mist, ten records, replay and stop');
 await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);await ready();
 assert.equal(await page.locator('#tiers [aria-pressed="true"]').getAttribute('data-n'),'5');
 await page.waitForFunction(()=>document.getElementById('source').textContent.includes('模拟音量'));
 await pick(10);const fileIndex=await nextRound();await click('send');await signature('Luna','signature-file');
 await automatic(fileIndex,'sustain',true);
 checks.push('Standalone file opens and reaches the mirror from a single send');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({pass:true,browser:browser.version(),checks,errors},null,2))
 }catch(e){console.error(e,errors);process.exitCode=1}finally{await browser?.close();server.close()}
})()
