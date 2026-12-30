const {chromium}=require("playwright"),fs=require("node:fs"),assert=require('node:assert/strict');
async function run(){
fs.mkdirSync('qa/frames',{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
const p=await b.newPage({viewport:{width:1440,height:900},permissions:[]}),errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>{
 let n=0,raf=new Map();window.requestAnimationFrame=cb=>{raf.set(++n,cb);return n};
 window.tick=t=>{const a=raf;raf=new Map();for(const f of a.values())f(t)};
 Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('Hardware disabled')}}})
});
const shots=process.env.FULL?Array.from({length:(process.env.TIER==="5"?131:162)},(_,i)=>i):[42,55,66,73,79,87,93,101,112,120,127];
for(const scene of process.argv.slice(2)){
 const base=process.env.URL||'http://127.0.0.1:5208/';
 const q=scene==='warm'?'':scene==='dark'?'&light=original':scene==='close'?'&light=day&close=1':'&light=day';
 await p.goto(base+'?glow=1&auto=1&practice=1&show='+(process.env.SHOW||'voice')+q+'&v=48&tier='+(process.env.TIER||'10'));
 await p.waitForFunction(()=>!document.querySelector('#daySample').disabled,null,{polling:40});
 await p.evaluate(()=>document.fonts.ready);
 console.log(scene,await p.evaluate(()=>{const a=photoPose();return [a.cx,a.cy,a.rx,a.ry,a.crown?.[8],a.light,a.exposure?.length]}));
 let from=0;
 for(const n of shots){
  const data=await p.evaluate(([start,end])=>{
    for(let i=start;i<=end;i++)tick(1000+i*1000/30);
    return document.querySelector('#screen').toDataURL('image/jpeg',.968).split(',')[1]
  },[from,n]);
  fs.writeFileSync('qa/frames/'+(process.env.TAG||'')+scene+String(n).padStart(3,'0')+'.jpg',Buffer.from(data,'base64'));
  from=n+1
 }
}
assert.deepEqual(errors,[])
}finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
