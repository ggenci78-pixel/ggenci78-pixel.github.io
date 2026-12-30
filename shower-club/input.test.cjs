// Offline integration checks. No real device or network operations.
// Run with node --test input.test.cjs
const {test}=require('node:test'),assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'input.js'),'utf8');
const stream=()=>{
  const track={stopped:false,addEventListener(k,f){this[k]=f},stop(){this.stopped=true}};
  return {track,getTracks:()=>[track]}
};
function testBed(useWorker=false){
  const events={},state={revoked:[],requests:[],shift:0,blank:false};
  const ctx={
    calls:[],save(){},restore(){},setTransform(){},clearRect(){},
    drawImage(...args){this.calls.push(args)},translate(x,y){this.calls.push(['move',x,y])},
    scale(x,y){this.calls.push(['scale',x,y])},
    getImageData(){
      const data=new Uint8ClampedArray(160*240*4);
      if(!state.blank){
        for(let y=0;y<240;y++)for(let x=0;x<160;x++){
          const i=(y*160+x)*4;
          const l=128+120*Math.sin((y*173+(x-state.shift)*537)*1.1237+Math.cos(y*(x-state.shift)));
          data[i]=data[i+1]=data[i+2]=l;data[i+3]=255
        }
      }
      return {data,width:160,height:240}
    }
  };
  const listen={addEventListener(k,f){events[k]=f},removeEventListener(k){delete events[k]}};
  const document={...listen,body:{appendChild(){}},createElement(type){
    return type==='canvas'?{getContext:()=>ctx}:{
      style:{},currentTime:0,readyState:4,videoWidth:1920,videoHeight:1080,setAttribute(){},removeAttribute(){},
      pause(){this.paused=true},load(){},remove(){this.removed=true},
      async play(){this.paused=false;if(state.invalid)throw new Error('bad file')}
    }
  }};
  class TestURL extends URL{
    static createObjectURL(){return 'blob:local'}
    static revokeObjectURL(s){state.revoked.push(s)}
  }
  class AudioContext{
    constructor(){this.state='running';this.sampleRate=48000}
    createAnalyser(){return {frequencyBinCount:1024,connect(){},disconnect(){},getFloatFrequencyData(b){b.fill(-Infinity);b[20]=-24}}}
    createMediaStreamSource(){return {connect(){},disconnect(){}}}
    createMediaElementSource(v){return this.createMediaStreamSource(v)}
    createGain(){return {gain:{},connect(){}}}
    async close(){this.state='closed'}
  }
  const window={...listen,AudioContext};
  if(useWorker){
    document.baseURI='http://localhost/show/index.html';
    window.location={protocol:'http:'};
    window.Worker=class{
      constructor(url){this.url=url;this.sent=[];state.worker=this}
      emit(data){this.onmessage({data})}
      terminate(){this.terminated=true}
      postMessage(msg){this.sent.push(msg)}
    };
    window.OffscreenCanvas=class{};
    window.createImageBitmap=()=>Promise.resolve({close(){state.closed=true}})
  }
  const navigator={mediaDevices:{async getUserMedia(payload){
    state.requests.push(payload);return state.stream()
  }}};
  const LiveInput=new Function('window','document','URL','navigator',source+';return LiveInput')(window,document,TestURL,navigator);
  const input=new LiveInput();
  return {input,ctx,events,state,document}
}
test('camera crop, mirror, calibration, movement, obscuration, cleanup',async()=>{
  const {input,ctx,state,document,events}=testBed();
  const s=stream();state.stream=()=>s;
  assert.equal(input.step(1/30),null);
  assert.equal(await input.camera(),true);
  assert.equal(input.mode,'camera');
  assert.equal(state.requests[0].audio,false);
  assert.equal(input.draw(ctx),true);
  assert.deepEqual(ctx.calls[0],['move',480,0]);
  assert.deepEqual(ctx.calls[1],['scale',-1,1]);
  assert.deepEqual(ctx.calls[2].slice(1),[656.25,0,607.5,1080,37.5,0,405,720]);
  assert(input.point(243,315));
  const first=input.step(.02);assert.equal(first.cx,243);assert.equal(first.cy,315);
  state.shift=4;
  for(let i=0;i<4;i++){input.video.currentTime+=.05;input.step(.05)}
  assert(Math.abs(input.step(.02).cx-255)<4);
  state.blank=true;
  for(let i=0;i<14;i++){input.video.currentTime+=.05;input.step(.05)}
  assert.equal(input.quality,0);assert.match(input.status,/校准/);
  document.hidden=true;events.visibilitychange();
  assert(s.track.stopped);assert.equal(input.mode,'demo');input.dispose()
});
test('local video and opt-in mic, silent gain, stop on switch and removal',async()=>{
  const {input,ctx,state}=testBed();
  const mic=stream(),cam=stream();state.stream=()=>mic;
  assert(await input.file({name:'local.mp4'}));assert.equal(state.requests.length,0);
  const v=input.video;input.draw(ctx);assert.equal(ctx.calls[0][0],v);
  input.step(.05);assert(input.level>.05&&input.hasAudio);assert.equal(input.clip.session.gain.gain.value,0);
  input.setSound(true);assert.equal(input.clip.session.gain.gain.value,1);
  assert(await input.microphone(true));assert(input.mic);assert.equal(input.clip.session.gain.gain.value,0);
  assert.equal(state.requests[0].video,false);input.step(.05);assert(input.level>.05);
  state.stream=()=>cam;assert(await input.camera());
  assert(v.removed&&mic.track.stopped);assert.equal(input.mic,false);assert.deepEqual(state.revoked,['blob:local']);
  cam.track.ended();assert(cam.track.stopped);assert.equal(input.mode,'demo');assert.match(input.error,/断开/);
  input.dispose()
});
test('permissions, partial opens and interrupted requests do not leak streams',async()=>{
  const {input,state}=testBed();
  state.stream=()=>{throw Object.assign(new Error(),{name:'NotAllowedError'})};
  assert.equal(await input.camera(),false);assert.match(input.error,/权限/);
  assert.equal(await input.microphone(true),false);assert.match(input.error,/权限/);
  state.invalid=true;assert.equal(await input.file({}),false);assert.deepEqual(state.revoked,['blob:local']);
  const pending=()=>{let release;const promise=new Promise(r=>release=r);return {release,promise}};
  const a=pending(),cam=stream();state.stream=()=>a.promise;
  const opening=input.camera();input.stop();a.release(cam);assert.equal(await opening,false);assert(cam.track.stopped);
  const b=pending(),mic=stream();state.stream=()=>b.promise;
  const openingMic=input.microphone(true);input.dispose();b.release(mic);
  assert.equal(await openingMic,false);assert(mic.track.stopped)
});

