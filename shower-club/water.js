// 9:16 crop of the 480 x 720 tracker space. X runs from 37.5 to 442.5.
const {sin,cos,min,max,abs,sqrt,exp,floor,PI}=Math;
const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
const mix=(a,b,w)=>a+(b-a)*w;
function smooth(a,b,x){const v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
function seeded(k){return ()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296}}
const preset={cx:240,cy:353,rx:100,ry:106,lx:106,ly:473,sx:398,sy:497,quality:1};
const VIEW={left:37.5,right:442.5,w:405,h:720};
const FLOW=.72;
// Silent demonstration of changing input level. Live mode takes the real
// microphone envelope instead; neither mode synthesizes or plays sound.
function demoLevel(t){
  const v=((t%8)+8)%8;
  const phrase=(start,rise,release,end)=>smooth(start,rise,v)*(1-smooth(release,end,v));
  return clamp(.8*phrase(.22,.68,.9,1.68)+.42*phrase(1.36,1.76,1.82,2.21)
    +.99*phrase(2.25,2.67,3.14,3.94)+.55*phrase(4.04,4.39,4.58,5.07)
    +.92*phrase(4.96,5.54,5.76,6.41)+.55*phrase(6.04,6.52,6.87,7.7))
}
function sampleView(){
  const z=1.155,tx=240*(1-z),ty=720*(1-z),p=preset;
  return {z,tx,ty,cx:p.cx*z+tx,cy:p.cy*z+ty,rx:p.rx*z,ry:p.ry*z,
      lx:p.lx*z+tx,ly:p.ly*z+ty,sx:p.sx*z+tx,sy:p.sy*z+ty,quality:1}
}
// Signed horizontal coordinate on the upper head. Only a live source has
// a measured crown. The studio still keeps its hand-fitted geometry.
function crownRadius(p,u){
  if(!p.crown)return p.ry;
  const i=clamp(8+u*10,0,16),left=min(15,floor(i));
  return p.ry*mix(p.crown[left],p.crown[left+1],i-left)
}
// On a bright wall the dark side of a drop is as important as the
// sunlit side. In shadow leave just a fine silver reflection. The
// gradient follows the measured light, never a fixed band of hue.
function localExposure(map,x,y){
  const u=clamp(x/15-.5,0,31),v=clamp(y/15-.5,0,47);
  const i=min(30,floor(u)),j=min(46,floor(v)),k=32*j+i;
  return mix(mix(map[k],map[k+1],u-i),mix(map[k+32],map[k+33],u-i),v-j)
}
function waterInk(c,p){
  const fusion=typeof iridescentGlass!=='undefined'&&iridescentGlass&&warmRoom;
  if(!fusion&&!p.light)return null;
  const [left,top,right]=p.light||[0,0,0];
  const light=max(left,top,right);
  // A dark room needs only the room's white pin lights. Skip both
  // gradients and the refraction pass when there is no wall glare.
  if(light<=.02)return fusion?{shine:'#fff',light:0,fusion,
    at:(x,y)=>p.exposure&&Number.isFinite(y)?localExposure(p.exposure,x,y):0}:null;
  const ramp=()=>c.createLinearGradient(p.cx-p.rx*1.2,0,p.cx+p.rx*1.2,0);
  const shade=ramp(),shine=ramp();
  function brightness(u){
    const side=mix(left,right,smooth(.28,.72,u));
    const center=sin(PI*u);
    return max(top*mix(.63,1,center),side*(1-.65*center))
  }
  for(const u of [0,.18,.36,.5,.64,.82,1]){
    const wall=brightness(u);
    // The only tint in the sheet is a cool refraction at grazing angles.
    const edge=u<.25||u>.85?'36,111,149':u<.55?'71,97,157':'108,91,147';
    shade.addColorStop(u,'rgba('+edge+','+(.94*wall)+')');
    shine.addColorStop(u,'rgba(249,253,255,'+(1-.51*wall)+')')
  }
  return {shade,shine,light,fusion,
    at:(x,y)=>p.exposure&&Number.isFinite(y)?localExposure(p.exposure,x,y):
      brightness(clamp(.5+(x-p.cx)/(2.4*p.rx)))}
}
function strokeWater(c,ink,spray=false){
  if(!ink){c.stroke();return}
  const w=c.lineWidth;
  if(ink.light>.02){
    c.lineWidth=w+(spray?.43:.63)*ink.light;c.strokeStyle=ink.shade;c.stroke()
  }
  c.lineWidth=w;c.strokeStyle=spray?'rgba(250,254,255,.86)':ink.shine;c.stroke()
}
// The wide, soft reflection lives only at the moving focal points.
// A pin of white is still perceptible on a white wall thanks to the
// much softer refracted patch beside it.
function rippleLight(c,ink,x,y,r,power,warm){
  if(r<.2||power<.02)return;
  c.save();c.globalAlpha*=power;
  const wall=ink.at(x,y);
  if(wall>.02)lightPool(c,x+.23*r,y+.36*r,r*3.35,warm?'#aa99cf':'#6fa5ce',.37*wall,.82);
  lightPool(c,x,y,r*3.2,warm?'#ffe2cc':'#b2f1ff',.52-.24*wall,.87);
  lightPool(c,x,y,r*1.1,'#ffffff',.82);
  c.strokeStyle=warm?'#b6a4ca':'#9fd9e9';c.lineWidth=.64;
  c.beginPath();c.arc(x,y,.67*r,-.24,PI*.89);c.stroke();
  c.fillStyle='#fff';
  c.beginPath();c.arc(x-.16*r,y-.20*r,.36*r,0,2*PI);c.fill();
  if(power>.66){
    c.globalAlpha*=smooth(.66,.98,power);
    lightPool(c,x,y,4.6*r,'#fffdfa',.92,.064);
    inkStar(c,x,y,r*2.33,.04)
  }
  c.restore()
}
// The two shoulders have independent endpoints. Coordinates on the surface
// stay local as the singer moves. Only free spray is in image coordinates.
class Side{
  constructor(p,s){
    this.s=s;this.p=p;
    const k=this.k=clamp(p.rx/100,.50,1.65);
    const shoulderX=s<0?p.lx:p.sx, shoulderY=s<0?p.ly:p.sy;
    const end=this.end=max(p.rx*.94+14*k,(shoulderX-p.cx)*s);
    const start=this.start=min(p.rx*.82,end-21*k);
    this.span=end-start;
    this.drop=clamp((end-start)*.44,12*k,36*k);
    this.base=max(p.cy+p.ry*.43,shoulderY-this.drop);
    this.round=clamp((this.span/k-50)/23);
    this.hairY=this.base+3*k;
    this.endY=this.base+this.drop;
  }
  // Sample the crown and the temples. t=0 is the parting, t=pi/2 the ear.
  arc(t,h=0){
    const p=this.p;
    const x=sin(t),y=cos(t);
    return {x:p.cx+this.s*x*(p.rx+h),y:p.cy-y*(crownRadius(p,this.s*x)+h)}
  }
  hair(y){
    const v=clamp((y-this.p.cy)/max(1,this.hairY-this.p.cy));
    return this.p.rx+this.k*(2.4*sin(PI*v)-3.8*v)
  }
  edge(u){
    return this.base+this.drop*mix(u*.30+u*u*.43+u**5*.27,u*.80+u*u*.11+u**5*.09,this.round)
  }
  slope(u){
    return this.drop/this.span*mix(.3+.86*u+1.35*u**4,.80+.22*u+.45*u**4,this.round)
  }
  at(u,h=0){
    const x=this.start+u*this.span;
    return {x:this.p.cx+this.s*x, y:this.edge(u)-h}
  }
}
// Keep the actual water positions at release. Store normalized coordinates
// so the suspended curtain still follows a performer moving in the frame.
function holdDrops(list,p,lean){
  const sheet=[],loose=[];
  for(const b of list){
    if(b.y<0||b.y>min(p.cy+p.ry+86,510)||b.x<36||b.x>444)continue;
    const s=b.x<p.cx?-1:1, key=(b.n*31+b.j*67)%109;
    const d={s,xx:(b.x-p.cx)/p.rx,yy:(b.y-p.cy)/p.ry,seed:b.seed,
      a:b.angle,r:b.r,key,mode:b.mode};
    if(!b.mode)sheet.push(d);
    else if(b.mode!==5||b.seconds<b.life*.72)loose.push(d);
  }
  // Prefer contour and shoulder drops when many have pooled in one spot.
  loose.sort((a,b)=>a.key-b.key);
  loose.length=min(loose.length,lean?78:124);
  return {sheet,loose}
}

