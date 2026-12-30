const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
 const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[];
 p.setDefaultTimeout(14500);
 p.on('pageerror',e=>{console.log(e.message); errors.push(e.message)});
 await p.addInitScript(()=>{Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('hardware disabled')}}})});
 const base=process.env.URL||'http://127.0.0.1:5210/';
 const click=id=>p.locator('#'+id).click(),txt=id=>p.locator('#'+id).textContent();
 const checkCard=async(group=false)=>{
   const heart=await p.locator('#heart').boundingBox(),badge=await p.locator('#ownCard').boundingBox();
   if(group && await p.locator('.crowded #heart').count()){assert.equal(heart,null);return}
   assert(heart&&badge&&badge.x+badge.width<heart.x,'The like button must stay clear of the gift card')
 };
 const shot=file=>p.screenshot({path:'qa/'+file+'.jpg',quality:89});
 const goto=q=>p.goto(base+'?'+q,{waitUntil:'domcontentloaded'});
 const seek=n=>p.locator('#compareRange').evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))},n);
 const canvas=id=>p.locator('#'+id).evaluate(c=>c.toDataURL());
 const testMobile=async()=>{await p.setViewportSize({width:390,height:840});await p.waitForTimeout(170);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390))};
 await goto('trio=1&chorus=1');
 await p.waitForSelector('#trioCard:visible');assert.equal(await txt('hostTotal'),'100');console.log('duration',await txt('compareTotal'));
 await seek(310);await shot('ten44');
 await click('trioCard');assert((await txt('cardTitle')).includes('小满'));
 const [dl]=await Promise.all([p.waitForEvent('download'),click('saveCard')]);const buf=fs.readFileSync(await dl.path());
 assert.equal(buf.readUInt32BE(16),960);assert.equal(buf.readUInt32BE(20),1280);await shot('print44');await click('closeCard');
 await seek(862);await shot('mist44');
 const before=await canvas('audienceView');assert(before===await canvas('hostView'));assert(before===await canvas('senderView'));
 await p.selectOption('#compareSender','id:viewer-01');
 assert.equal(before===await canvas('audienceView'),true);
 await click('trioCard');assert.equal(await txt('cardTitle'),'Luna 的留名卡');await click('closeCard');
 await click('compareGuests');assert.equal(await p.locator('#records div').count(),10);assert.equal(await p.locator('#records .cardLink').count(),1);await p.locator('#orders .x').click();
 await testMobile();await shot('narrow44');await click('sceneCrowd');await seek(300);
 assert(await p.locator('#trioCard').isHidden());assert.equal(await txt('hostTotal'),'50');
 await click('sceneSolo');await seek(800);await click('trioCard');await click('closeCard');
 await click('compareExit');await shot('narrowSolo44');
 await click('multi');await click('dew');await p.waitForSelector('#ownCard:visible');await checkCard(true);await shot('narrowGroup44');await click('ownCard');await click('closeCard');await click('relay');
 await p.setViewportSize({width:1440,height:900});
 await goto('glow=1&auto=1&practice=1&show=voice');
 await p.waitForSelector('#demo:enabled');await p.waitForTimeout(1700);
 await shot('voice44');assert(await p.locator('#ownCard').isHidden());
 await p.click('[data-n="5"]');await click('send');assert(await p.locator('#ownCard').isHidden());
 await click('send');await p.waitForSelector('#ownCard:visible');await checkCard();await testMobile();await checkCard();await p.setViewportSize({width:1440,height:900});await click('ownCard');assert((await txt('cardTitle')).includes('Luna'));await click('closeCard');
 await click('history');assert.equal(await p.locator('#records .cardLink').count(),1);await p.locator('#records .cardLink').click();await click('closeCard');await p.locator('#orders .x').click();
 await p.waitForTimeout(520);await shot('single44');assert.deepEqual(errors,[]);
 console.log('OK. Ten claims, one shared pane. Camera/mic disabled.')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
