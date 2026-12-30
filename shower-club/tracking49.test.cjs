'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const read=name=>require('node:fs').readFileSync(require('node:path').join(__dirname,name),'utf8');
const source=read('input.js');
const LiveInput=new Function(source+';return LiveInput')();

// A 15 Hz pose worker and 30 Hz renderer, in the same 405x720 crop
// used for the gesture and water layers. No camera access.
function model(visit=()=>{}){
  const tracker=Object.assign(Object.create(LiveInput.prototype),{sampleId:0,mode:'camera',paused:true,clock:0});
  return function frame(x,y,r,frozen=false,lift=0){
    const p={cx:x,cy:y,rx:r,ry:1.12*r,lx:x-136,ly:y+175-lift,sx:x+136,sy:y+178,
      roll:0,quality:1,leftQuality:.98,rightQuality:.98,moving:[true,true,true]};
    const roof=Float32Array.from({length:288},(_,j)=>{
      const u=(37.5+405*(j+.5)/288-(frozen?240:x))/(frozen?100:r);
      return Math.abs(u)>=1?-1:(frozen?310:y)-1.38*(frozen?100:r)*Math.sqrt(1-u*u)
    });
    tracker._acceptPose(p,null,roof);
    const first=tracker.step(1/30);
    visit(first);visit(tracker.step(1/30));
    return first
  }
}
test('mask-confirmed camera motion keeps the crown and shoulder contacts in phase',()=>{
  const frame=model();
  frame(240,310,100);
  const error=[0,0,0,0];
  for(const n of [1,2,3,4,5,4,3,2,1,0]){
    const x=240+n*10,y=310-n*8,r=100,p=frame(x,y,r);
    const errors=[p.cx-x,p.cy-p.ry*p.crown[8]-(y-1.38*r),p.lx-(x-136),p.sy-(y+178)];
    errors.forEach((v,i)=>error[i]=Math.max(error[i],Math.abs(v)))
  }
  assert(error.every(v=>v<3.5),JSON.stringify(error))
});
test('moving closer tracks the measured width without pulling the rain onto the forehead',()=>{
  const frame=model();
  frame(240,310,100);
  let width=0,contact=0;
  for(const r of [105,110,115,120,125,120,115,110,105,100]){
    const p=frame(240,310,r);
    width=Math.max(width,Math.abs(p.rx-r));
    contact=Math.max(contact,Math.abs(p.cy-p.ry*p.crown[8]-(310-1.38*r)))
  }
  assert(width<4&&contact<6,JSON.stringify({width,contact}))
});
test('a stationary outline does not fast-track a landmark glitch',()=>{
  const frame=model();
  frame(240,310,100);
  const p=frame(250,310,106,true);
  assert(p.cx<246&&p.rx<102);
  for(let n=0;n<12;n++){
    const q=frame(240,310,100);
    assert(Number.isFinite(q.cx)&&q.crown.every(Number.isFinite))
  }
});

test('swaying together cannot trigger a shoulder, a gentle unilateral lift still can',()=>{
  const GiftReply=new Function(read('water.js')+'\n'+read('gift.js')+';return GiftReply')();
  const reply=new GiftReply(),events=[];
  const frame=model(p=>{
    const before=reply.guard;
    reply.gesture(p,false,1/30);
    if(reply.guard&&reply.guard!==before)events.push(reply.guard)
  });
  for(let n=0;n<75;n++)frame(240+25*Math.sin(n*.36),310+19*Math.sin(n*.48),100);
  for(let n=0;n<12;n++)frame(240,310,100);
  assert.deepEqual(events,[]);
  for(const lift of [1,2,3,4,5,6,6,6,6,6,5,4,3,2,1,0])frame(240,310,100,false,lift);
  assert.deepEqual(events,['shoulder0'])
});

// The same sloped fabric edge can slide sideways while the singer raises
// one shoulder. Register horizontal image motion but retain the lift.
test('a pan does not arm sloped sleeves, a concurrent lift still arms the correct side',async()=>{
  const {MotionGate}=await import('./vision/motion.mjs');
  for(const raised of [0,-1,1]){
    const gate=new MotionGate(),seen=[false,false];
    for(let n=0;n<100;n++){
      const ms=n*70,pan=4*Math.sin(Math.PI*ms/1750);
      const lift=6.5*Math.max(0,Math.min(1,(ms-420)/380));
      const points=Array.from({length:13},()=>[.5+pan/54,.43,1]);
      points[7][0]+=.19;points[8][0]-=.19;
      points[11]=[.9+pan/54,.76,1];points[12]=[.1+pan/54,.76,1];
      const pixels=new Uint8ClampedArray(54*96*4);
      for(let x=0;x<54;x++)for(let y=0;y<96;y++){
        const u=x-27-pan,i=(54*y+x)*4;
        const edge=65+.47*(Math.abs(u)-15)-(Math.sign(u)===raised?lift/7.5:0);
        const shade=y<55?128+66*Math.sin(.35*u+.15*y):
          195-91*Math.max(0,Math.min(1,y-edge));
        pixels[i]=pixels[i+1]=pixels[i+2]=shade;pixels[i+3]=255
      }
      const motion=gate.read(pixels,points,ms);
      for(let k=0;k<2;k++){
        if(k*2-1!==raised)assert.equal(motion[k+1],false,JSON.stringify({n,k,raised}));
        if(gate.rising[k])seen[k]=true
      }
    }
    assert.deepEqual(seen,[raised===-1,raised===1])
  }
});