// Rising air turns the bigger rebounding drops into little outline bubbles.
// Their origin stays on the shoulder curve, even when a shoulder is raised.
function showerNotes(c,p,foam,reply,voice,labels){
  if(!reply?.caught||reply.sent||!reply.air)return;
  const base=c.globalAlpha,power=clamp(voice),k=clamp(p.rx/100,.7,1.24);
  const count=airy?3:reply.combo>=3?8:5,amp=smooth(.04,.43,reply.air);
  const time=reply.air;
  c.save();
  for(const side of [-1,1]){
    const rail=new Side(p,side);
    for(let j=0;j<count;j++){
      const start=time-(j+(side>0?.39:0))*.132;
      if(start<=0)continue;
      const f=(start/1.13)%1,t=1-(1-f)**1.55;
      const pt=rail.at(.37+.39*(.5+.5*sin(j*2.38+side)));
      const x=pt.x+side*k*(t*(12+6*cos(j*6))+(2.8+power*4)*sin(f*PI*2+j));
      const y=pt.y-k*(t*(57+36*sin(j*7)**2+14*power)+4+power*4*sin(j+time*6));
      const r=k*(1.5+(1+4.8*sin(2.6*j)**2)*smooth(0,.38,f))*(.8+.28*power);
      if(x-r<42||x+r>438||abs(x-p.cx)<p.rx+r+5||labels.some(a=>Math.hypot(a.x-x,a.y-y)<a.r+r+6))continue;
      c.globalAlpha=base*amp*sin(f*PI)**.6*(.63+.31*power);
      if(airy){c.save();c.translate(x,y);membrane(c,r,foam.t);c.restore()}else{c.lineWidth=1.14*k;c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke()}
      if(j===2&&typeof inkStar==='function')inkStar(c,x-side*(r+1),y-r,4.8*sin(f*PI)**2,.21)
    }
  }
  c.restore()
}

