'use strict';
// A single shared round, with one public frame and ten private receipts.
// Local browser automation only. Use node start.cjs on port 5210.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.addInitScript(()=>Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('No devices')}}}));
  await p.goto('http://127.0.0.1:5210/?trio=1&chorus=1');
  await p.waitForSelector('#trioCard:visible');
  const accounts=await p.locator('#compareSender option').evaluateAll(opts=>opts.map(o=>[o.value,o.text]));
  assert.equal(accounts.length,10);
  await p.locator('#compareRange').evaluate(e=>{e.value=870;e.dispatchEvent(new Event('input',{bubbles:true}))});
  const canvas=id=>p.locator('#'+id+'View').evaluate(c=>c.toDataURL());
  const shared=await canvas('audience');
  const exported=[];
  for (const [value,name] of accounts){
   await p.selectOption('#compareSender',value);
   await p.click('#trioCard');
   const label=await p.locator('#cardTitle').textContent();assert.equal(label,name+' 的留名卡');
   const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#saveCard')]);
   const buf=fs.readFileSync(await dl.path());
   assert.equal(buf.readUInt32BE(16),960);assert.equal(buf.readUInt32BE(20),1280);
   assert(!exported.some(x=>x.equals(buf)));exported.push(buf);
   await p.click('#closeCard');
   for(const view of ['host','sender','audience'])assert(await canvas(view)===shared,view+' changed while switching users');
  }
  assert.equal(exported.length,10);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({simulatedAccounts:accounts.length,pngExports:exported.length,distinctPNGs:exported.length,size:[960,1280],samePublicFrame:true,errors},null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
