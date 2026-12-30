// A single, finite response to a sustained voice. Draw after DotShower.
// Coordinates and time units are the same as Bubbles: 405 by 720, seconds.
class Encore {
  constructor(){
    this.reset();
  }
  reset(){
    this.time=2.5;
    this.beads=[];
    this.origins=[];
    this.tag=null;
  }
  get active(){return this.time<2.5}
  fire(p,shapes=[]){
    if(!p||this.active)return false;
    this.time=0;
    this.beads=[];
    this.tag=shapes?.find(q=>q.label&&q.r>12)||null;
    const tag=this.tag;
    const lead=tag?(tag.x<p.cx?-1:1):(p.cx<240?1:-1);
    // Even if only one shoulder is visible the side with more space can lift.
    const lift=(s,u)=>{
      const b=new Side(p,s).at(u,3);
      return {s,x:b.x,y:b.y};
    };
    this.origins=[lift(-lead,.70),lift(lead,.72)];
    const k=clamp(p.rx/104,.78,1.12);
    const emit=(origin,delay,life,lane,r,rise,sweep,glint)=>{
      this.beads.push({origin,delay,life,lane,r:r*k,rise:rise*k,sweep:sweep*k,glint,
        x:0,y:0,size:0});
    };
    if(tag){
      this.origins.push({s:lead,x:tag.x,y:tag.y-tag.r-1});
      // The small group comes out of the upper curve of the name.
      emit(2,.19,1.82,.28,11.6,180, 8,.36);
      emit(2,.28,1.48,.90, 5.9,120, 4,0);
      emit(2,.43,1.54,.54, 3.4,101,-5,0);
      emit(2,.31,1.65,.07, 3.3,163,-4,0);
    }
    // Timed by hand. The two sides answer one another rather than mirroring.
    // source, offset, duration, lane, radius, ascent, outward drift, shimmer
    emit(0,.25,2.15,.39,22.6,252, 8,.38);
    emit(1,.32,2.09,.81,15.1,214, 5,.54);
    emit(0,.31,1.91,.94, 7.5,199,16,0);
    emit(1,.36,1.97,.10, 7.1,227,-4,0);
    emit(0,.36,1.87,.09, 4.3,176,-6,0);
    emit(1,.46,1.91,.58, 3.6,256, 8,0);
    emit(0,.49,1.49,.96, 3.4,143,10,0);
    emit(1,.56,1.88,.33,17.4,162,-9,.31);
    emit(0,.58,1.80,.28,10.3,143,-2,.46);
    emit(1,.71,1.76,.94, 5.0,139, 3,0);
    emit(0,.78,1.64,.76,13.3,114, 5,.39);
    emit(1,.83,1.52,.02, 4.2,113,-4,0);
    emit(1,.96,1.53,.59, 9.7, 94, 7,.60);
    emit(0,.99,1.44,.14, 4.2, 99, 8,0);
    emit(0,1.12,1.31,.64, 6.4, 77,-6,0);
    return true;
  }
  step(dt,p){
    if(!this.active||!Number.isFinite(dt)||dt<=0)return;
    this.time+=dt;
    if(this.time>=2.5-1e-7){this.reset();return}
    if(!p)return;
    // Track each shoulder separately with a small amount of fluid inertia.
    for(let i=0;i<2;i++){
      const o=this.origins[i];
      const goal=new Side(p,o.s).at(i ? .72 : .70,3);
      const follow=1-exp(-dt*9);
      o.x=mix(o.x,goal.x,follow);
      o.y=mix(o.y,goal.y,follow);
    }
  }
  paint(c,p,shapes=[]){
    if(!this.active||!p)return;
    const now=this.time;
    const tag=shapes?.find(q=>q.label);
    const opacity=c.globalAlpha??1;
    c.save();
    c.strokeStyle='#fff';c.lineCap='round';
    if(this.tag&&tag&&tag.r>10&&now<.68&&
      (tag.x-p.cx)*this.origins[2].s>0){
      // Two moving slivers follow the name. Keep the centre and the type clear.
      const amp=smooth(0,.16,now)*(1-smooth(.21,.68,now));
      const ripple=smooth(.13,.68,now);
      const d=tag.r*(1+abs(tag.squash||0))+3.6+15*ripple;
      c.globalAlpha=opacity*.94*amp;
      c.lineWidth=1.18-.6*ripple;
      c.beginPath();
      const reach=min(tag.x-VIEW.left-1,VIEW.right-tag.x-1,abs(tag.x-p.cx)-.83*p.rx-1);
      const angleLimit=Math.asin(clamp(reach/d));
      const span=min(.54+.17*amp-.29*ripple,.78*angleLimit);
      const turn=clamp(-.11+.32*ripple,span-angleLimit,angleLimit-span);
      for(let i=0;i<2;i++){
        const start=PI*(.5+i)+turn-span;
        c.moveTo(tag.x+d*cos(start),tag.y+d*sin(start));
        c.arc(tag.x,tag.y,d,start,start+2*span);
      }
      c.stroke();
    }

    // Released beads inherit the current position of the sender bubble.
    // Clamp each one to the open lane as the performer leans sideways.
    if(tag&&this.tag&&tag.ageOfReply>=0&&now<1.18){
      for(let j=0;j<10;j++){
        const f=clamp((now-.065-(j%3)*.033)/(j%2?.81:1.01));
        if(f<=0||f>=1)continue;
        const side=tag.x<p.cx?-1:1;
        const reach=side===1?VIEW.right-p.cx:p.cx-VIEW.left;
        const a=j*PI/5+.21+.27*f,fly=1-(1-f)**2;
        const r=(1.7+(j%4)*.88)*smooth(0,.18,f)*(1-smooth(.65,1,f));
        const span=tag.r+3+fly*(13+(j%3)*5);
        const dx=side*(tag.x-p.cx+span*cos(a));
        const x=p.cx+side*clamp(dx,.91*p.rx+r+2,reach-r-3);
        const y=tag.y+span*sin(a)-fly*(11+(j%2)*24);
        if(r<.68||y<34+r||y>540-r||abs(x-p.cx)<.91*p.rx+r+1||
           shapes.some(b=>Math.hypot(b.x-x,b.y-y)<(b.label?.68:1)*b.r+r+1))continue;
        c.globalAlpha=opacity*(1-smooth(.55,1,f));c.lineWidth=.94;
        c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke()
      }
    }
    for(let i=0;i<this.beads.length;i++){
      const b=this.beads[i],u=(now-b.delay)/b.life;
      b.size=0;
      if(u<=0||u>=1-1e-7)continue;
      const o=this.origins[b.origin],s=o.s;
      const release=1-(1-u)**3;
      const buoyancy=u*(1.51-.51*u);
      const settle=1-smooth(.69,1,u);
      const r=b.r*smooth(0,.19,u)*(.62+.38*settle);
      if(r<.65)continue;
      const margin=s<0?p.cx-VIEW.left:VIEW.right-p.cx;
      const lane=mix(p.rx+7+b.r,margin-b.r-6,b.lane);
      const orbit=sin(1.41*PI*u)*b.sweep;
      const target=lane+orbit+sin(u*PI*2.2+i)*2.4;
      const y=o.y-b.r*release-b.rise*buoyancy;
      const dx=mix((o.x-p.cx)*s,target,release);
      const x=p.cx+s*clamp(dx,p.rx*.91+r+2,margin-r-3);
      let clear=min(x-VIEW.left-1.2,VIEW.right-x-1.2,y-31,555-y,
        abs(x-p.cx)-.91*p.rx-1.5);
      // Leave breathing room around the name, and do not double any outlines.
      if(shapes)for(const q of shapes){
        const gap=q.label?1.07*q.r+4:q.r+1.5;
        if(abs(x-q.x)<r+gap&&abs(y-q.y)<r+gap)
          clear=min(clear,Math.hypot(x-q.x,y-q.y)-gap);
      }
      for(let j=0;j<i;j++){
        const a=this.beads[j];
        if(a.size>.65&&abs(x-a.x)<r+a.size+1.5&&abs(y-a.y)<r+a.size+1.5)
          clear=min(clear,Math.hypot(x-a.x,y-a.y)-a.size-1.5);
      }
      // Feather the transition as two bubbles approach tangency.
      const overlap=max(.25*r-abs(r-clear),0);
      const size=min(r,clear)-overlap*overlap/r;
      if(size<.7)continue;
      b.x=x;b.y=y;b.size=size;
      c.globalAlpha=opacity*settle*smooth(.6,2.6,size)*(.78+.22*min(1,size/12));
      c.lineWidth=.78+.34*min(1,size/14);
      c.beginPath();c.arc(x,y,size,0,PI*2);c.stroke();
      if(b.glint&&size>7){
        // A very short reflection sweeps the rim. No fill, light bloom or icons.
        const travel=(u-b.glint)/.28;
        if(travel<-.5||travel>.5)continue;
        const angle=-1.93+travel*1.45;
        const flash=cos(PI*travel)**2;
        const half=(1.8+1.5*flash)/size;
        c.lineWidth=1.1+.95*flash;
        c.globalAlpha*=flash;
        c.beginPath();c.arc(x,y,size-2.65,angle-half,angle+half);c.stroke();
      }
    }
    c.restore();
  }
}