const landmarks=()=>[[240,310],[260,280],[277,280],[290,280],[220,280],[203,280],[190,280],
  [315,301],[165,301],[262,350],[218,350],[405,545],[78,530]]
  .map(([x,y])=>[(x-37.5)/405,y/720,.98]);

test('pose worker bounds in-flight frames, maps screen side, invalidates loss and releases streams',async()=>{
  const {input,state}=testBed(true),cam=stream();state.stream=()=>cam;
  try{
    assert(await input.camera());
    const w=state.worker;
    assert.equal(w.url.href,'http://localhost/show/vision/pose.worker.js?v=49');
    assert.equal(input.trackerMode,'loading');
    assert.equal(input.step(.03).quality,0);
    w.emit({type:'ready'});assert.equal(input.trackerMode,'pose');
    input.step(.03);await Promise.resolve();
    for(let i=0;i<20;i++){input.video.currentTime+=.05;input.step(.05)}
    assert.equal(w.sent.length,1);
    const id=w.sent[0].id;
    w.emit({type:'pose',id:id-1,points:landmarks(),ms:41});
    assert.equal(input.quality,0);
    w.emit({type:'pose',id,points:landmarks(),ms:24.36});
    const normal=input.step(.03);
    assert.equal(input.inferenceMs,24.4);
    assert(normal.cx>239&&normal.cx<241&&normal.quality>.9);
    assert(normal.lx<100&&normal.sx>390&&normal.ly<normal.sy);
    assert(normal.leftQuality>.9&&normal.rightQuality>.9);
    const feed=async points=>{
      input.video.currentTime+=.11;input.session.next=0;input.step(.05);await Promise.resolve();
      w.emit({type:'pose',id:w.sent.at(-1).id,points,ms:12});
      return input.step(.03)
    };
    const one=landmarks();one[12][2]=.13;
    const weak=await feed(one);
    assert.equal(weak.leftQuality,0);assert(weak.rightQuality>.9);
    assert(weak.sampleId>normal.sampleId);
    assert.equal((await feed([])).quality,0);
    const bad=landmarks();bad[0][0]=NaN;
    assert.equal((await feed(bad)).quality,0);
    const recovered=await feed(landmarks());
    assert(recovered.quality>.9);
    assert(input.point(258,280));assert(Math.abs(input.pose.cx-258)<1);
    input.stop();assert(w.terminated&&cam.track.stopped);
    w.emit({type:'pose',id:w.sent.at(-1).id,points:landmarks(),ms:6});
    assert.equal(input.trackerMode,'off');assert.equal(input.step(.04),null)
  }finally{input.dispose()}
});
test('worker failure keeps camera active in local mode and a stale copy is closed on stop',async()=>{
  const {state,input}=testBed(true);state.stream=()=>stream();
  try{
    await input.camera();
    const first=state.worker;
    first.emit({type:'error',reason:'No SIMD'});
    assert(first.terminated);assert.equal(input.mode,'camera');assert.equal(input.trackerMode,'local');
    input.point(240,290);assert(input.quality>.22);
    for(let i=0;i<12;i++)input.step(.05);
    assert.equal(input.quality,0);
    await input.camera();
    state.worker.emit({type:'ready'});input.step(.04);input.stop();await Promise.resolve();
    assert(state.worker.terminated&&state.closed);
  }finally{input.dispose()}
});
test('local tracker ignores no-face frames and needs a fresh video sample after loss',async()=>{
  const {state,input}=testBed();state.stream=()=>stream();state.blank=true;
  try{
    await input.camera();
    assert.equal(input.trackerMode,'local');
    for(let i=0;i<15;i++){input.video.currentTime+=.06;assert.equal(input.step(.06).quality,0)}
    assert.equal(input.track.points.length,0);
    state.blank=false;
    assert(input.point(230,285));const pose=input.step(.05);
    assert.equal(pose.sampleId,input.step(.05).sampleId);
    for(let i=0;i<12;i++)input.step(.05);
    assert.equal(input.quality,0)
  }finally{input.dispose()}
});