class DotShower{
  constructor(){this.reset()}
  reset(){
    this.r=seeded(64047);this.particles=[];this.flight=null;this.pressure=0;this.surge=0;this.row=0;this.clock=0;
    this.lastX=null;this.next=0;this.lastPose=null;this.pending=0;
    this.bins=[new Uint16Array(34),new Uint16Array(34)];
    this.strokes=Array.from({length:8},()=>[]);
    this.glints=[];
    this.contacts=new Uint16Array(4);
    this.total=0;this.foam=new Bubbles()
  }
  emit(p,k){
    const rand=this.r,n=this.row++,w=(2.11+.055*sin(n*1.13)+.025*cos(n*1.8))*p.rx,spacing=w/33;
    // Adjacent nozzles share small timing offsets. Local arcs keep the
    // motion organized while the leading edge varies from row to row.
    const rowRand=seeded(0x14c895f+Math.imul(n+5,0x45d9f3b));
    const slope=.044*sin(n*.95+.9)-.013;
    const x0=p.cx-w*.5-2*k+sin(n*.73)*3.4*k;
    const wave=n*.78+.45*sin(n*1.34)+.58*(rowRand()-.5);
    const drift=sin(n*.87)*1.4*k;
    const knots=Array.from({length:10},()=>rowRand()*2-1);
    let emitted=0;
    for(let j=0;j<34;j++){
      if(this.lean&&(j+n)%3===1)continue;
      emitted++;
      const u=j/33,idx=(j+.4)/4.3,a=floor(idx);
      const local=mix(knots[a],knots[a+1],smooth(0,1,idx-a));
      const ripple=sin(u*PI*2.57+wave)*4.15+sin(j*.71-wave)*1.3
        +sin(j*.39+n*.42)*1.36+3.1*local;
      const x=x0+spacing*(j+(rand()-.5)*.166+.124*sin(j*.67+n*.88));
      const y=-31+(u-.5)*w*slope+k*(ripple+3.7*(rand()-.5));
      const radius=(.51+.94*rand()**1.25)*(rand()<.08?.69:1);
      const vx=drift+k*((rand()-.5)*2.5+(u-.5)*3.4+.9*sin(j*.61+wave));
      const vy=(157+rand()*5+4.1*local)*clamp(k,.85,1.12);
      this.particles.push({x,y,vx,vy,r:radius,age:0,mode:0,seed:rand(),n,j,angle:0});
    }
    this.total+=emitted
  }
  strike(b,side,t){
    const r=this.r, k=side.k;
    b.side=side.s;b.t=t;b.seconds=0;
    b.hitAngle=b.angle;
    b.kick=(1.3+(b.seed**3)*7.5)*k;
    if(t<1.11&&r()<(t<.51?.68:.23)){
      // A few beads settle at the top for a moment, actually riding the head.
      b.mode=1;b.rest=.19+r()**1.5*.89;b.h=(.4+r()**1.5*5.9)*k;
      b.wiggle=r()*2-1;b.speed=r()*.12;return
    }
    this.ride(b,side)
  }
  ride(b,side){
    const r=this.r,k=side.k;
    b.mode=2;
    b.seconds=0;
    b.speed=(61+r()*147+sin(b.t)*60)*k;
    b.phase=r()*.36;
    b.bounce=(2.2+r()**1.8*11)*k;
    b.drift=(.28+r()*2.8)*k;
    b.detach=.86+r()*.71;b.startH=b.h||0;
    b.airTime=.16+r()*.22;
    b.spread=r();
  }
  free(b,rail){
    const r=this.r,k=rail.k;
    b.mode=3;b.seconds=0;
    b.vx=b.speed*cos(b.t)*.39+(r()-.54)*84*k;
    b.vx=clamp(b.vx,-37*k,99*k)*rail.s;
    b.vy=b.speed*sin(b.t)*.81;
    b.fric=.84+r()*.6
  }
  // Rebound relative to the moving shoulder before resting or sliding away.
  rebound(b,side,u){
    const r=this.r,k=side.k;
    b.side=side.s;b.mode=6;b.seconds=0;
    b.startU=clamp(u,0,1);b.hitAngle=b.angle;
    const pop=r();
    // Normal approach speed includes the shoulder moving into the water.
    // Upward motion gives a livelier return; grazing impacts just skim.
    const slope=side.slope(b.startU);
    const impact=clamp((b.vy-side.s*slope*b.vx+this.foam.up[+(side.s>0)]*k)/
        (365*k*sqrt(1+slope*slope)),.48,1.48);
    b.apex=(2.7+(13.5+11*this.pressure)*pop**1.8*impact**1.5)*k;
    b.flight=2*sqrt(2*b.apex/(665*k));
    const out=(r()<.17?-1:1)*(8+43*r())*k;
    b.du=clamp(out*b.flight/side.span,-b.startU*.72,1.075-b.startU);
    b.turn=(.36+r()*.52)*(r()<.8?1:-1);
    b.landing=clamp(.8*b.r+.18,.55,1.37);
  }
  deposit(b,side,u){
    const r=this.r,k=side.k;
    const bin=this.bins[+(side.s>0)];
    // Diffuse arrivals over the shoulder, biasing toward nearby shallow spots.
    let dest=0,cost=Infinity;
    const c=clamp(u,0,.998)*34;
    for(let m=max(0,floor(c)-6);m<=min(33,floor(c)+7);m++){
      const score=bin[m]*.92+abs(m-c)*.43+max(0,m-24)*.32+r()*.65;
      if(score<cost){dest=m;cost=score}
    }
    const d=(dest+.5)/34;
    const hill=(x,w)=>exp(-((d-x)**2)/(w*w));
    const cap=side.s<0 ? Math.round(.10+2.32*hill(.30,.15)+1.7*hill(.62,.105)+1.05*hill(.86,.064))
                       : Math.round(.04+1.85*hill(.22,.14)+1.3*hill(.55,.10)+.95*hill(.79,.075));
    if(u>1||bin[dest]>=cap||r()<.32){
      b.mode=5;b.seconds=0;
      b.vx=side.s*(42+74*r())*k;b.vy=-(16+42*r())*k;
      b.life=b.seed<.45?.081+r()*.055:.13+r()*.27;return
    }
    b.mode=4;b.seconds=0;b.side=side.s;b.bin=dest;
    b.u=(dest+.05+.9*r())/34;
    b.delay=.13+r()*.34;
    b.lift=(bin[dest]+.45)*1.56+r()*.66;
    b.h=b.lift*k;
    b.shake=(r()-.5)*.35;
    bin[dest]++
  }
  fall(b,s){
    this.bins[+(b.side>0)][b.bin]--;
    // A released bead first rolls under gravity. Its normalized coordinate
    // remains on the sleeve even if the performer moves during the slide.
    b.mode=7;b.seconds=0;
    b.speed=(27+35*b.seed)*s.k
  }
  advance(dt,p,on){
    const sides=[new Side(p,-1),new Side(p,1)],k=sides[0].k;

    if(on)while(this.next<=this.clock+1e-6){
      this.emit(p,k);this.next+=.112+.014*this.r()+.006*sin(this.row*1.35)
    }
    if(!on)this.next=this.clock;
    const shift=this.lastX===null?0:p.cx-this.lastX;
    this.lastX=p.cx;
    const terminal=196*clamp(k,.85,1.12),relax=1-exp(-dt*1.64);
    let write=0;
    for(const b of this.particles){
      b.age+=dt;b.seconds=(b.seconds||0)+dt;
      const index=b.mode===0?+(b.x>p.cx):+(b.side>0),side=sides[index];
      if(b.mode===0){
        b.angle=(b.seed-.5)*.041+b.vx/max(1,b.vy);
        b.vy+=(terminal-b.vy)*relax;
        b.y+=b.vy*dt;b.x+=b.vx*dt+shift*.71;
        const u=abs(b.x-p.cx)/p.rx;
        if(u<=1&&b.y>=p.cy-(crownRadius(p,side.s*u)+.2)*sqrt(max(0,1-u*u))-(.61+1.24*b.r)*k){
          const theta=Math.asin(u);
          if(b.y>p.cy){b.t=PI/2;b.speed=b.vy;b.side=side.s;this.free(b,side)}
          else this.strike(b,side,theta);
        }else if(b.y>=p.cy&&u>1){
          b.t=PI/2;b.side=side.s;b.speed=b.vy;this.free(b,side)
        }
      }
      if(b.mode===1){
        b.t+=dt*b.speed;
        const v=clamp(b.seconds/.155);
        const q=side.arc(b.t,b.h+.45*sin(b.seconds*10+b.seed*6)*k+4*b.kick*v*(1-v));
        b.angle=side.s*(.92-b.t+(b.seed-.5)*1.35)*smooth(0,.15,b.seconds);
        b.x=q.x;b.y=q.y;
        if(b.seconds>b.rest)this.ride(b,side)
      }
      if(b.mode===2){
        b.speed+=dt*k*(90+247*sin(b.t));
        b.t=min(PI/2,b.t+dt*b.speed/max(1,(p.rx+crownRadius(p,side.s*sin(b.t)))/2));
        const h=mix(b.startH,b.drift+b.bounce*abs(sin((b.seconds/b.airTime+b.phase)*PI))*exp(-.65*b.seconds),smooth(0,.074,b.seconds));
        const q=side.arc(b.t,h);
        const theta=side.s*(PI/2-b.t+.48*cos((b.seconds/b.airTime+b.phase)*PI));
        b.angle=mix(b.angle,theta,dt*28);
        b.x=q.x;b.y=q.y;
        if(b.t>b.detach||b.t>=1.57)this.free(b,side)
      }else if(b.mode===3){
        b.angle=mix(b.angle,Math.atan2(b.vx,b.vy),dt*25);
        b.vy+=412*k*dt;b.vx*=exp(-dt*b.fric);b.x+=b.vx*dt;b.y+=b.vy*dt;
        const dx=(b.x-p.cx)*side.s;
        const ry=crownRadius(p,side.s*dx/p.rx);
        const edge=b.y>=p.cy?side.hair(b.y):p.rx*sqrt(max(0,1-((p.cy-b.y)/ry)**2));
        if(dx<edge&&b.y<side.hairY){b.x=p.cx+side.s*(edge+b.r*k);b.vx=side.s*(4+this.r()*35)*k}
        const u=((b.x-p.cx)*side.s-side.start)/side.span;
        if(u>=-.12&&u<1.035&&b.y>=side.edge(clamp(u))-k*(.6+1.26*b.r)){
          b.y=side.edge(clamp(u))-(.6+1.26*b.r)*k;
          this.rebound(b,side,u)
        }
      }else if(b.mode===6){
        const v=clamp(b.seconds/b.flight),u=b.startU+b.du*v;
        const lift=(b.landing+.74*(1-v))*k+4*b.apex*v*(1-v);
        const q=side.at(u,lift);
        b.x=q.x;b.y=q.y;
        b.angle=mix(b.hitAngle,side.s*(.6+b.turn*sin(v*PI)+.22*v),smooth(0,.35,v));
        if(v>=1)this.deposit(b,side,u)
      }else if(b.mode===4){
        const pile=this.bins[index][b.bin];
        const target=min(b.lift,pile*1.58+.45);
        b.h=mix(b.h,k*target,dt*9);
        const q=side.at(b.u,b.h);
        b.angle=mix(b.angle,side.s*(.86+(b.seed-.5)*1.32),dt*20);
        b.x=q.x+b.shake*k;b.y=q.y;
        if(b.seconds>b.delay||side.slope(b.u)>1.15&&b.seconds>.19)this.fall(b,side)
      }else if(b.mode===7){
        const slope=side.slope(b.u),cosine=1/sqrt(1+slope*slope);
        b.speed+=dt*(445*k*slope*cosine-1.19*b.speed);
        const across=b.speed*cosine;
        b.u=min(1,b.u+dt*across/side.span);
        b.h+=(k*(.68+.48*b.r)-b.h)*min(1,dt*23);
        b.x=p.cx+side.s*(side.start+b.u*side.span);
        b.y=side.edge(b.u)-b.h;
        b.angle=mix(b.angle,side.s*(PI/2-Math.atan(slope)),dt*21);
        if(b.u>=1){
          // Inherit the final tangent, then fall freely off the outer edge.
          b.mode=5;b.seconds=0;b.life=.17+.20*b.seed;
          b.vx=side.s*across;b.vy=across*slope
        }
      }else if(b.mode===5){
        b.angle=mix(b.angle,Math.atan2(b.vx,b.vy),dt*23);
        b.vy+=366*k*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
        const u=((b.x-p.cx)*side.s-side.start)/side.span;
        if(u<=1&&u>0&&b.y>side.edge(u)-(.4+b.seed*2)*k){
          b.y=side.edge(u)-(.4+b.seed*2)*k;
          b.life=min(b.life,b.seconds+.063)
        }
        if(b.seconds>b.life)continue
      }
      if(b.mode!==4&&(b.age>8.9||b.x< -12||b.x>492||b.y>724))continue;
      // Keep a short, sparse history of the actual liquid path. Store
      // head-relative positions so a pan doesn't pull trails across a face.
      if((b.mode===2||b.mode===3||b.mode===7)&&(b.seed*193.19)%1>.885){
        // A fraction of the water stays on the outer locks as a thin
        // film. Let the film meet its parent drop again before impact.
        // Keep the collision path intact and never slide over the brow.
        const u=abs(b.x-p.cx)/p.rx;
        const edge=side.hairY;
        const wet=smooth(.56,.93,u)*(1-smooth(min(p.cy+.23*p.ry,edge-38*k),edge-7*k,b.y));
        const inset=min(max(0,u-.91)*p.rx,k*(6+10*((b.seed*17.43)%1)));
        const slip=b.mode===7?0:wet*inset;
        b.film=b.mode===7?0:mix(b.film||0,slip,1-exp(-dt*27));
        b.fx=b.x-side.s*min(b.film,max(0,u-.91)*p.rx);
        const track=b.track??=new Float32Array(18);
        if((b.steps=(b.steps||0)+1)%2===1){
          track.copyWithin(2,0,16);
          track[0]=(b.fx-p.cx)/p.rx;track[1]=(b.y-p.cy)/p.ry;
          b.npts=min(9,(b.npts||0)+1)
        }
      }else if(b.track)b.npts=0;
      this.particles[write++]=b
    }
    this.particles.length=write;this.clock+=dt
  }
  step(delta,pose,on=true,rate=FLOW){
    this.foam.update(clamp(delta,0,.15),pose,on);
    const prev=this.lastPose||pose;
    // Pressure builds only after the gift. Launch the first sheet briskly,
    // easing back to the chosen flow rate when the water reaches the hair.
    const q=this.foam.reply,dt=clamp(delta,0,.15);
    const level=q?.caught&&!q.sent?clamp(q.trace?.at(-1)||0):0;
    this.pressure=mix(this.pressure,level,1-exp(-dt*12));
    const tier=q?.combo>=5?5:q?.combo>=3||q?.people?.length>=3?3:1;
    const lift=q?.combo>=10&&q?.sent&&q.kind!=='timeout'&&q.kind!=='silent'&&on;
    if(lift&&!this.flight){
      this.flight=holdDrops(this.particles,pose,this.lean);
    }else if(!lift)this.flight=null;
    this.surge=lift?1:0;
    // The mirror uses the captured water snapshot. Advancing an invisible
    // second simulation during that transition was the heaviest dead work.
    if(lift)return;
    const ramp=x=>{const u=clamp(x/1.15);return 1.15*(u-u*u*u+.5*u**4)};
    const a=q?this.foam.t:0;
    const jet=q?clamp((pose.cy-crownRadius(pose,0)+25)/202,.88,1.75)*1.61*(ramp(a)-ramp(a-dt)):0;
    this.pending+=(dt+jet)*clamp(rate,.45,1.15);
    const tick=1/120;
    const count=floor((this.pending+1e-7)/tick);
    if(!count)return;
    for(let n=1;n<=count;n++){
      const p={};
      for(const key of ['cx','cy','rx','ry','lx','ly','sx','sy'])p[key]=mix(prev[key],pose[key],n/count);
      if(pose.crown)p.crown=prev.crown&&prev.crown!==pose.crown?
        pose.crown.map((r,i)=>mix(prev.crown[i],r,n/count)):pose.crown;
      this.advance(tick,p,on);this.pending-=tick
    }
    this.lastPose={...pose}
  }
  paint(c,p,nickname='Luna',voice=0,linesOnly=false,slots=[]){
    const k=clamp(p.rx/100,.66,1.34);
    c.save();c.strokeStyle=c.fillStyle='#fff';c.lineCap='round';
    // The same small line segment stays visible through every contact state.
    const shapes=linesOnly?[]:this.foam.layout(p,voice);
    const nameRing=shapes.find(q=>q.label);
    const opacity=c.globalAlpha??1, reply=this.foam.reply;
    const otherNames=reply?.people?.length>1?guestBubbles(p,shapes,reply):[];
    if(otherNames.length)for(let i=shapes.length-1;i>=0;i--){
      const q=shapes[i];if(q.label)continue;
      for(const a of otherNames)q.r*=smooth(1,9,Math.hypot(a.x-q.x,a.y-q.y)-a.r-q.r);
      if(q.r<.8)shapes.splice(i,1)
    }
    const labels=linesOnly?slots:[nameRing,...otherNames].filter(Boolean);
    if(!linesOnly&&typeof reserveSurprise==='function')reserveSurprise(p,shapes,reply,labels);
    const gain=reply?.sent?smooth(.045,.67,reply.age):0;
    const arrival=reply?.elapsed>=0?.10+.90*smooth(.49,.84,reply.elapsed):1;
    const missing=p.sampleId!=null&&p.quality<.22;
    const wet=missing?0:linesOnly?opacity:opacity*arrival*(1-this.surge)*(1-.62*gain)*(reply?.sent?1-smooth(1.55,2.29,reply.age):1);
    const sizes=this.strokes,glints=this.glints;
    for(const g of sizes)g.length=0;
    glints.length=0;this.contacts.fill(0);
    if(wet>.002)for(const b of this.particles){
      if(b.y< -5||b.y>724||b.x<33||b.x>447)continue;
      if(b.mode===1)this.contacts[+(b.side>0)]++;
      else if(b.mode===6||b.mode===4||b.mode===7)this.contacts[2+(b.side>0)]++;
      const toss=b.mode===3||b.mode===6;
      const small=b.mode>0;
      const shape=clamp(floor((b.r-.36)*3.65),0,3);
      let tail=b.mode===5?1-smooth(.61,1,b.seconds/b.life):1;
      // Keep streamer's badge and title readable on 9:16 screens.
      if(b.y<69&&reply&&!this.print)tail*=max(smooth(46,69,b.y),smooth(0,19,min(b.x-160,299-b.x)));
      for(const a of labels){
        if(abs(b.x-a.x)<a.r+9&&abs(b.y-a.y)<a.r+9)
          tail*=smooth(1.8,7.5,Math.hypot(b.x-a.x,b.y-a.y)-a.r);
      }
      if(tail<.2)continue;
      // Long parallel dashes in the shower, much shorter in the little pools.
      const half=(small?(b.mode===4||b.mode===1?.80+1.05*b.r:toss?1.24+1.32*b.r:.88+b.r):
        (opal?flowHalf(b):1.08+2.27*b.r+.7*b.seed))*k*tail;
      const dx=sin(b.angle)*half,dy=cos(b.angle)*half;
      const bucket=sizes[shape+(small?4:0)];
      bucket.push(b.x-dx,b.y-dy,b.x+dx,b.y+dy);
      if(reply&&!this.lean&&b.seed>.944&&b.mode!==4&&b.y>74&&b.y<496&&tail>.96){
        const wave=cos(b.age*11.4+b.n*8+b.j*2.29);
        if(wave>.86)glints.push(b.x,b.y,(4.8+3*b.r)*k*smooth(.86,1,wave));
      }
    }
    if(opal)prismRain(c,p,this,reply,wet,labels);
    const tint=opal&&wet>.002?spectrum(c,p.cx-p.rx,0,p.cx+p.rx,0,true):null;
    const ink=waterInk(c,p);
    for(let i=0;i<8;i++){
      const group=sizes[i],j=i%4;
      if(!group.length)continue;
      c.globalAlpha=wet*(softLook?(i>=4?.77:.86):1)*(i>=4?.58+.118*j:.70+.10*j);
      c.lineWidth=(i>=4?1.0+j*.236:.89+j*.165)*k;
      if(opal){c.strokeStyle=i>=4?tint:"#fbfeff";c.lineWidth*=softLook?(i>=4?.84:.765):i>=4?.94:.91}
      c.beginPath();
      for(let a=0;a<group.length;a+=4){
        c.moveTo(group[a],group[a+1]);c.lineTo(group[a+2],group[a+3])
      }
      strokeWater(c,ink)
    }
    if(opal)c.strokeStyle="#fff";
    if(opal&&!this.lean)opalWaterTips(c,this.particles,wet,labels,reply,p);
    if(glints.length&&typeof inkStar==='function'){
      c.globalAlpha=wet;
      for(let j=0;j<glints.length;j+=3)inkStar(c,glints[j],glints[j+1],glints[j+2],.09)
    }
    c.globalAlpha=opacity;
    if(linesOnly){c.restore();return slots}
    if(this.flight&&reply?.sent&&reply.age<.396&&typeof riverUp==='function')riverUp(c,p,this.flight,reply,labels);
    showerNotes(c,p,this.foam,reply,voice,labels);
    this.foam.paint(c,p,nickname,voice,shapes);c.restore();return shapes
  }
}


