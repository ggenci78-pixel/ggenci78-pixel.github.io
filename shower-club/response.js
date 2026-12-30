// Per-gift reaction tracks. Neither a gesture nor an audio phrase can hold
// back the drop, echo or autograph. Values are in wall seconds.
const responses=(()=>{
 const envelope=(dt,up,hold,end)=>smooth(0,up,dt)*(1-smooth(hold,end,dt));
 const fresh=()=>({level:0,body:0,accent:0,lastBeat:-10,beats:[],held:0,off:.4,
   recent:[],since:0,release:0,latched:false,free:0,lastMove:-4,peak:0,heard:false});
 // The gesture gate decides whether a motion is genuine. Once qualified,
 // the measured displacement drives both pearls.
 function amount(q,p,kind,dir){
   const d=q.neutral;
   if(!d||!p||p.quality<.22)return 0;
   if(kind==='tilt')return clamp((((p.roll||0)-d[2])*dir-.045)/.20);
   const i=dir<0?0:1;
   if(!q.shoulderReady[i]||d[i+3]==null)return 0;
   const y=i?p.sy:p.ly,rx=max(30,p.rx);
   // Moving the entire head and torso up together isn't a bigger shrug.
   const vertical=(d[i+3]-y)/rx,relative=vertical-(d[5]-p.cy)/rx;
   return clamp((min(vertical,relative)-.014)/.173)**.73
 }
 function register(g,p,r,kind){
   const q=g.q;
   const dir=kind==='tilt'?(q.candidate==='tilt-1'?-1:1):(q.candidate==='shoulder0'?-1:1);
   const hit=new Side(p,dir).at(.62);
   const e={at:g.elapsed,dir,power:clamp(amount(q,p,kind,dir),.22,1),kind,id:q.candidate,
     hit:{x:hit.x,y:hit.y,angle:Math.atan(new Side(p,dir).slope(.62))*dir,side:dir}};
   if(kind==='shoulder'){
     const until=(LAND_AT-g.clock)/g.speed;
     e.contactDelay=until>0&&until<.245?until:0;
     const labels=r.labels;
     e.uncovered=g.mist||q.sent&&g.elapsed-q.releasedSec>.48||
       (labels&&labels.every(b=>b.side!==dir||b.a<.15))
   }
   // A direct side change starts at the new side's neutral position. Never
   // transfer an old hold (or its velocity) to a different shoulder.
   if(r[kind]?.dir!==dir)r[kind==='tilt'?'lean':'raised']=0;
   r[kind]=r.move=e;r.lastMove=g.elapsed;r.latched=true;r.free=0;
   q.boost=kind;q.boostAt=g.clock;g.emit(kind)
 }
 // Keep the neutral pose for successive rehearsals on the same camera.
 // A new camera session or tracking loss always starts from scratch.
 const sessions=new WeakMap();
 function motion(g,p,dt,r){
   const q=g.q,key=g.cameraSession,sec=g.elapsed;
   if(key&&!r.seeded){
     const old=sessions.get(key);
     if(old&&performance.now()-old.last<900&&p?.quality>=.3&&old.neutral){
       q.neutral=old.neutral.slice();q.shoulderReady=old.sides.slice();q.guard=old.guard;
       r.latched=old.latched;r.previousGuard=old.guard;g.qualityTime=max(g.qualityTime,.18);
     }
     r.seeded=true
   }
   const active=q.gesture(p,g.qualityTime<.13,dt);
   if(q.power<.36)r.free+=dt;else r.free=0;
   if(r.free>.115)r.latched=false;
   const last=r.move?.id||r.previousGuard;
   // On a bilateral shrug, the higher shoulder can alternate by a few
   // pixels. A side change needs a real handoff, even after cooldown.
   const previousSide=last==='shoulder0'?-1:last==='shoulder1'?1:0;
   const handoff=active==='shoulder'&&previousSide;
   const different=active&&last&&last!==q.candidate&&(!handoff||
     amount(q,p,active,-previousSide)>amount(q,p,active,previousSide)+.17);
   if(active&&(!r.latched||different)&&sec-r.lastMove>.29)register(g,p,r,active);
   const e=r.move,target=r.latched&&e?amount(q,p,e.kind,e.dir):0;
   // Smooth the measured displacement across pose frames. A performer
   // can modulate a gesture after triggering it, without a second spray.
   const follow=(v=0,to=0)=>mix(v,to,1-exp(-dt/(to>v?.062:.089)));
   r.lean=follow(r.lean,e?.kind==='tilt'?target:0);
   r.raised=follow(r.raised,e?.kind==='shoulder'?target:0);
   if(key)sessions.set(key,{neutral:q.neutral,sides:q.shoulderReady,guard:q.guard,latched:r.latched,last:performance.now()})
 }
 function step(g,p,dt,v){
   const q=g.q;
   if((!g.direct&&!g.ensemble)||g.demo||q.signatureOnly)return;
   const r=q.response??=fresh(),sec=g.elapsed;r.time=sec;
   if((!g.practice||g.rehearsal)&&g.direct)motion(g,p,dt,r);
   g.water.vocal=g.audioAvailable?r:null;
   if(!g.audioAvailable){
     r.level=r.body=r.accent=r.held=r.peak=r.drive=0;r.off=.4;r.beats.length=0;
     r.recent.length=0;r.since=0;r.heard=false;r.lastBeat=-10;return
   }
   // Meter values already have noise gating. Keep a quick attack and an
   // audible release. Beat edges must come from the signal, never a timer.
   const raw=smooth(.047,.205,v)*(.12+.88*v**.83);
   const previous=r.level;
   r.level+=(raw-r.level)*(1-exp(-dt/(raw>r.level?.024:.084)));
   r.body+=(r.level-r.body)*(1-exp(-dt/.235));
   r.held=v>.115?r.held+dt:0;
   r.peak=max(raw,r.peak*exp(-dt/.34));
   if(r.held>.047){
     r.heard=true;r.since=sec;
     const attack=r.level>previous+.022&&r.level>r.body+.095;
     if((r.off>.068||attack)&&sec-r.lastBeat>.17){
       r.lastBeat=sec;r.beats.push({at:sec,value:max(.30,raw)});
       if(r.beats.length>6)r.beats.shift()
     }
     r.off=0
   }else if(v<.092)r.off+=dt;
   r.accent=envelope(sec-r.lastBeat,.049,.081,.304)*r.peak;
   r.drive=clamp(r.level+.66*(r.level-r.body)+.23*r.accent);
   r.release-=dt;
   while(r.release<=0){
     r.recent.push(r.level);r.release+=.0333333;
     if(r.recent.length>84)r.recent.shift()
   }
 }
 // Both sides use the same signed response. A short inertial kick rides
 // the measured hold and drains promptly when the performer releases.
 function deflection(g,side){
   const r=g.q.response,e=r?.move;
   if(!e)return {lean:0,hop:0};
   const t=g.elapsed-e.at;
   if(e.kind==='tilt'){
     const flick=.31*e.power*envelope(t,.09,.115,.28);
     return {lean:clamp(.95*r.lean+flick),hop:0}
   }
   const near=e.dir===side;
   // A short, perceptible kick even for a soft lift. When the large
   // bubble is just about to touch the sleeve, keep that impulse for
   // the compression/release rather than losing it at contact.
   const u=near&&side===g.q.leadSide?t-(e.contactDelay||0):t;
   const spring=envelope(u-(near?0:.11),.112,.143,.40);
   return {lean:0,hop:near?clamp(.78*r.raised+(.43+.08*e.power)*spring):.075*e.power*envelope(t-.093,.092,.113,.275)}
 }
 function flight(g,p,b){
   const q=g.q,r=q.response;
   if(!r||g.ensemble||q.signatureOnly)return b;
   const air=g.elapsed-(q.landedSec??100),sec=g.elapsed;
   const now=r.move;
   const toGround=clamp((LAND_AT-g.clock)/.4);
   // Honor the sleeve collision. An early gesture only persists into the
   // rebound while still held, never as a second pre-scripted impulse.
   const before=g.clock<LAND_AT;
   const contact=before?toGround:smooth(.03,.23,air);
   const {hop,lean}=deflection(g,b.side);
   let lift=0,dx=0,squash=0;
   if(hop){
     const spring=hop*contact;
     lift+=spring*(before?88:121);
     dx+=-b.side*(before?9:19)*spring;
     squash+=spring*(.16*envelope(sec-now.at,.04,.065,.16)-.079)
   }
   if(lean){
     const e=contact*lean;
     // Leaning towards the pearl pulls it low; leaning away flicks it
     // over the temple. The other bubble takes the complementary arc.
     const same=b.side===now.dir;
     lift+=e*(same?(before?-46:-70):(before?63:103));
     dx+=now.dir*e*(same?20:43);
     squash+=.066*sin(clamp((sec-now.at)/.23)*PI)*e
   }
   const a=r.accent;
   const call=g.tier===3?envelope(air-1.13,.11,.17,.55):0;
   lift+=contact*(14*a+10*r.level+21*call);
   squash+=.037*a*contact;
   const y=clamp(b.y-lift,55+b.r,566-b.r);
   // Guard the face and keep the name readable in the 9:16 crop.
   const Y=(y-p.cy)/(p.ry+b.r*.73);
   const safe=(p.rx*.86+b.r)*sqrt(max(0,1-Y*Y));
   const x=p.cx+b.side*max(safe,b.side*(b.x+dx-p.cx));
   return {...b,x:clamp(x,VIEW.left+b.r+3,VIEW.right-b.r-3),y,squash:clamp(b.squash+squash,-.17,.24)}
 }
 // Render a bright but thin travelling response on a bubble's surface.
 // Every expanding highlight is phase-locked to a measured audio onset.
 function halo(c,b,g,light,small){
   const r=g.q.response;
   if(!r||!warmRoom||!iridescentGlass||typeof document==='undefined'||!c.drawImage||g.ensemble)return;
   const voice=r.level,sec=g.elapsed;
   const gain=small?1:.66;
   const wall=light?.[b.side===1?2:0]||0;
   const arr=r.beats;
   c.save();c.translate(b.x,b.y);c.globalAlpha*=gain*(b.a??1);
   const parent=c.globalAlpha;
   if(voice>.015){
     const color=small?'#8aeaff':'#ffcee6';
     const a=c.createRadialGradient(0,0,b.r*.67,0,0,b.r*1.97);
     a.addColorStop(0,color+'00');a.addColorStop(.23,color+'cf');a.addColorStop(1,color+'00');
     c.globalAlpha=parent*(.17+.59*voice);c.fillStyle=a;c.fillRect(-2*b.r,-2*b.r,4*b.r,4*b.r);
   }
   for(const beat of arr){
     const age=sec-beat.at-(small?0:.116);
     if(age<=0||age>.51)continue;
     const t=age/.51,peak=(.46+.54*beat.value)*envelope(t,0.12,.19,1);
     const radius=b.r*(1.04+.9*t*(small?1:.57));
     c.globalAlpha=parent*peak;
     const grad=c.createLinearGradient(-radius,0,radius,0);
     grad.addColorStop(0,wall>.42?'#458bc8':'#7fecff');grad.addColorStop(.44,'#fffbe9');
     grad.addColorStop(1,wall>.42?'#9265ac':'#ffc2ec');
     c.lineCap='round';c.lineWidth=(1.9-1.41*t);c.strokeStyle=grad;
     for(let j=0;j<3;j++){
       const start=([.33,2.38,3.5][j]+age*(2.35-.33*j)+.62*sin(beat.at*3.71))*b.side;
       const span=[1.51,.52,1.16][j]*(1-.56*t)*(.66+.35*beat.value);
       const rim=radius*(1+t*[.02,.14,-.09][j]);
       c.globalAlpha=parent*peak*(j===1?.43:.82);
       c.beginPath();c.arc(0,0,rim,start,start+span);c.stroke();
       reflection(c,rim*cos(start),rim*sin(start),.65,peak,4,0,wall)
     }
   }
   c.restore()
 }
 return {step,flight,halo,envelope,deflection}
})();