test('the worker gate rejects still frames and global lighting changes, and localizes shoulder motion',async()=>{
 const {MotionGate}=await import('./vision/motion.mjs');
 const g=new MotionGate(),im=new Uint8ClampedArray(54*96*4).fill(70);
 const p=landmarks();
 assert.deepEqual(g.read(im,p,0),[false,false,false]);
 assert.deepEqual(g.read(im,p,80),[false,false,false]);
 im.fill(110);assert.deepEqual(g.read(im,p,160),[false,false,false]);
 for(let y=59;y<76;y++)for(let x=1;x<10;x++)im.fill((x+y)%2?35:180,(y*54+x)*4,(y*54+x+1)*4);
 assert.deepEqual(g.read(im,p,240),[false,true,false]);
 assert.deepEqual(g.read(im,p,360),[false,true,false]);
 assert.deepEqual(g.read(im,p,760),[false,false,false])
});

test('the shower tracks the outer hair edge above a brighter inner hairline',()=>{
  const surfaceSource=source.replace('return class LiveInput','return {fitSurface}; class LiveInput');
  const {fitSurface}=new Function(surfaceSource+';return LiveInput')();
  const p={cx:240,cy:300,rx:110,ry:124,quality:1};
  function portrait(background,part){
    const g=new Float32Array(160*240);
    for(let y=0;y<240;y++)for(let x=0;x<160;x++){
      const u=(x*3-p.cx)/p.rx;
      const height=(p.cy-y*3)/p.ry;
      const arc=Math.sqrt(Math.max(0,1-u*u));
      const outside=Math.abs(u)>1||height>(1.38+part*u)*arc;
      g[y*160+x]=outside?background:height<.98*arc?226:45
    }
    return g
  }
  const first={...p};fitSurface(first,null,portrait(197,.15));
  const second={...p};fitSurface(second,first,portrait(195,.14));
  assert.deepEqual(first.light,[1,1,1]);
  assert(first.crown[8]>1.34&&first.crown[8]<1.48,'clear the forehead');
  assert(first.crown[14]>first.crown[2]+.08,'follow a sloped crown');
  assert(second.crown.every((r,i)=>Math.abs(r-first.crown[i])<.05));
  const dark={...p};fitSurface(dark,null,portrait(22,0));
  assert.deepEqual(dark.light,[0,0,0]);
  const uncertain={...p};fitSurface(uncertain,null,null);
  assert(uncertain.crown.every(h=>Number.isFinite(h)&&h>1.12&&h<1.34));
});

test('the camera profile only follows the foreground connected to the face',async()=>{
  const {upperEdge}=await import('./vision/silhouette.mjs');
  const pts=landmarks(),w=288,h=512,prob=new Float32Array(w*h);
  for(let x=40;x<240;x++){
    const top=x<70?0:96;
    for(let y=top;y<290;y++)prob[y*w+x]=.98;
    for(let y=43;y<61;y++)prob[y*w+x]=1;
    prob[140*w+x]=0; // a small hole in the mask, not a second boundary
  }
  const mask={width:w,height:h,getAsFloat32Array:()=>prob};
  const roof=upperEdge(mask,pts);
  prob.fill(0); // callback memory is recycled immediately
  assert.equal(roof[10],-1);
  assert.equal(roof[60],0);
  assert.equal(roof[144],135);
  assert.equal(upperEdge(mask,[]),null);
  assert.equal(upperEdge(null,pts),null)
});

const hairApi=new Function(source.replace('return class LiveInput',
  'return {fitSurface,landmarksToPose}; class LiveInput')+';return LiveInput')();