// The name, its two trailing bubbles and the surrounding rings all move in
// portrait coordinates. Reaction time stays independent of the water speed.
class Bubbles{
  constructor(){
    this.rings=[
      [-1,.17,10.8,.24,11.67],[-1,.37,6.7,.58,14.18],
      [-1,.73,16.7,.35,13.12],[1,.098,11.2,.41,13.8],
      [1,.254,5.6,.70,11.96],[1,.49,19.6,.48,15.73],[1,.80,7.1,.32,10.71]
    ];
    this.resetClock(null)
  }
  resetClock(p){
    this.reply=null;this.t=0;this.level=1;this.anchor=p?{...p,roll:p.roll||0}:null;
    this.prev=this.anchor?{...this.anchor}:null;this.side=-1;this.lap=-1;
    this.flip=false;this.switchSize=1;this.trigger=[-20,-20];this.wakes=[];
    this.up=[0,0];this.energy=[0,0];this.velocity=0;this.sway=0;this.frameAge=0;
    if(p)this.update(0,p,true)
  }
  update(dt,p,on){
    if(!this.anchor){this.anchor={...p,roll:p.roll||0};this.prev={...this.anchor}}
    this.t+=dt;this.frameAge+=dt;this.level=clamp(this.level+dt*(on?2.8:-1.43));
    const a=this.anchor,d=this.prev,t=this.t;
    const fast=1-exp(-dt*12),kt=1-exp(-dt*7);
    for(const key of ['cx','cy','rx','ry','lx','ly','sx','sy'])a[key]=mix(a[key],p[key],kt);
    a.roll=mix(a.roll,p.roll||0,fast);
    this.velocity=mix(this.velocity,clamp((p.cx-d.cx)/max(.001,dt),-160,160),fast);
    this.sway=mix(this.sway,clamp((a.roll||0)*36+this.velocity*.115,-15,15),1-exp(-dt*5));
    // A late catch can leave the microphone listening past ten seconds.
    // Only the controller, not the ambient loop, may dismiss a live name.
    const l=a.cx-VIEW.left-a.rx,r=VIEW.right-a.cx-a.rx,lap=this.reply?0:floor((t+1e-6)/10);
    if(lap!==this.lap){
      this.lap=lap;
      this.side=l<68&&r>l?1:r<68&&l>r?-1:lap%2?1:-1;
      this.switchSize=1;this.flip=false;
    }
    const space=this.side<0?l:r,other=this.side<0?r:l;
    if(space<58&&other>space+25)this.flip=true;
    if(this.flip){
      this.switchSize=max(0,this.switchSize-dt*7.5);
      if(this.switchSize===0){this.side*=-1;this.flip=false}
    }else this.switchSize=min(1,this.switchSize+dt*4.8);
    for(let i=0;i<2;i++){
      const key=i?'sy':'ly',s=i?1:-1;
      const diff=(p.cy-p[key])/max(1,p.rx)-(d.cy-d[key])/max(1,d.rx);
      const speed=clamp(diff*100/max(.001,dt),-150,150);
      this.up[i]=mix(this.up[i],speed,fast);
      if(on&&this.frameAge>.14&&this.up[i]>30&&t-this.trigger[i]>1.22){
        this.trigger[i]=t;
        this.energy[i]=clamp(this.up[i]/66,.66,1.15);
        const spot=new Side(p,s).at(.61);
        this.wakes.push({s,t,x:spot.x,y:spot.y,power:this.energy[i]});
      }
    }
    this.wakes=this.wakes.filter(b=>t-b.t<1.85);
    this.prev={...p}
  }
  layout(p,voice=0){
    const a=this.anchor||p, points=[],t=this.t,k=clamp(p.rx/106,.76,1.13);
    const cue=this.reply;
    const v=cue&&!cue.caught?0:clamp(voice),u=clamp(t-max(0,this.lap)*10,0,cue?9:10);
    const s=this.side,idx=s===1?1:0;
    const age=t-this.trigger[idx];
    const space=(s<0?p.cx-VIEW.left:VIEW.right-p.cx)-p.rx;
    const shoulder=new Side(p,s),land=shoulder.at(.665);
    // Settle, compress and release. The name stays level as the shoulder
    // moves. The outline absorbs the motion and takes the voice amplitude.
    const jump=this.energy[idx]*smooth(0,.34,age)*(1-smooth(.38,1.75,age));
    const leave=smooth(.83,2.38,u),rest=1-leave;
    const active=smooth(.12,.46,u)*(1-smooth(9.35,9.8,u));
    const rise=clamp((u-1.13)/8.47);
    const ease=1-(1-rise)**1.32;
    const kick=sin(PI*clamp((u-.79)/1.53));
    const separate=sin(PI*clamp((u-.39)/.58));
    const phase=(this.lap===0?.88+.12*smooth(0,.47,u):smooth(0,.40,u))*this.switchSize*this.level;
    const out=1-smooth(9.44,9.87,u);
    const size=clamp((space-12)/2,21.5,30.3);
    const power=min(5.55,max(1.1,(space-7)/2-size))*v;
    // Grow into free space, then open the ring. Keep a legible text core
    // throughout the pop so the viewer never has to find the name again.
    const ageOfReply=cue?.sent?cue.age:-1;
    const qfill=cue?.progress||0;
    const wind=ageOfReply<0?smooth(0,1,qfill):1-smooth(.06,.45,ageOfReply);
    const opened=smooth(.035,.36,ageOfReply)*(1-smooth(1.13,1.91,ageOfReply));
    const heart=0;
    const after=smooth(.52,1.97,ageOfReply);
    const cap=max(0,(space+.08*p.rx-10)*.5);
    const expanded=max(min(size+power,cap),min(size+13,cap));
    const base=size+power*(1-.6*heart);
    const rad=mix(base,expanded,wind)*phase*out*(1-.084*after);
    const spotY=land.y-size*k*.84-5.7;
    const carried=cue?.caught?cue.air:0;
    const falling=cue?1-clamp(cue.elapsed/.78):0;
    const takeoff=smooth(0,.39,carried);
    const lift=takeoff*(1-smooth(.45,1.16,carried));
    const wait=cue?1-takeoff:0;
    const airRise=cue?1-(1-clamp(carried/8))**1.2:ease;
    const landPulse=cue?sin(PI*clamp((cue.elapsed-.74)/.35)):0;
    const toY=clamp(a.cy-a.ry-63,88,173);
    const damp=exp(-u*3.8);
    const touch=rest*(6.7*separate-11*damp);
    let y=mix(spotY,toY,ease)-16.5*k*kick-27*k*jump+touch-10*wind-18*opened-7*after
        +3.5*sin(t*1.88)*leave-1.42*v;
    if(cue){
      const contact=land.y-rad-3+landPulse*3.8;
      const fall=1-falling,gravity=fall*fall*(1.55-.55*fall);
      const drift=mix(contact,toY,airRise)-32*takeoff-21*lift-11*wind-16*opened-6*after
        +sin(2.2*t)*2.8-7*jump;
      y=mix(mix(77,contact,gravity),max(84,drift),takeoff)-62*smooth(0,1.05,cue.softAge||0)
    }
    const edgeSway=s*this.sway;
    const radiusFloor=min(max(0,space-rad-5),rad+9.6);
    const offset=p.rx+max(radiusFloor,min(space-rad-6,space*.52+5.8*sin(t*1.24)+edgeSway));
    const target=a.cx+s*offset+this.sway*.5;
    const x0=cue?mix(land.x,target,.29+.71*takeoff)+s*(5.6*lift+6.8*sin(falling*PI*2)):mix(land.x,target,.56+.44*leave)+s*4.5*kick;
    const x=clamp(s<0?min(x0,p.cx-.9*p.rx-rad):max(x0,p.cx+.9*p.rx+rad),VIEW.left+rad+4,VIEW.right-rad-4);
    const avoid=smooth(p.rx*.75,p.rx*.89,abs(x-p.cx)-rad);
    const r=rad*avoid;
    const squash=cue?.name?.length ? .152*landPulse-.073*lift-.042*wind : .051*separate-.043*kick-.043*jump-.06*wind;
    const main={x,y,r,full:size,label:true,glyphSize:min(r*1.04,(size+power*.31+3.3*wind+3.5*opened)*phase*out*avoid),
      opened,wind,heart,ageOfReply,qfill,landPulse,
      squash,voice:v,phase:t};
    driftMain(main,p,cue,s,land,this);
    if(main.r>1.3)points.push(main);
    // Leave the space beside the singer clear for the viewer's own bubble.
    if(cue?.shared?.length>3)return points;
    const ring=(x,y,rad,kind='empty')=>{
      if(rad<=.7)return;
      const room=smooth(.87*p.rx,1.06*p.rx,abs(x-p.cx)-rad);
      let radius=rad*room*this.level;
      for(const q of points){
        const gap=Math.hypot(q.x-x,q.y-y)-q.r;
        if(gap<rad+5)radius*=smooth(1.2,rad+5,gap)
      }
      radius=min(radius,x-VIEW.left-1.1,VIEW.right-x-1.1,y-30,541-y);
      if(radius>.95)points.push({x,y,r:radius,kind})
    };
    // A tiny pair of hollows lags behind like a floating voice message.
    const tail=active*smooth(.24,1.4,u)*out*this.switchSize*(cue?takeoff:1);
    const lean=clamp(-s*.34+.24*sin(1.55*t)-this.velocity*.005,-.9,.9);
    if(r>12){
      const trail=airy?0:2+min(5,max(0,(cue?.combo||1)-1));
      for(let i=0;i<trail;i++){
        const ang=lean+.12*sin(t*2.1-i*.9)+s*i*.16;
        const d=r+10.5+i*12.4+(5*jump+4*kick)*(i+.7);
        ring(main.x+d*sin(ang),main.y+d*cos(ang),(i<2?(i?2.8:5.4):3.4+.9*cos(i*2.2+t*3))*tail*(1+.09*v),'tail')
      }
    }
    for(let j=0;j<this.rings.length;j++){
      const [side,initial,r0,lane,life]=this.rings[j];
      const f=(initial+t/life)%1, width=(side<0?a.cx-VIEW.left:VIEW.right-a.cx);
      const rr=r0*k;
      const surf=smooth(0,.09,f)*(1-smooth(.91,1,f));
      const drift=7.2*sin(f*8.41+2.67*j)+3.8*sin(f*14.1-j*.61);
      const rx=clamp(mix(a.rx+rr+9,width-rr-6,lane)+drift+side*this.sway*.58,
                     a.rx+rr+6,width-rr-4);
      const px=a.cx+side*rx;
      const py=mix(491,55,f)+5*sin(7*f+.82*j)+clamp(a.cy-313,-62,87)*.16;
      const area=smooth(-9,18,width-a.rx-2*rr-9);
      const attract=cue&&side===s?wind*(airy?.115:.88):0;
      const ang=-1.52+1.3*(j%3)+.4*sin(t*2+j);
      const dx=s*(r+14+rr*.45)*cos(ang);
      const bx=clamp(x+dx,VIEW.left+rr*.58+4,VIEW.right-rr*.58-4);
      const by=y+(r+16+rr*.7)*sin(ang);
      const activeRing=softLook?adjustFilm(mix(px,bx,attract),mix(py,by,attract),rr,'cloud'+j):{x:mix(px,bx,attract),y:mix(py,by,attract)};
    const beforeCount=points.length;
    ring(activeRing.x,activeRing.y,rr*area*surf*(1-attract*.56));
    if(points.length>beforeCount)points[points.length-1].handle='cloud'+j;
    }
    if(!airy&&wind>.04&&r>9){
      for(let i=0;i<6;i++){
        const dir=i%2?-1:1;
        const a=t*.96+i*2.62;
        const d=r+9+8*(i%3)+(1-wind)*39;
        ring(x+sin(a)*22*(1.14-.5*wind),y+dir*d,(2.3+2.5*sin(i*2.5)**2)*wind,'drawn')
      }
    }
    for(const burst of this.wakes){
      for(let i=0;i<3;i++){
        const elapsed=t-burst.t-i*.101;
        const f=clamp(elapsed/(1.17+.18*i));
        if(!f||f===1)continue;
        const dx=burst.s*(i===0?14:i===1?-4:23);
        const dy=(105-20*i)*burst.power;
        const x=burst.x+dx*(1-(1-f)**2)+4.6*sin(4*f+i);
        const y=burst.y-dy*(1.36*f-.36*f*f);
        ring(x,y,[6.9,4.4,2.7][i]*smooth(0,.18,f)*(1-smooth(.57,1,f)),'lift')
      }
    }
    return points
  }
  paint(c,p,nickname,voice=0,shapes=this.layout(p,voice)){
    if(this.level<.01)return;
    c.lineCap='round';c.lineJoin='round';c.strokeStyle=c.fillStyle='#fff';
    for(const q of shapes){
      c.save();c.translate(q.x,q.y);
      const cue=this.reply;
      if(cue?.sent)c.globalAlpha*=1-smooth(q.label?.12:0,q.label?.42:.30,cue.age);
      else if(!q.label&&cue?.caught)c.globalAlpha*=1-(opal?.34:.67)*smooth(0,.82,cue.progress);
      c.lineWidth=q.label?1.64+.14*voice:clamp(.72+.021*q.r,.78,1.14);
      if(airy){
        const now=airClock;
        if(q.label&&now<1.44){c.restore();continue}
        if(q.label){
          shoulderRipple(c,q);
          c.scale(1+q.squash,1/(1+q.squash));
        }
        const label=(softLook?smooth(1.61,2.05,now):smooth(1.46,1.99,now))*(1-smooth(.008,.27,cue?.age??-1));
        if(!q.label)c.globalAlpha*=.88;
        if(q.label&&label>.001){
          c.save();c.globalAlpha*=label;
          const shade=c.createRadialGradient(0,0,.37*q.r,0,0,q.r);
          shade.addColorStop(0,clearLook?'#1c387476':softLook?'#1c3874a8':'#24396e78');shade.addColorStop(1,'#1b437400');
          c.fillStyle=shade;c.beginPath();c.arc(0,0,q.r,0,2*PI);c.fill();c.restore()
        }
        membrane(c,q.r,now,q.label?3:0,q.label?0:q.x*.075);if(softLook&&q.label){carriedWave(c,q.r,now,q);flick(c,"main",q.r)}if(softLook&&q.handle){noteFilm(q.handle,q.x,q.y,q.r);flick(c,q.handle,q.r)}
        c.restore();
        if(q.label&&label>.001&&nickname){c.save();c.globalAlpha*=label;lettering(c,q,nickname);c.restore()}
        continue
      }
      if(q.label)c.scale(1+q.squash,1-q.squash);
      if(opal){film(c,q.r,cue?.elapsed||0,q.label?2:0);c.lineWidth=q.label?1.05:.74;c.strokeStyle=q.label?"#fafcffbd":"#ffffff93"}else soapFilm(c,q,cue);
      if(q.label&&(q.opened>.001||q.qfill>.01)){
        const alpha=c.globalAlpha;
        if(q.opened>.001){
          // Break up from four quiet points and recede from the lettering.
          const reach=min(q.x-VIEW.left-2,VIEW.right-q.x-2,abs(q.x-p.cx)-.84*p.rx-2);
          const radius=min(q.r+q.opened*7,max(q.r,reach));
          const half=(1-q.opened)*PI/4;
          c.globalAlpha=alpha*(1-q.opened*.89);
          for(let i=0;i<4&&half>.003;i++){
            const a=PI*.24+i*PI*.5+q.opened*.22;
            c.beginPath();c.arc(0,0,radius,a-half,a+half);c.stroke()
          }
        }else{
          c.globalAlpha=alpha*(1-.53*smooth(0,.13,q.qfill));
          c.beginPath();c.arc(0,0,q.r,0,2*PI);c.stroke();
          c.globalAlpha=alpha;c.lineWidth=2.05;
          const rim=(end,weight)=>{
            c.beginPath();
            const n=max(2,Math.ceil(82*end));
            for(let j=0;j<=n;j++){
              const angle=2*PI*end*j/n-PI*.5;
              const wobble=sin(5*angle+q.phase*4)+.48*cos(9*angle-q.phase*7);
              const d=q.r+weight*wobble;
              if(j)c.lineTo(cos(angle)*d,sin(angle)*d);else c.moveTo(cos(angle)*d,sin(angle)*d)
            }
            c.stroke()
          };
          rim(q.qfill,(.7+1.3*voice)*q.wind)
        }
      }else{c.beginPath();c.arc(0,0,q.r,0,2*PI);c.stroke()}
      c.restore();
      if(q.label&&q.r>8&&nickname&&(!cue?.sent||cue.age<.42)){c.save();if(cue?.sent)c.globalAlpha*=1-smooth(.12,.42,cue.age);lettering(c,q,nickname);c.restore()}
    }
  }
}
// Measure the label only on a name or canvas change. The text stays
// upright, including on the frames where the film is most compressed.
const letteringCache=new WeakMap();
function measureLettering(c,text){
  const family='"Helvetica Neue","Arial","Apple Color Emoji","Segoe UI Emoji","PingFang SC","Hiragino Maru Gothic ProN","Hiragino Maru Gothic Pro","Hiragino Sans GB","PingFang SC","Microsoft YaHei",sans-serif';
  const parts=labelParts(text);
  const spacing=parts.length>3?.08:.28;
  const font=sz=>'500 '+sz+'px '+family;
  c.font=font(16);
  const widths=new Map(parts.map(ch=>[ch,c.measureText(ch).width]));
  const width=row=>row.reduce((a,b)=>a+widths.get(b),0)+spacing*(row.length-1);
  const split=width(parts)>68&&parts.length>4,half=split?balanceName(parts,width):0;
  const rows=split?[parts.slice(0,half),parts.slice(half)]:[parts];
  const size=min(split?12.8:16.1,16*(split?45:46)/max(1,...rows.map(width)));
  c.font=font(size);
  for(const ch of widths.keys())widths.set(ch,c.measureText(ch).width);
  const glyphs=[];
  rows.forEach((row,i)=>{
    const y=(i-(rows.length-1)/2)*size*1.22-(split?3.9:4.8);
    let x=-width(row)/2;
    for(const ch of row){
      const w=widths.get(ch);
      glyphs.push({ch,x:x+w/2,y});
      x+=w+spacing
    }
  });
  const label={text,glyphs,font:font(size),split,size};
  letteringCache.set(c,label);return label
}
function lettering(c,q,nickname){
  const text=nickname.trim();
  if(!text||q.glyphSize<.2)return;
  c.save();c.translate(q.x,q.y);
  const scale=q.glyphSize/30;c.scale(scale,scale);
  if(opal){c.shadowColor="#17205ecf";c.shadowBlur=2.6;c.shadowOffsetY=.42;c.lineCap="round"}
  const cached=letteringCache.get(c);
  const {glyphs,font,split,size}=cached?.text===text?cached:measureLettering(c,text);
  c.font=font;c.textAlign='center';c.textBaseline='middle';c.lineWidth=.019*size;
  for(const {ch,x,y} of glyphs){c.strokeText(ch,x,y);c.fillText(ch,x,y)}
  // The meter repeats the drawing language of the rain.
  const y=split?14.7:10.6;
  if(q.heart>.001){
    c.save();c.translate(0,y);const k=(split?.79:1)*(.83+.17*q.heart+.23*sin(PI*clamp((q.ageOfReply-.13)/.59)));
    c.scale(k,k);c.globalAlpha*=q.heart;
    c.lineWidth=1.48;c.beginPath();c.moveTo(0,5.55);
    c.bezierCurveTo(-12,-1.1,-5.7,-8.3,0,-3.25);
    c.bezierCurveTo(5.7,-8.3,12,-1.1,0,5.55);c.stroke();c.restore();
    if(q.heart>.999){c.restore();return}
    c.globalAlpha*=1-q.heart
  }
  if(warmRoom&&iridescentGlass){
    giftMeter(c,q,split?y:y+.75,split);c.restore();return
  }
  if(opal){
    if(prismCue)c.globalAlpha*=smooth(1.832,1.93,airClock);c.beginPath();c.lineWidth=split?2.04:2.53;
    for(let i=-2;i<=2;i++){
      const h=(1.93+(2-abs(i))*1.34+q.voice*(.72+1.05*cos(i*1.07+4*q.phase)**2))*(split?.76:1);
      c.moveTo(4.08*i,y-h);c.lineTo(4.08*i,y+h)
    }
    c.stroke();c.restore();return
  }
  c.beginPath();c.lineWidth=1.84;
  for(let i=-3;i<=3;i++){
    const lift=1.75+q.voice*(2.53+2.4*cos(i*1.21+4.18*q.phase)**2+1.5*cos(i*.82));
    const x=3.32*i,h=lift*(1-.10*abs(i))*.76;
    c.moveTo(x,y-h);c.lineTo(x,y+h)
  }
  c.stroke();c.restore()
}

