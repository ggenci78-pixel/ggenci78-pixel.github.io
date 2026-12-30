'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[],requests=[];
  const base=process.env.URL||'http://127.0.0.1:5209/';
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(['POST','PUT','PATCH'].includes(r.method()))requests.push(r.url())});
  await p.goto(base+'study.html');
  await p.click('#start');
  const versions=[];
  for(let i=0;i<2;i++){
   const f=p.frameLocator('iframe');
   await f.locator('#hostView').waitFor({state:'visible'});
   await f.locator('#hostTotal').getByText('100',{exact:true}).waitFor({state:'visible'});
   await p.waitForSelector('#rate:enabled');
   await p.waitForTimeout(550);
   versions.push(await f.locator('#trioCard').isVisible()?'card':'plain');
   await p.click('#rate');
   for(const field of await p.locator('#ratings fieldset').all())await field.locator('label').first().click();
   await p.click('#next')
  }
  assert.deepEqual([...versions].sort(),['card','plain']);
  await p.locator('#choice label').first().click();await p.click('#choice button');
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
  const data=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  assert.deepEqual(data.responses,[{trials:versions.map(version=>({version,ease:'easy',distraction:'none'})),preference:'first',selected:versions[0]}]);
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);console.log('OK',versions,'same 100-gift scene, local answer export, no writes')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