const contact=(p,i=8)=>p.cy-p.ry*p.crown[i]*Math.sqrt(1-((i-8)/10)**2);
test('a soft outer rim wins over a sharp hairline even beyond the old ellipse search',()=>{
  const p={cx:240,cy:307,rx:109,ry:125,quality:1};
  const gray=new Float32Array(160*240).fill(53);
  gray.fill(42,24*160); // weak hair on a dark wall, y=72
  gray.fill(230,58*160); // strong skin transition, y=174
  const edge=new Float32Array(288).fill(75);
  edge[144]=174;
  const before={...p,crown:Array(17).fill(1.05),light:[0,0,0]};
  hairApi.fitSurface(p,before,gray,edge);
  assert(Math.abs(contact(p)-72)<4);
  assert(p.crown[8]>1.75);
  assert.equal(p.cy,307)
});
test('cropped top stays offscreen while the visible sides still receive drops',()=>{
  const p={cx:226,cy:255,rx:169,ry:190,quality:1};
  const edge=Float32Array.from({length:288},(_,x)=>Math.max(0,Math.abs(x-134)-39));
  edge.fill(-1,131,138);
  const gray=new Float32Array(160*240).fill(49);
  gray.fill(246,19*160);
  hairApi.fitSurface(p,null,gray,edge);
  assert(contact(p)<0);
  assert(contact(p,1)>25&&contact(p,15)>25);
  assert(p.crown.every(Number.isFinite))
});
test('a visible rim beside the frame edge can be resolved even when the mask is soft',()=>{
  const p={cx:240,cy:251,rx:160,ry:180,quality:1};
  const gray=new Float32Array(160*240).fill(68);
  gray.fill(152,4*160);
  gray.fill(39,7*160);
  hairApi.fitSurface(p,null,gray,new Float32Array(288));
  assert(Math.abs(contact(p)-12)<4)
});
test('a near camera can measure hair above visible eyes even with cropped shoulders',()=>{
  const close=landmarks().map(([x,y,c])=>[.5+1.88*(x-.5),.39+1.88*(y-.39),c]);
  const p=hairApi.landmarksToPose(close);
  assert(p&&p.rx>160&&p.quality>.9);
  assert.equal(p.leftQuality,0);assert.equal(p.rightQuality,0);
  hairApi.fitSurface(p,null,null,new Float32Array(288).fill(5));
  assert(Math.abs(contact(p)-5)<3)
});

test('only one missing inference on a nearly identical frame can be bridged',async()=>{
 const {MotionGate}=await import('./vision/motion.mjs');
 const g=new MotionGate(),img=new Uint8ClampedArray(54*96*4).fill(78);
 g.read(img,landmarks(),0);assert.equal(g.unchanged,false);
 g.read(img,[],80);assert.equal(g.unchanged,true);
 g.read(img,[],160);assert.equal(g.unchanged,false);
 g.read(img,landmarks(),240);
 img.fill(0);g.read(img,[],320);assert.equal(g.unchanged,false);
 g.read(img,landmarks(),400);g.read(img,[],650);assert.equal(g.unchanged,false)
});

test('slow network starts lightweight tracking and upgrades the same camera after a late ready',async()=>{
 const {input,state}=testBed(true),cam=stream();state.stream=()=>cam;
 try{
   assert(await input.camera());const w=state.worker;
   for(let i=0;i<10;i++){input.video.currentTime+=.05;input.step(.05)}
   assert.equal(input.trackerMode,'local');assert(input.track.gray);
   assert(!w.terminated);assert.equal(w.sent.length,0);
   assert.equal(state.requests.length,1);
   w.emit({type:'ready'});assert.equal(input.trackerMode,'pose');
   assert.equal(input.quality,0);
   input.video.currentTime+=.05;input.step(.05);await Promise.resolve();
   assert.equal(w.sent.length,1);
   w.emit({type:'pose',id:w.sent[0].id,points:landmarks(),ms:17});
   assert(input.quality>.9);assert.equal(state.requests.length,1);
   assert(!cam.track.stopped);input.stop();assert(w.terminated&&cam.track.stopped)
 }finally{input.dispose()}
});

test('cancelling a slow camera preparation cannot resurrect tracking or acquire another stream',async()=>{
 const {input,state}=testBed(true),cam=stream();state.stream=()=>cam;
 try{
   assert(await input.camera());const w=state.worker;
   for(let i=0;i<4;i++){input.video.currentTime+=.12;input.step(.12)}
   assert.equal(input.trackerMode,'local');
   input.stop();w.emit({type:'ready'});
   assert.equal(input.trackerMode,'off');assert.equal(input.session,null);
   assert.equal(state.requests.length,1);assert(w.terminated&&cam.track.stopped)
 }finally{input.dispose()}
});