// Preset motion only. The three scenarios use different amplitude contours.
function sceneLevel(t,mode='song'){
  if(mode==='move')return 0;
  const u=((t-3)%6.4+6.4)%6.4;
  const word=(a,b,z)=>z*smooth(a,a+.065,u)*(1-smooth(b-.09,b,u));
  if(u<1.56||u>3.16)return mode==='song'?demoLevel(t)*(.62+.34*sin(4*t)**2):.56*sin(10*t)**2;
  if(mode==='talk')return clamp(word(1.68,1.9,.80)+word(1.97,2.18,.73)+word(2.19,2.42,.90));
  // A swell, two accents, then a long response with three distinct attacks.
  const round=clamp(floor((t-3)/6.4),0,2),s=(u-1.6)/1.4;
  const energy=round===0?.654+.326*sin(PI*clamp(s))**1.65
   :round===1?.644+.32*sin(PI*2.04*s)**4
   :.638+.35*sin(3.13*PI*s)**4;
  return smooth(1.59,1.76,u)*(1-smooth(2.79,3.02,u))*clamp(energy+.012*sin(u*25))
}

// A clear membrane on the name and a small number of the larger circles.
// All other water and text stay white. No background image or blur per drop.
function soapFilm(c,q,cue){
  const r=q.r;
  if(r<9||!cue||cue.soft||q.opened>.03)return;
  const hero=!!q.label,grip=cue.landed&&!cue.caught,age=cue.elapsed||0;
  const pulse=hero&&grip?.5-.5*Math.cos(Math.max(0,age-.78)*5.2):0;
  const phase=.12*Math.sin(age*1.95+.038*q.x);
  c.save();c.rotate(phase);
  const g=c.createLinearGradient(-r*.82,-r*.78,r*.6,r*.96);
  g.addColorStop(0,'#b8fcff');g.addColorStop(.32,'#b4ceff');g.addColorStop(.62,'#bba5ff');g.addColorStop(.86,'#ffcbe7');g.addColorStop(1,'#fff3cd');
  c.beginPath();c.arc(0,0,r-.4,0,2*PI);
  if(hero){
    c.fillStyle='rgba(22,25,72,.30)';c.fill();
    const glaze=c.createRadialGradient(-.10*r,-.17*r,r*.06,0,0,r);
    glaze.addColorStop(0,'#625fbe08');glaze.addColorStop(.70,'#9479ff19');glaze.addColorStop(1,'#f7ceff62');
    c.fillStyle=glaze;c.fill();
  }
  c.strokeStyle=g;c.lineWidth=hero?3.25:1.85;
  c.globalAlpha*=hero?.83:.50;c.stroke();
  c.lineCap='round';c.strokeStyle='white';c.lineWidth=hero?1.85:1.3;
  c.beginPath();c.arc(0,0,.84*r,-2.76,-2.12);c.stroke();
  c.lineWidth=1;c.beginPath();c.arc(0,0,.89*r,.50,.98);c.stroke();
  if(hero&&grip){
    c.globalAlpha*=.25+.67*pulse;c.strokeStyle=g;c.lineWidth=1.45;
    c.beginPath();c.arc(0,0,r+2.1+2.8*pulse,0,2*PI);c.stroke()
  }
  c.restore()
}