// A passing front of white strokes. One turn contains four sweeps through
// the captured amplitude envelope so a legible part survives face occlusion.
const waveOrigins=new WeakMap();
const waveRays=Array.from({length:288},(_,i)=>{
  const a=i*PI/144-PI*.5;
  return {x:cos(a),y:sin(a),a,u:1-abs((i+13)%144/72-1),
    seed:(i*.61803398875+.27)%1};
});
function drawReplyWave(c,p,shapes,reply){
  if(!p||!reply?.sent||!Number.isFinite(reply.age)||reply.age<0||reply.age>=1.9)return;
  const t=reply.age,tag=shapes?.find(q=>q.label);
  let origin=waveOrigins.get(reply);
  if(!origin||origin.at!==reply.at||origin.start!==reply.start||t<origin.age){
    if(!tag||tag.r<9)return;
    // Once launched the wave is independent of the moving name. A lane
    // change cannot teleport the whole front to the other side of the face.
    origin={x:tag.x,y:tag.y,r:tag.r,at:reply.at,start:reply.start,age:t,
      side:tag.x<p.cx?1:-1};
    waveOrigins.set(reply,origin);
  }
  origin.age=t;
  // A sparse frame export can register the release position without drawing.
  if(!c||!t)return;
  const {x:sx,y:sy,side}=origin;
  const travel=1-(1-clamp(t/1.2))**2;
  // The short strokes begin at the bubble. Their centre then moves
  // behind the singer, opening one ellipse just outside her silhouette.
  const wide=reply.perimeter;
  const wrap=wide?smooth(.045,.66,t):0;
  const far=side>0?VIEW.right-sx:sx-VIEW.left;
  const end=wide?min(188,p.rx+71):min(320,far-18);
  const x0=mix(sx,p.cx,wrap);
  const r=mix(origin.r+4,end,travel);
  const cy=mix(sy,wide?p.cy-7:clamp(sy,280,303),wide?wrap:travel*.88);
  const aspect=wide?mix(1,(p.ry+67)/end,wrap):mix(1,.705,travel);
  const upper=wide&&p.crown?mix(1,(crownRadius(p,0)+67)/end,wrap):aspect;
  const rx=p.rx*1.06+4,ry=p.ry*1.11+6,minor=min(rx,ry);
  // Signed lower bound on room around each stroke's midpoint. Taper each
  // mark down to zero instead of clipping a hard mask across the forehead.
  function room(x,y){
    let space=min(x-VIEW.left-1.8,VIEW.right-x-1.8,y-66,513-y);
    if(space<.6)return 0;
    const ax=(x-p.cx)/rx;
    const ay=(y-p.cy)/(p.crown&&y<p.cy?crownRadius(p,ax)*1.11+6:ry);
    space=min(space,(sqrt(ax*ax+ay*ay)-1)*minor-1.5);
    if(space<.6)return 0;
    for(const q of shapes||[]){
      const gap=q.label?q.r*(1+abs(q.squash||0))+4:q.r+1.8;
      const dx=abs(x-q.x),dy=abs(y-q.y);
      if(dx<gap+16&&dy<gap+16)space=min(space,sqrt(dx*dx+dy*dy)-gap)
    }
    return max(0,space)
  }
  const input=reply.trace,n=input?.length||0;
  const peaks=reply.mode==='talk'?19:reply.mode==='move'?8:12;
  const inherited=c.globalAlpha??1;
  if(!inherited)return;
  c.save();c.strokeStyle='#fff';c.lineCap='round';
  const ink=waterInk(c,p);
  if(t<1.25){
    const reflections=[];
    const arrival=smooth(0,.13,t),exit=smooth(.92,1.25,t);
    const second=smooth(69,132,r),odd=wide?0:smooth(146,230,r);
    c.globalAlpha=inherited*arrival*(1-exit);
    c.lineWidth=wide?mix(1.58,1.28,travel):mix(1.83,1.46,travel);
    c.beginPath();
    for(let i=0;i<288;i++){
      const density=i%2?odd:i%4?second:1;
      if(!density)continue;
      const v=waveRays[i],dx=v.x*side,dy=v.y*(v.y<0?upper:aspect);
      const radius=r+2.2*sin(v.a*5-2*t)+1.3*cos(v.a*9+t);
      const x=x0+radius*dx,y=cy+radius*dy;
      const clear=room(x,y);
      if(clear<.66)continue;
      const position=(n-1)*v.u,j=floor(position);
      const amplitude=n?clamp(mix(input[j]||0,input[min(j+1,n-1)]||0,position-j)):.65;
      const glint=.22+.78*(.5+.5*cos(v.a*peaks-2.2*t+sin(7*v.a)));
      const amp=glint*(.79+.21*cos(43*v.a+4*t));
      const release=1-smooth(.86+.22*v.seed,1.22,t);
      const h=min(clear,(1.6+(2.4+(wide?11.8:15.3)*amplitude)*amp)*density*release*arrival);
      if(h<.58)continue;
      c.moveTo(x-dx*h,y-dy*h);c.lineTo(x+dx*h,y+dy*h);
      if(ink?.fusion&&i%2===0&&clear>h+4){
        const focus=(.5+.5*cos(5*v.a-4.7*t))**8*(.5+.5*cos(13*v.a+2.4*t))**2;
        const facet=arcFacets[i];
        const flash=sparkleEnabled&&naturalGleam?gleamPulse(t-facet.at,facet.up,facet.down):sparkleEnabled?min(1,focus*1.20+.32*(.5+.5*cos(9*v.a-4*t))**9):focus;
        if(flash>.08)reflections.push(x+dx*h,y+dy*h,flash*density,i)
      }
    }
    if(ink?.fusion)c.lineWidth*=.88;
    strokeWater(c,ink);
    for(let i=0;i<reflections.length;i+=4){
      const x=reflections[i],y=reflections[i+1],f=reflections[i+2];
      if(sparkleEnabled&&naturalGleam)waveGleam(c,x,y,reflections[i+3],f,room(x,y),ink.at(x));
      else if(sparkleEnabled)lightCluster(c,x,y,1.06,f,((reflections[i+3]+23)*.618034)%1,t,ink.at(x),min(48,room(x,y)*1.2));
      else rippleLight(c,ink,x,y,2.55,f,(i/4)%2)
    }
  }
  if(t>.83){
    // Sparse ticks open into hollow rings and leave the front at different
    // times. They decelerate outwards and continue to drift upwards.
    c.globalAlpha=inherited*(1-smooth(1.36,1.9,t));
    c.lineWidth=1.09;
    c.beginPath();
    for(let i=0;i<288;i+=6){
      const v=waveRays[i],fraction=clamp((t-.83-v.seed*.22)/.85);
      if(fraction<=0||fraction>=1)continue;
      const spread=1-(1-fraction)**2;
      const radius=r+spread*(23*cos(i*.422)+4);
      const x=x0+radius*v.x*side+side*4*sin(PI*fraction);
      const y=cy+radius*v.y*(v.y<0?upper:aspect)-(14+44*v.seed)*fraction;
      const life=smooth(0,.29,fraction)*(1-smooth(.51,1,fraction));
      const bead=min(room(x,y),(2.4+7.5*(.5+.5*sin(i*.611))**2)*life);
      if(bead<.82)continue;
      c.moveTo(x+bead,y);c.arc(x,y,bead,0,2*PI)
    }
    strokeWater(c,ink)
  }
  c.restore()
}

