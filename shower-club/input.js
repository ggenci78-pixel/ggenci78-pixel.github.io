// Input stays in the browser. HTTP(S) can lazy-load local pose assets.
const LiveInput=(()=>{
'use strict';
// Local, transient tracking in the mirrored preview coordinate system.
// Input is a 160×240 RGBA thumbnail. All returned coordinates are in 480×720.
class LocalTracker {
  constructor() {
    this.gray = new Float32Array(160*240);
    this.sum = new Float64Array(161*241);
    this.sq = new Float64Array(161*241);
    this.reset();
  }

  reset() {
    this.gray.fill(0); this.sum.fill(0); this.sq.fill(0);
    this.points=[]; this.pose=null; this.anchor=null;
    this.last=0; this.weak=0; this.since=0; this.warp=0;this.patchScale=1;
  }

  read(rgba) {
    const {gray,sum,sq}=this;
    for(let y=0;y<240;y++){
      let s=0,q=0;
      for(let x=0;x<160;x++) {
        const i=y*160+x,k=i*4,j=y*161+x+162;
        const l=(rgba[k]*.28+rgba[k+1]*.59+rgba[k+2]*.13);
        gray[i]=l; s+=l; q+=l*l;
        sum[j]=sum[j-161]+s; sq[j]=sq[j-161]+q;
      }
    }
  }

  // Broad portrait initialization. Search several scales for the relative
  // light/dark pattern of paired eyes, nose, cheeks and mouth. No color gate.
  initial() {
    const fallback={cx:240,cy:345,rx:95,ry:112,lx:99,ly:478,sx:381,sy:478,quality:0};
    const sm=this.sum, sq=this.sq;
    const mean=(x,y,rx,ry)=>{
      const i=(y-ry)*161+x-rx,j=i+(2*ry+1)*161,n=2*rx+1;
      return (sm[j+n]+sm[i]-sm[i+n]-sm[j])/(n*(2*ry+1));
    };
    let best=.42,result=fallback;
    for(let r=24;r<=61;r+=3){
      const a=Math.round(.30*r),b=Math.round(.53*r),h=Math.round(.19*r);
      const ew=Math.round(.125*r),eh=Math.round(.067*r),step=2;
      for(let y=Math.max(43,r);y<=Math.min(154,236-r);y+=step){
        for(let x=Math.max(26,r);x<=Math.min(133,157-r);x+=step){
          const left=mean(x-a,y,ew,eh),right=mean(x+a,y,ew,eh),nose=mean(x,y+h,ew,ew);
          const ml=mean(x-a,y+a,ew,ew),mr=mean(x+a,y+a,ew,ew);
          const contrast=Math.min(ml-left,mr-right);
          if(contrast<2.5||Math.max(left,right)>nose+10)continue;
          const mouth=mean(x,y+b,h,eh),chin=mean(x,y+b+h,h,eh);
          const roof=mean(x,y-h,h,eh),eyes=(left+right)*.5;
          const ss=mean(x,y+h,a+ew,b);
          const i=(y+h-b)*161+x-a-ew,j=i+(2*b+1)*161,n=2*(a+ew)+1;
          const dev=Math.sqrt(Math.max(0,(sq[j+n]+sq[i]-sq[i+n]-sq[j])/(n*(2*b+1))-ss*ss)+144);
          const edge=(mean(x-2*a,y+h,ew,h)+mean(x+2*a,y+h,ew,h))*.5;
          const center=.5*(ml+mr);
          const norm=val=>Math.max(-1,Math.min(1.7,val/dev));
          // Two dark marks alone also fit a collar, bangs and a bright wall.
          // Require a third feature between the cheeks to initialize the model.
          const mouthEdge=(center+chin)*.5-mouth;
          if(mouthEdge<dev*.1)continue;
          let score=.34*norm(contrast)+.17*norm(nose-eyes)+.31*norm(mouthEdge)
            +.09*norm(roof-eyes)+.12*norm(center-edge)
            -.14*Math.abs(norm(left-right))-.11*Math.abs(norm(ml-mr))
            -.17*((x-80)/43)**2-.12*((y-108)/52)**2-.23*((r-33)/24)**2;
          if(score<=best) continue;
          best=score;
          const rx=r*3,ry=rx*1.16,cx=x*3,cy=y*3+.13*ry;
          result={cx,cy,rx,ry,lx:cx-1.4*rx,sx:cx+1.4*rx,ly:cy+1.14*ry,sy:cy+1.14*ry,quality:Math.min(.88,score*.76)};
        }
      }
    }
    if(result.quality){
      // Snap the two cap estimates independently to a short sloped edge.
      const g=this.gray;
      for(const side of [-1,1]){
        const key=side<0?'ly':'sy',xkey=side<0?'lx':'sx';
        const x0=Math.round((result.cx+side*result.rx*1.33)/3),y0=Math.round(result[key]/3);
        const len=Math.round(result.rx*.096),span=Math.round(result.ry*.085);
        if(x0-len<0||x0+len>159||y0+span+len+3>239)continue;
        let best=5,edge=y0;
        for(let y=y0-span;y<=y0+span;y++)for(const slope of [.18,.40,.62]){
          let contrast=0,energy=0;
          for(let i=-len;i<=len;i++){
            const j=(y+Math.round(slope*i))*160+x0+i*side;
            const delta=(g[j-320]+g[j-160]-g[j+160]-g[j+320])*.5;
            contrast+=delta;energy+=Math.abs(delta);
          }
          const v=(Math.abs(contrast)*.6+energy*.4)/(2*len+1)-.45*Math.abs(y-y0);
          if(v>best){best=v;edge=y}
        }
        result[xkey]=x0*3;result[key]=3*edge;
      }
    }
    return result;
  }

  // Extract zero-mean, unit-length patches at textured corners, in three
  // groups: head, screen-left shoulder, screen-right shoulder.
  seed(p,t) {
    const roll=Number.isFinite(p.roll)?Math.max(-.45,Math.min(.45,p.roll)):0;
    this.anchor={...p,roll};this.pose={...p,roll};this.points=[];this.weak=0;this.since=t;
    this.warp=0;this.patchScale=1;
    const g=this.gray;
    const add=(u,v,part)=>{
      const xx=Math.round(u/3),yy=Math.round(v/3);
      let top=-1,x=0,y=0;
      for(let dy=-4;dy<=4;dy+=2)for(let dx=-4;dx<=4;dx+=2){
        const a=xx+dx,b=yy+dy;
        if(a<6||a>153||b<6||b>233)continue;
        let xx2=0,yy2=0,xy=0;
        for(let j=-4;j<=4;j+=2)for(let i=-4;i<=4;i+=2){
          const k=(b+j)*160+a+i,fx=g[k+1]-g[k-1],fy=g[k+160]-g[k-160];
          xx2+=fx*fx;yy2+=fy*fy;xy+=fx*fy;
        }
        const energy=xx2+yy2;
        const interest=((xx2*yy2-xy*xy)/(energy+1)+.026*energy)/(1+.015*(dx*dx+dy*dy));
        if(interest>top){top=interest;x=a;y=b}
      }
      if(top<0||this.points.some(pt=>Math.abs(pt.x-x)<4&&Math.abs(pt.y-y)<4))return;
      const patch=new Float32Array(121);
      let sum=0,q=0,n=0;
      for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
        const v=g[(y+j)*160+x+i];patch[n++]=v;sum+=v;q+=v*v;
      }
      const mag=Math.sqrt(Math.max(0,q-sum*sum/121));
      if(mag<20)return;
      for(let i=0;i<121;i++)patch[i]=(patch[i]-sum/121)/mag;
      // Keep the neutral head texture. Predicting a rotated patch lets us
      // compare back to this same anchor even after a substantial lean.
      let neutral;
      if(!part){
        neutral=new Float32Array(21*21);
        for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++){
          const iy=Math.max(0,Math.min(239,y+j)),ix=Math.max(0,Math.min(159,x+i));
          neutral[(j+10)*21+i+10]=g[iy*160+ix];
        }
      }
      this.points.push({x,y,tx:x,ty:y,part,patch,neutral,weight:Math.min(1,mag/118)});
    };
    for(const [x,y] of [[0,-.87],[-.59,-.63],[.59,-.63],[-.82,-.21],[.82,-.21],
        [-.34,-.15],[.34,-.15],[0,.04],[-.58,.21],[.58,.21],[0,.33],[-.4,.53],[.4,.53],[0,.71],[-.9,.19],[.9,.19]])
      add(p.cx+x*p.rx,p.cy+y*p.ry,0);
    for(let part=1;part<=2;part++){
      const side=part===1?-1:1,a=part===1?p.lx:p.sx,b=part===1?p.ly:p.sy;
      for(const [x,y] of [[-.34,-.10],[0,0],[.24,.15],[-.19,.19],[.04,.42]])
        add(a+x*side*p.rx,b+y*p.ry,part);
    }
  }

  // Rebuild each head patch from the neutral sample, never from the
  // previously warped patch. Positive angles follow screen-clockwise motion.
  orient(angle,scale) {
    scale=Math.min(1.27,Math.max(.76,scale));
    if(Math.abs(angle-this.warp)<.012&&Math.abs(scale-this.patchScale)<.022)return;
    this.warp=angle;this.patchScale=scale;
    const c=Math.cos(angle)/scale,s=Math.sin(angle)/scale;
    for(const {part,patch,neutral:g} of this.points){
      if(part)continue;
      let n=0,sum=0,q=0;
      for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++){
        const xx=c*x+s*y+10,yy=c*y-s*x+10;
        const i=Math.floor(xx),j=Math.floor(yy),ix=xx-i,iy=yy-j,k=j*21+i;
        const v=(g[k]*(1-ix)+g[k+1]*ix)*(1-iy)+(g[k+21]*(1-ix)+g[k+22]*ix)*iy;
        patch[n++]=v;sum+=v;q+=v*v;
      }
      const norm=Math.sqrt(Math.max(1,q-sum*sum/121));
      for(let i=0;i<121;i++)patch[i]=(patch[i]-sum/121)/norm;
    }
  }

  // Normalized cross-correlation to the anchor, not accumulated frame
  // differences. This avoids random walk when the singer is standing still.
  match(pt,r) {
    const {sum,sq,gray}=this,patch=pt.patch;
    const x0=Math.round(pt.tx),y0=Math.round(pt.ty);
    const score=(x,y)=>{
      if(x<5||x>154||y<5||y>234)return -1;
      const a=(y-5)*161+x-5,b=a+1771;
      const s=sum[b+11]-sum[b]-sum[a+11]+sum[a];
      const q=sq[b+11]-sq[b]-sq[a+11]+sq[a]-s*s/121;
      if(q<100)return -1;
      let dp=0,n=0;
      for(let j=(y-5)*160+x-5;j<=(y+5)*160+x-5;j+=160)
        for(let i=j;i<j+11;i++)dp+=gray[i]*patch[n++];
      return dp/Math.sqrt(q)-.00055*((x-x0)**2+(y-y0)**2);
    };
    let bx=x0,by=y0,best=score(x0,y0);
    if(best<.986){
      for(let j=-r;j<=r;j+=2)for(let i=-r;i<=r;i+=2){
        const v=score(x0+i,y0+j);
        if(v>best){best=v;bx=x0+i;by=y0+j}
      }
    }
    let x=bx,y=by;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const v=score(bx+i,by+j);
      if(v>best){x=bx+i;y=by+j;best=v}
    }
    if(best<.53)return null;
    const sub=(a,b)=>Math.max(-.5,Math.min(.5,.5*(a-b)/Math.min(-.001,a+b-2*best)));
    const tx=x+sub(score(x-1,y),score(x+1,y)),ty=y+sub(score(x,y-1),score(x,y+1));
    return {pt,tx,ty,ex:tx-pt.tx,ey:ty-pt.ty,dx:tx-pt.x,dy:ty-pt.y,w:(best-.48)**2*pt.weight};
  }

  update(rows,part) {
    const group=rows.filter(r=>r.pt.part===part);
    if(group.length<(part===0?3:2))return null;
    const med=field=>{
      group.sort((a,b)=>a[field]-b[field]);
      let weight=group.reduce((s,o)=>s+o.w,0)/2;
      for(const item of group){weight-=item.w;if(weight<=0)return item[field]}
    };
    // Reject outliers in prediction space. Opposite sides of a tilted
    // head can otherwise have very different but equally valid motion.
    const x=med('ex'),y=med('ey');
    const inliers=group.filter(r=>Math.hypot(r.ex-x,r.ey-y)<(part?4.2:4.5));
    if(inliers.length<(part?2:3))return null;
    let w=0,ax=0,ay=0,dx=0,dy=0;
    for(const row of inliers){
      w+=row.w;ax+=row.pt.x*row.w;ay+=row.pt.y*row.w;
      dx+=row.dx*row.w;dy+=row.dy*row.w;
    }
    ax/=w;ay/=w;dx/=w;dy/=w;
    let size=0,zoom=0,rot=0;
    if(!part&&inliers.length>=5){
      for(const row of inliers){
        const x=row.pt.x-ax,y=row.pt.y-ay;
        size+=(x*x+y*y)*row.w;
        zoom+=(x*row.dx+y*row.dy)*row.w;
        rot+=(x*row.dy-y*row.dx)*row.w;
      }
      zoom=Math.max(-.4,Math.min(.31,zoom/(size+2)));
      rot=Math.max(-.87,Math.min(.87,rot/(size+1)));
      const cx=this.anchor.cx/3-ax,cy=this.anchor.cy/3-ay;
      dx+=zoom*cx-rot*cy;dy+=zoom*cy+rot*cx;
    }
    return {dx,dy,zoom,rot,hasAngle:size>42,quality:Math.min(1,w/(part?.58:1.72)),inliers};
  }

  step(imageData,seconds,hint=null) {
    if(!imageData||imageData.width!==160||imageData.height!==240)throw new Error('Expected 160×240 RGBA ImageData');
    this.read(imageData.data);
    const dt=seconds-this.last;this.last=seconds;
    if(hint||!this.pose||dt>1.25||this.points.length<3){
      const next=hint?{...hint,quality:1}:this.initial();
      // A missing head must not seed the default portrait geometry. Otherwise
      // high contrast wallpaper becomes a perfectly stable "head" a frame later.
      if(!hint&&next.quality<.47){
        this.points=[];this.pose=null;return {...next,roll:0,quality:0}
      }
      this.seed({...next,leftQuality:0,rightQuality:0},seconds);
      return {...this.pose};
    }
    const radius=dt>.105||this.weak?12:8;
    const rows=this.points.map(pt=>this.match(pt,radius)).filter(Boolean);
    const h=this.update(rows,0),a=this.anchor,p=this.pose;
    if(!h||h.quality<.18){
      this.weak++;
      p.quality=p.leftQuality=p.rightQuality=0;
      if(this.weak>=6){
        this.points=[];this.pose=null
      }
      return {...this.pose};
    }
    this.weak=0;
    const mix=(a,b,k)=>a+(b-a)*k;
    const x=a.cx+h.dx*3,y=a.cy+h.dy*3;
    const k=Math.hypot(x-p.cx,y-p.cy)<1?.22:Math.max(.57,Math.min(.94,1-Math.exp(-dt*29)));
    p.cx=mix(p.cx,x,k);p.cy=mix(p.cy,y,k);
    const scale=Math.hypot(1+h.zoom,h.rot);
    const relative=h.hasAngle?Math.atan2(h.rot,1+h.zoom):this.warp;
    const target=Math.max(-.45,Math.min(.45,a.roll+relative));
    const delta=target-p.roll;
    const follow=1-Math.exp(-Math.min(.13,Math.max(.002,dt))*(Math.abs(delta)<.008?8:29));
    p.roll+=follow*Math.min(.135,Math.max(-.135,delta));
    if(h.hasAngle)this.orient(relative,scale);
    p.rx=mix(p.rx,a.rx*scale,.35);p.ry=mix(p.ry,a.ry*scale,.35);
    p.quality=mix(p.quality,h.quality,.48);
    for(let part=0;part<3;part++){
      const shift=part?this.update(rows,part):h;
      let dx=h.dx,dy=h.dy;
      if(part){
        const xkey=part===1?'lx':'sx',ykey=part===1?'ly':'sy';
        const ddx=dx+(a[xkey]-a.cx)*(scale-1)/3,ddy=dy+(a[ykey]-a.cy)*(scale-1)/3;
        const good=shift&&Math.abs(shift.dx-ddx)<a.rx*.24&&Math.abs(shift.dy-ddy)<a.ry*.22;
        p[part===1?'leftQuality':'rightQuality']=good?shift.quality:0;
        dx=good?shift.dx:ddx;dy=good?shift.dy:ddy;
        p[xkey]=mix(p[xkey],a[xkey]+dx*3,k*.85);
        p[ykey]=mix(p[ykey],a[ykey]+dy*3,k*.85);
      }
      for(const pt of this.points)if(pt.part===part){
        const ox=pt.x-a.cx/3,oy=pt.y-a.cy/3;
        pt.tx=pt.x+dx+(part?0:h.zoom*ox-h.rot*oy);
        pt.ty=pt.y+dy+(part?0:h.zoom*oy+h.rot*ox);
      }
    }
    if(seconds-this.since>.52&&(h.quality<.38||scale<.78||scale>1.26)){
      // Seed on this frame's orientation; keep the visible low-pass state.
      this.seed({...p,roll:target},seconds);
      this.pose.roll=p.roll;
    }
    return {...this.pose};
  }
}

function vocalLevel(db,gate,ceiling){
  const x=limit((db-gate)/(ceiling-gate),0,1)**.82;
  const high=limit((db+30)/24,0,1);
  return x*x*(3-2*x)*(.80+.20*high*high*(3-2*high))
}
// A close vowel holds a few dominant frequencies. A quiet room can have
// comparable total energy spread over many bins. Only use that difference
// to protect measured peaks and extend the soft end of the meter.
function micLevel(s,db,dominance,dt){
  const m=s.micRange,ambient=limit(db,-70,-48);
  if(!m.started){
    m.started=true;
    if(db< -49||dominance<.055)s.floor=ambient
  }
  const margin=db-Math.max(-56,s.floor+8);
  const focused=limit((dominance-.05)/.10,0,1);
  if(focused>.12&&margin>3.5)m.hold=.19;
  else m.hold=Math.max(0,m.hold-dt);
  // A sustained note must not raise its own noise gate. In a pause,
  // immediately resume tracking quieter room levels.
  if(ambient<s.floor||!m.hold){
    const tau=ambient<s.floor?.65:db<s.floor+17?.75:9;
    s.floor+=(ambient-s.floor)*(1-Math.exp(-dt/tau))
  }
  const gate=Math.max(-56,s.floor+8);
  // Fast attack and gradual recovery retain contrast between syllables.
  // Never move the gate or the absolute ceiling to make a sound appear.
  m.peak=Math.max(db,m.peak-8*dt);
  const ceiling=Math.min(-19,Math.max(gate+16,m.peak+6));
  const assist=focused*limit((db-gate-3.5)/3,0,1);
  m.mix+=(assist-m.mix)*(1-Math.exp(-dt/(assist>m.mix?.095:.20)));
  const natural=vocalLevel(db,gate,-19);
  return natural+.80*m.mix*(vocalLevel(db,gate,ceiling)-natural)
}
// Opt-in input only. The graph ends at the analyser, never a speaker or recorder.
class VoiceInput {
  constructor(onChange=()=>{}){
    this.change=onChange;
    this.state='off';
    this.session=null;
    this.level=0;
  }
  _set(state,message=''){
    this.state=state;
    this.change(state,message)
  }
  stop(message=''){
    const s=this.session;
    if(!s)return;
    this.session=null;
    this.level=0;
    clearTimeout(s.timer);
    s.cancel?.(false);
    try{s.source?.disconnect()}catch{}
    try{s.analyser?.disconnect()}catch{}
    s.stream?.getTracks().forEach(track=>track.stop());
    if(s.context&&s.context.state!=='closed'){
      try{s.context.close().catch(()=>{})}catch{}
    }
    this._set('off',message)
  }
  async start(){
    if(this.session)return this.state==='on';
    const s=this.session={floor:-66,micRange:{started:false,peak:-70,hold:0,mix:0}};
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context||!navigator.mediaDevices?.getUserMedia){
      this.stop('当前浏览器无法使用麦克风。');return false
    }
    this._set('requesting','等待麦克风权限…');
    try{
      // Start the context directly in the click handler, before the permission prompt.
      const ctx=s.context=new Context();
      const ready=ctx.state==='running'?Promise.resolve(true):
        ctx.resume().then(()=>true,()=>false);
      const stream=await navigator.mediaDevices.getUserMedia({
        video:false,audio:{channelCount:{ideal:1},echoCancellation:true,noiseSuppression:true,autoGainControl:false}
      });
      if(this.session!==s){stream.getTracks().forEach(t=>t.stop());return false}
      s.stream=stream;
      const track=s.track=(stream.getAudioTracks?.()||stream.getTracks())[0];
      if(!track||track.readyState==='ended')throw new Error();
      const ended=()=>{if(this.session===s)this.stop('麦克风已断开，可以重新开启。')};
      track.addEventListener('ended',ended,{once:true});
      ctx.onstatechange=()=>{if(ctx.state==='closed'||ctx.state==='interrupted')ended()};
      // Do not hold a microphone open if the browser refuses to resume analysis.
      const cancel=new Promise(resolve=>{
        s.cancel=resolve;s.timer=setTimeout(()=>resolve(false),4000)
      });
      const resumed=await Promise.race([ready,cancel]);
      clearTimeout(s.timer);
      if(this.session!==s)return false;
      if(!resumed||ctx.state!=='running')throw new Error();
      s.source=ctx.createMediaStreamSource(stream);
      meterSetup(s);
      this._set('on');return true
    }catch(error){
      if(this.session!==s)return false;
      const reason={
        NotAllowedError:'未获麦克风权限，可以继续预览。',
        SecurityError:'当前浏览器无法使用麦克风。',
        NotFoundError:'未找到麦克风，请检查设备。',
        NotReadableError:'麦克风暂时不可用，请稍后重试。'
      }[error.name];
      this.stop(reason||'麦克风开启失败，请重试。');
      return false
    }
  }
  read(dt){
    const s=this.session;
    if(this.state!=='on'||!s)return 0;
    const delta=Number.isFinite(dt)?Math.min(.12,Math.max(0,dt)):1/60;
    let target=0;
    const live=s.context.state==='running'&&!s.track.muted&&s.track.enabled!==false;
    if(live){
      try{s.analyser.getFloatFrequencyData(s.bins)}
      catch{this.stop('麦克风已断开，可以重新开启。');return 0}
      // Integrate spectral power in the vocal range, rejecting very low rumble.
      let energy=0,strongest=0;
      for(let i=s.low;i<s.high;i++){
        const v=s.bins[i];
        if(Number.isFinite(v)&&v>-95){
          const power=10**(v*.1);
          energy+=power;strongest=Math.max(strongest,power)
        }
      }
      const db=10*Math.log10(energy+1e-10);
      if(s.micRange)target=micLevel(s,db,strongest/(energy+1e-10),delta);
      else{
        // Recorded files keep their original calibrated response.
        const ambient=limit(db,-70,-48);
        const tau=ambient<s.floor?.65:db<s.floor+17?.75:9;
        s.floor+=(ambient-s.floor)*(1-Math.exp(-delta/tau));
        target=vocalLevel(db,Math.max(-56,s.floor+8),-19)
      }
    }
    // A long meter decay erases gaps between syllables in the signature.
    const tau=live?(target>this.level?.046:.078):.32;
    this.level+=(target-this.level)*(1-Math.exp(-delta/tau));
    if(!target&&this.level<.002)this.level=0;
    return this.level
  }
}

// The portrait frame has the same 9:16 crop in the tracker and the scene.
// Outside the tracker, coordinates refer to x 37.5..442.5 of the 480×720 scene.
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const poseKeys=['cx','cy','rx','ry','lx','ly','sx','sy','roll'];
const fallback=()=>({cx:240,cy:335,rx:95,ry:112,lx:100,ly:474,sx:380,sy:474,roll:0,quality:0,leftQuality:0,rightQuality:0});

// The model sees the very same 9:16 crop and mirror as the stage. Sort by
// screen position; anatomical left/right changes with selfie orientation.
function landmarksToPose(points){
  if(!Array.isArray(points)||points.length<13||points.some(p=>!Array.isArray(p)))return null;
  const pt=points.slice(0,13).map(([u,v,c])=>({x:37.5+405*u,y:720*v,c:limit(c??0,0,1)}));
  if(pt.some(o=>![o.x,o.y,o.c].every(Number.isFinite)))return null;
  const pair=(i,j)=>{
    const [a,b]=pt[i].x<pt[j].x?[pt[i],pt[j]]:[pt[j],pt[i]];
    const x=b.x-a.x,y=b.y-a.y;
    return {a,b,x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,length:Math.hypot(x,y),angle:Math.atan2(y,x),c:Math.min(a.c,b.c)}
  };
  const nose=pt[0],eyes=pair(2,5),ears=pair(7,8),shoulders=pair(11,12),mouth=pair(9,10);
  if(nose.c<.55||eyes.c<.48||eyes.length<20||eyes.length>180||ears.length<36||
     ears.length>368||Math.abs(eyes.angle)>.84||Math.abs(ears.angle-eyes.angle)>.46||
     eyes.x<51||eyes.x>429||eyes.y<35||eyes.y>610||mouth.y-eyes.y<.27*eyes.length||
     nose.y-eyes.y<-.15*eyes.length||nose.y>mouth.y+.22*eyes.length)return null;

  // Hair/silhouette estimate from two independent widths. Clamp the weight of
  // the less credible ear pair when the presenter turns slightly sideways.
  const w=.56*ears.c;
  const rx=limit(eyes.length*1.62*(1-w)+ears.length*.84*w,38,225),ry=1.12*rx;
  const cx=eyes.x*(1-w)+ears.x*w,cy=eyes.y+.14*ry;
  const roll=limit(eyes.angle*.55+ears.angle*.45,-.73,.73);
  const quality=Math.min(nose.c,eyes.c,.55+.45*ears.c);
  const cap=(o,side)=>{
    const valid=o.c>=.5&&o.x>=22&&o.x<=458&&o.y<727&&
      (o.x-cx)*side>.55*rx&&o.y>cy+.50*ry&&o.y<cy+3.2*ry;
    // Anatomical shoulders sit inside the body. Water hits the upper seam.
    return valid?{x:o.x,y:o.y-rx*.43,q:o.c}:{x:cx+side*1.38*rx,y:cy+1.44*ry,q:0}
  };
  const a=cap(shoulders.a,-1),b=cap(shoulders.b,1);
  return {cx,cy,rx,ry,roll,quality,lx:a.x,ly:a.y,sx:b.x,sy:b.y,leftQuality:a.q,rightQuality:b.q}
}

// Use independent changes in the silhouette to distinguish actual travel
// from landmark jitter. A partly cropped profile cannot confirm scale.
function headBounds(p,roof){
  if(!roof?.length)return null;
  const stride=405/roof.length,mid=Math.floor((p.cx-37.5)/stride);
  const valid=i=>roof[i]>=0&&roof[i]<p.cy-.24*p.ry;
  if(!valid(mid))return null;
  const tops=[];
  for(let j=mid-4;j<=mid+4;j++)if(valid(j))tops.push(roof[j]);
  if(tops.length<6)return null;
  tops.sort((a,b)=>a-b);
  const y=tops[tops.length>>1];
  let l=mid,r=mid;
  while(valid(l-1))l--;
  while(valid(r+1))r++;
  const radius=(r-l+1)*stride/2;
  if(!l||r===roof.length-1||radius<p.rx*.56||radius>p.rx*1.5)return {y};
  return {y,x:37.5+(r+l+1)*stride*.5,radius}
}
function trackedAxes(p,old){
  const fast=[];
  const a=p.bounds,b=old?.bounds;
  if(!a||!b||old.quality<.22)return fast;
  // Confirm direction and magnitude against the mask before relaxing
  // either smoothing pass. Never extrapolate beyond a measured frame.
  const agrees=(d,u)=>Math.abs(d)>Math.max(2,.025*p.rx)&&u/d>.32&&u/d<2.6;
  const dx=a.x-b.x,dy=a.y-b.y;
  if(agrees(p.cx-old.cx,dx)){
    fast.push('cx');
    for(const key of ['lx','sx'])if(agrees(p[key]-old[key],dx))fast.push(key)
  }
  // When the presenter walks toward the lens the top also moves up.
  // In that case keep the eye row on its regular smoothing path.
  if(agrees(p.rx-old.rx,a.radius-b.radius))fast.push('rx','ry');
  if(agrees(p.cy-old.cy,dy)&&!fast.includes('ry')){
    fast.push('cy');
    for(const key of ['ly','sy'])if(agrees(p[key]-old[key],dy))fast.push(key)
  }
  return fast
}

// Keep hair geometry independent of the eyes, gesture detector and sleeve
// anchors. Each value is a local vertical scale on the upper half ellipse.
function crownProfile(p,gray){
  // Fit the arc to a coherent sequence of edges, so a strong isolated
  // highlight, eyebrow or a horizontal shelf cannot set the crown height.
  const rows=[];
  for(let i=-8;i<=8;i++){
    const x=Math.round((p.cx+p.rx*i/10)/3),base=p.ry*Math.sqrt(1-i*i/100);
    const scores=[];
    for(let j=0;j<=34;j++){
      const scale=.9+.025*j,y=Math.round((p.cy-scale*base)/3);
      let gradient=0;
      if(gray&&x>=15&&x<=145&&y>=3&&y<=236){
        for(let a=y*160+x-2;a<=y*160+x+2;a++)
          gradient+=gray[a-480]+gray[a-160]-gray[a+160]-gray[a+480]
      }
      // The outer edge can be softer than the inner hairline. Saturate
      // strong gradients and favor the outside of two plausible curves.
      const edge=Math.min(48,Math.max(0,Math.abs(gradient)*.1-12));
      scores.push(edge*(1+.48*(scale-1.16))-33*Math.abs(scale-1.19))
    }
    rows.push(scores)
  }
  // Penalize fast changes in the local radius, but allow a tilted parting.
  const path=[],best=rows[0].slice();
  for(let i=1;i<rows.length;i++){
    const prev=best.slice(),back=[];
    for(let j=0;j<best.length;j++){
      let value=-Infinity;
      for(let k=Math.max(0,j-5);k<=Math.min(best.length-1,j+5);k++){
        const candidate=prev[k]-1.32*(j-k)**2;
        if(candidate>value){value=candidate;back[j]=k}
      }
      best[j]=rows[i][j]+value
    }
    path.push(back)
  }
  const fit=[];
  let j=best.indexOf(Math.max(...best));
  for(let i=rows.length-1;i>=0;i--){
    fit[i]=Math.max(1,.9+.025*j);
    if(i)j=path[i-1][j]
  }
  const pad=limit(4/p.ry,.023,.07);
  return fit.map((v,i)=>.5*v+.25*(fit[i-1]??v)+.25*(fit[i+1]??v)+pad)
}
// Find the outside of the head in camera space. A landmark ellipse is a
// coordinate system for the water, not a measurement of the hair height.
function silhouetteProfile(p,gray,roof){
  if(!roof?.length)return null;
  const ys=[],bases=[],step=405/roof.length;
  // Only snap to image detail in a narrow strip around the person mask.
  // Never hunt for a stronger contrast down inside the face.
  function refine(x,top){
    // The soft mask can touch the frame a few pixels before the hair does.
    // Recover a visible, high-contrast rim there, or keep contact offscreen.
    const clipped=top<=2;
    if(!gray)return clipped?-8:top;
    const cx=limit(Math.floor(x/3),14,145);
    let best=clipped?12:6,height=clipped?-8:top;
    const span=limit(.12*p.ry,9,20),end=top+(clipped?15:span*.88);
    for(let y=Math.max(1,Math.ceil((top-span)/3));y<=Math.min(239,Math.floor(end/3));y++){
      let edge=0;
      for(let dx=-1;dx<=1;dx++){
        const j=y*160+cx+dx;
        edge+=gray[j-160]-gray[j]
      }
      const delta=3*y-top;
      const score=Math.min(Math.abs(edge)/3,65)-Math.abs(delta)*(clipped?.60:1.05);
      if(score>best){best=score;height=3*y}
    }
    return height
  }
  for(let i=-8;i<=8;i++){
    const x=p.cx+p.rx*i/10,base=p.ry*Math.sqrt(1-i*i/100);
    const at=Math.floor((x-37.5)/step),values=[];
    bases.push(base);
    for(let j=at-2;j<=at+2;j++){
      const y=roof[j];
      if(y>=0&&y<p.cy-base*.57&&p.cy-y<2.65*p.ry)values.push(y)
    }
    values.sort((a,b)=>a-b);
    ys.push(values.length>=3?refine(x,values[values.length>>1]):null)
  }
  if(ys.slice(4,13).filter(y=>y!==null).length<5)return null;
  // Interpolate missing columns between valid neighbors. Outside the
  // crop, extend the nearest scale instead of bending toward the face.
  const ratios=ys.map((y,i)=>y===null?null:(p.cy-y)/bases[i]);
  for(let i=0;i<ys.length;i++){
    if(ys[i]!==null)continue;
    let l=i,r=i;
    while(l>=0&&ratios[l]===null)l--;
    while(r<ys.length&&ratios[r]===null)r++;
    const ratio=l<0?ratios[r]:r>=ys.length?ratios[l]:
      (ratios[l]*(r-i)+ratios[r]*(i-l))/(r-l);
    ys[i]=p.cy-bases[i]*ratio
  }
  return ys.map((y,i)=>{
    const neighbor=((ys[i-1]??y)+(ys[i+1]??y))*.5;
    // Suppress isolated notches and keep a cropped crown above the frame.
    const isolated=y<0?(ys[i-1]>0&&ys[i+1]>0):(ys[i-1]<0&&ys[i+1]<0);
    const smooth=isolated?neighbor:y<0?y:neighbor+.56*limit(y-neighbor,-.10*p.ry,.10*p.ry);
    return (p.cy-smooth+1.7)/bases[i]
  })
}

// Sample the light behind the shower and its two side arcs. A white wall
// on just one side should not recolor the whole room.
function stageLight(p,gray){
  if(!gray)return [0,0,0];
  const regions=[[],[],[]];
  for(let row=0;row<12;row++)for(let col=0;col<9;col++){
    const x=60+45*col,y=22.5+45*row;
    const mid=Math.floor(y/3)*160+Math.floor(x/3);
    let tone=0;
    for(let a=-6;a<=6;a+=3)for(let b=-6;b<=6;b+=3)tone+=gray[mid+a*160+b]/25;
    if(y<Math.max(60,p.cy-p.ry*.9)&&Math.abs(x-p.cx)<p.rx+38)regions[1].push(tone);
    if(y<p.cy+p.ry&&Math.abs(x-p.cx)>p.rx*.88)regions[x<p.cx?0:2].push(tone)
  }
  return regions.map(values=>{
    if(!values.length)return 0;
    values.sort((a,b)=>a-b);
    const t=limit((values[Math.floor(values.length*.8)]-87)/104,0,1);
    return t*t*(3-2*t)
  })
}
// A coarse exposure map in stage coordinates. Reuse the tracker's gray
// image; no video readback per particle and no imagery in the renderer.
function exposureMap(gray,last){
  if(!gray)return null;
  const out=new Float32Array(32*48);
  for(let y=0;y<48;y++)for(let x=0;x<32;x++){
    const j=32*y+x,i=800*y+5*x;
    let l=0;
    for(let k=i;k<i+800;k+=160)l+=gray[k]+gray[k+1]+gray[k+2]+gray[k+3]+gray[k+4];
    const v=limit((l/25-64)/145,0,1);
    const value=v*v*(3-2*v);
    out[j]=!last?value:last[j]+(value-last[j])*(.31+.59*Math.abs(value-last[j]))
  }
  return out
}
function fitSurface(p,previous,gray,roof){
  const outer=silhouetteProfile(p,gray,roof);
  const crown=outer||crownProfile(p,gray),tone=stageLight(p,gray);
  if(previous?.quality>=.22&&previous.crown){
    for(let i=0;i<crown.length;i++){
      const old=previous.crown[i],d=crown[i]-old;
      // A newly visible upper boundary must take effect immediately:
      // interpolating through the old hairline would paint the forehead.
      const gain=outer?(d>.035?1:d<-.055?.62:.33):(d>.065?.76:d<-.05?.27:.19);
      crown[i]=old+d*gain
    }
    for(let i=0;i<3;i++)tone[i]=previous.light[i]*.77+tone[i]*.23
  }
  p.crown=crown;p.light=tone;
  p.exposure=exposureMap(gray,previous?.quality>=.22?previous.exposure:null)
}

// One in-flight frame includes the asynchronous copy. Under load new samples
// are skipped instead of queuing stale gestures behind slow inference.
class PoseSession{
  constructor(input){
    this.input=input;this.next=0;this.sequence=0;this.pending=0;this.lastVideo=-1;
    this.invalidate();
    // The CPU mask requires a width divisible by 4. Preserve the exact
    // 9:16 crop so the mask and the rendered camera never drift apart.
    this.frame=document.createElement('canvas');this.frame.width=288;this.frame.height=512;
    this.ctx=this.frame.getContext('2d',{alpha:false});
    if(!this.ctx)throw Error('Canvas unavailable');
    this.worker=new window.Worker(new URL('./vision/pose.worker.js?v=49',document.baseURI),{type:'module',name:'Shower Club · Pose'});
    this.worker.onmessage=e=>this.message(e.data);
    this.worker.onerror=e=>{e.preventDefault();this.fail('姿态模型不可用')};
    this.worker.onmessageerror=()=>this.fail('推理消息异常');
    // Download budget is independent of the first gift. On a cold HTTPS
    // visit the camera can already follow motion with the lightweight path.
    this.warmUntil=input.clock+.36;
    this.timer=setTimeout(()=>this.fail('姿态模型加载超时'),90000)
  }
  fail(note){
    if(this.input.session===this)this.input._useLocal(note)
  }
  message(data){
    if(this.input.session!==this)return;
    if(data.type==='ready'){
      clearTimeout(this.timer);
      if(this.input.trackerMode==='local'){
        // Keep the last bounds, discard confidence and the local neutral
        // sample. Switching estimators must never count as a shrug.
        this.input._acceptPose(null);
        this.input.track.reset();this.input.weakFor=0
      }
      this.input.trackerMode='pose';this.input.trackerNote='Pose Lite · 本地推理';
      return
    }
    if(data.type!=='pose')return this.fail('姿态推理异常');
    if(!this.pending||this.pending!==data.id)return;
    clearTimeout(this.timer);this.pending=0;
    const input=this.input;
    if(input.paused||document.hidden||data.id<=this.invalidBefore)return;
    input.inferenceMs=Math.round(data.ms*10)/10;
    const lag=performance.now()-this.sent;
    if(lag>360){
      if(++this.stale>=3)return this.fail('姿态推理延迟过高');
      input._acceptPose(null);return
    }
    this.stale=0;
    // On tight shots the landmark tracker sometimes misses a single
    // unchanged frame while re-detecting. Do not advance the pose, age
    // or gesture ID, and never hold across motion or a second miss.
    if(data.unchanged&&data.points?.length===0&&input.quality>=.22&&this.sent-this.latest<140)return;
    const pose=landmarksToPose(data.points);
    if(pose&&Array.isArray(data.moving))pose.moving=data.moving;
    if(pose&&Array.isArray(data.rising))pose.rising=data.rising;
    // The pending canvas and these landmarks refer to the same unpainted
    // frame. Never feed the gift overlay back into the edge estimator.
    input._acceptPose(pose,pose?input._surfaceFrame(this.frame):null,data.roof);
    this.latest=this.sent
  }
  invalidate(){
    this.invalidBefore=this.sequence;this.latest=-Infinity;this.lastVideo=-1;this.stale=0;this.next=0
  }
  sample(){
    const input=this.input,now=performance.now(),time=input._frameNumber();
    if(now-this.latest>360&&input.quality>0)input._acceptPose(null);
    if(input.trackerMode!=='pose'||this.pending||now<this.next||time===this.lastVideo)return;
    const scale=this.frame.height/720;
    this.ctx.setTransform(scale,0,0,scale,-37.5*scale,0);
    if(!input.draw(this.ctx))return;
    this.lastVideo=time;this.sent=now;
    // At most 15 fps; leave headroom for rendering on slow devices.
    this.next=now+Math.max(66,input.inferenceMs*1.18);
    const id=this.pending=++this.sequence;
    this.timer=setTimeout(()=>this.fail('姿态推理超时'),3000);
    try{
      window.createImageBitmap(this.frame).then(bitmap=>{
        if(!this.worker){bitmap.close();return}
        try{this.worker.postMessage({id,stamp:Math.floor(now),bitmap},[bitmap])}
        catch{bitmap.close();this.fail('浏览器不支持帧传输')}
      },()=>this.fail('无法读取推理图像'))
    }catch{this.fail('无法读取推理图像')}
  }
  close(){
    clearTimeout(this.timer);this.worker?.terminate();this.worker=null;
    this.frame.width=this.frame.height=0
  }
}
function releaseStream(s){s?.getTracks().forEach(t=>t.stop())}
function meterSetup(s){
  const analyser=s.analyser=s.context.createAnalyser();
  analyser.fftSize=2048;
  analyser.smoothingTimeConstant=.18;
  s.bins=new Float32Array(analyser.frequencyBinCount);
  const step=s.context.sampleRate/analyser.fftSize;
  s.low=Math.max(1,Math.ceil(90/step));
  s.high=Math.min(s.bins.length,Math.floor(3800/step)+1);
  s.source.connect(analyser);
  return analyser
}
return class LiveInput{
  constructor(){
    this.mode='demo';this.error='';this.busy=false;
    this.video=null;this.url=null;this.stream=null;this.rev=0;
    this.sound=false;this.paused=false;this.level=0;
    this.voice=new VoiceInput((state,msg)=>{
      if(state==='off'&&msg){this.error=msg;this._gain()}
    });
    this.clip=new VoiceInput();
    this.buf=document.createElement('canvas');
    this.buf.width=160;this.buf.height=240;
    this.g=this.buf.getContext('2d',{willReadFrequently:true});
    this.track=new LocalTracker();this.clock=0;
    this.session=null;this.sampleId=0;this.trackerMode='off';this.trackerNote='';this.inferenceMs=0;
    this._reset();
    this._close=()=>this.stop();
    this._visibility=()=>{
      if(document.hidden){
        if(this.mode==='camera'||this.busy)this.stop();
        else{
          this.voice.stop();
          if(this.mode==='video'&&!this.paused){this.background=true;this.video?.pause();this._reset()}
        }
      }else if(this.background){
        this.background=false;
        if(this.mode==='video'&&!this.paused)this._resume()
      }
    };
    window.addEventListener('pagehide',this._close);
    document.addEventListener('visibilitychange',this._visibility);
  }
  get status(){
    if(this.busy)return '正在打开画面…';
    if(this.voice.state==='requesting')return '等待麦克风授权…';
    if(this.mode==='demo')return '演示画面';
    if(this.paused)return '画面已暂停';
    if(this.trackerMode==='loading')return '正在载入姿态模型…';
    if(this.trackerMode==='local'&&this.session)return '轻量跟随 · 正在加载头肩模型';
    if(!this.pose)return '正在定位头肩…';
    if(this.quality<.22&&this.trackerMode==='pose')return '请正对镜头，露出头肩';
    if(this.quality<.22)return '跟随较弱，点脸部中心校准';
    return this.trackerMode==='pose'?'头肩跟随中':'轻量跟随中'
  }
  get mic(){return this.voice.state==='on'}
  get hasAudio(){
    if(this.mic)return true;
    const s=this.clip.session;
    return !!(s?.active&&s.context.state==='running'&&this.mode==='video')
  }
  _reset(){
    this.track.reset();this.quality=0;
    this.goal=null;this.pose=null;this.at=-Infinity;this.frameTime=-Infinity;
    this.weakFor=0;this.manual=null;
    this.session?.invalidate();this.bias=null;this.rawPose=null;
    this.sampleId++;this.seenTime=null;this.seenAt=-Infinity;this.measuredFrame=null
  }
  _startTracker(){
    if(!/^https?:$/.test(window.location?.protocol||''))return this._useLocal('单文件 · 轻量跟随');
    if(!window.Worker||!window.createImageBitmap||!window.OffscreenCanvas)return this._useLocal('浏览器兼容模式');
    try{
      this.trackerMode='loading';this.trackerNote='正在准备 Pose Lite';
      this.session=new PoseSession(this);
      this.pose=fallback();this.goal=fallback()
    }catch{this._useLocal('浏览器未能启动姿态模型')}
  }
  _useLocal(note){
    const keep=this.trackerMode==='local';
    this.session?.close();this.session=null;
    if(!keep)this._reset();
    this.trackerMode='local';this.inferenceMs=0;this.trackerNote=note
  }
  _acceptPose(raw,gray,roof){
    this.sampleId++;
    this.rawPose=raw;
    if(!raw){
      // No model result is evidence of tracking loss, not permission to
      // silently hand a textured background to a different tracker.
      this.goal={...(this.pose||fallback()),quality:0,leftQuality:0,rightQuality:0};
      this.pose={...this.goal};this.quality=0;return
    }
    const p={...raw},old=this.goal;
    if(this.bias){p.cx+=this.bias.x*p.rx;p.cy+=this.bias.y*p.ry}
    const jumped=old&&old.quality>0&&(Math.abs(old.roll-p.roll)>.34||
      Math.hypot(old.cx-p.cx,old.cy-p.cy)>old.rx*.72||Math.abs(Math.log(old.rx/p.rx))>.27);
    const fresh=!old||old.quality===0||jumped;
    p.bounds=headBounds(p,roof);
    p.fastAxes=fresh?[]:trackedAxes(p,old);
    if(!fresh){
      for(const key of poseKeys){
        const jitter=key==='roll'?.022:p.rx*.028;
        const index=key==='roll'?0:key==='ly'?1:key==='sy'?2:-1;
        const active=index>=0&&p.moving?.[index];
        const slow=key==='rx'||key==='ry';
        const gain=p.fastAxes.includes(key)?(slow?.68:.92):slow?.22:active?.83:Math.abs(p[key]-old[key])<jitter?.25:.75;
        p[key]=old[key]+gain*(p[key]-old[key])
      }
      // Do not interpolate an inferred shoulder into a newly visible seam.
      // Otherwise the interpolation itself looks like a second shrug.
      for(const [key,confidence] of [['ly','leftQuality'],['sy','rightQuality']]){
        if(old[confidence]<.35&&p[confidence]>=.45)this.pose[key]=p[key]=raw[key]
      }
    }
    // Parameterize the measured outline on the final smoothed axes,
    // especially when the presenter moves towards the camera.
    fitSurface(p,fresh?null:old,gray,roof);
    if(fresh){
      if(jumped)p.quality=0;
      this.pose={...p}
    }
    this.goal=p;this.quality=this.pose.quality=p.quality;
    this.pose.leftQuality=p.leftQuality;this.pose.rightQuality=p.rightQuality;
    this.pose.moving=p.moving;this.pose.rising=p.rising
  }
  stop(){
    this.rev++;this.busy=false;this.error='';this.mode='demo';
    this.voice.stop();this.clip.stop();
    this.background=false;this.paused=false;this.level=0;
    this.session?.close();this.session=null;this.trackerMode='off';this.trackerNote='';this.inferenceMs=0;
    this._reset();
    const v=this.video;this.video=null;
    if(v&&this.frameCallback!=null)v.cancelVideoFrameCallback?.(this.frameCallback);
    this.frameCallback=null;this.videoFrame=null;
    releaseStream(this.stream);this.stream=null;
    if(v){
      v.onerror=null;v.pause();v.muted=true;v.srcObject=null;
      if(this.url){v.removeAttribute('src');v.load()}
      v.remove()
    }
    if(this.url){URL.revokeObjectURL(this.url);this.url=null}
    this.g?.setTransform(1,0,0,1,0,0);this.g?.clearRect(0,0,160,240)
  }
  dispose(){
    this.stop();
    window.removeEventListener('pagehide',this._close);
    document.removeEventListener('visibilitychange',this._visibility)
  }
  async microphone(on){
    this.error='';
    if(!on){this.voice.stop();this.level=0;this._gain();return true}
    if(this.busy){this.error='画面就绪后再开启麦克风。';return false}
    if(document.hidden){this.error='请在当前可见页面打开麦克风。';return false}
    const rev=this.rev;
    const enabled=await this.voice.start();
    if(rev!==this.rev)return false;
    this.level=0;this._gain();return enabled
  }
  // The analyser is upstream of a zero-gain output. Decoding a clip doesn't
  // enable speakers, and live microphone samples never reach the output.
  _fileAudio(v){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    const s=this.clip.session={floor:-66,track:{muted:false,enabled:true},active:false};
    try{
      const ctx=s.context=new Context();
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      s.gain=ctx.createGain();s.gain.gain.value=0;
      s.source=ctx.createMediaElementSource(v);
      meterSetup(s).connect(s.gain);
      s.gain.connect(ctx.destination);
      v.muted=false;
      this.clip.state='on';this._gain()
    }catch{
      v.muted=true;this.clip.stop()
    }
  }
  _gain(){
    const s=this.clip.session;
    if(s?.gain)s.gain.gain.value=this.sound&&!this.mic?1:0
  }
  setSound(enabled){
    this.sound=!!enabled;this._gain();
    const ctx=this.clip.session?.context;
    if(this.sound&&ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  async camera(){return this._open(null)}
  async file(f){
    if(!f){this.error='请选择一段本地视频。';return false}
    return this._open(f)
  }
  _drop(msg){this.stop();this.error=msg;return false}
  async _open(f){
    this.stop();
    this.busy=true;
    const seq=this.rev;
    const v=this.video=document.createElement('video');
    v.muted=true;v.playsInline=true;v.loop=!!f;
    v.setAttribute('playsinline','');v.setAttribute('aria-hidden','true');
    v.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:.001;pointer-events:none';
    document.body?.appendChild(v);
    try{
      if(f){
        this._fileAudio(v);
        this.url=URL.createObjectURL(f);v.src=this.url
      }else{
        if(document.hidden||!navigator.mediaDevices?.getUserMedia)return this._drop('此页面无法启用摄像头，可使用本地视频。');
        const stream=await navigator.mediaDevices.getUserMedia({audio:false,
          video:{facingMode:'user',width:{ideal:720},height:{ideal:1280},aspectRatio:{ideal:9/16}}});
        if(seq!==this.rev){releaseStream(stream);return false}
        this.stream=stream;
        const track=(stream.getVideoTracks?.()||stream.getTracks())[0];
        if(!track||track.readyState==='ended')return this._drop('摄像头未连接。');
        track.addEventListener('ended',()=>{
          if(this.rev===seq)this._drop('摄像头已断开，可以重新开启。')
        },{once:true});
        v.srcObject=stream
      }
      try{await v.play()}
      catch(e){
        if(seq!==this.rev)return false;
        if(!f||e.name!=='NotAllowedError'||v.muted)throw e;
        v.muted=true;this.clip.stop();await v.play()
      }
      if(seq!==this.rev)return false;
      if(f&&!v.videoWidth&&v.readyState>=1)return this._drop('没有找到视频轨道，请换一段视频。');
      this.mode=f?'video':'camera';this.busy=false;
      v.onerror=()=>{if(this.rev===seq)this._drop('画面加载失败，请重新选择。')};
      // A media clock may advance while the last decoded image is frozen.
      // Count actual presented frames where supported, not render callbacks.
      if(v.requestVideoFrameCallback){
        this.videoFrame=0;
        const fresh=()=>{
          if(this.rev!==seq)return;
          this.videoFrame++;
          this.frameCallback=v.requestVideoFrameCallback(fresh)
        };
        this.frameCallback=v.requestVideoFrameCallback(fresh)
      }
      this._startTracker();
      return true
    }catch(e){
      if(this.rev!==seq)return false;
      if(f)return this._drop('无法播放该视频，请尝试其他视频文件。');
      return this._drop(({NotAllowedError:'未获摄像头权限，可选择本地视频。',NotFoundError:'没有找到摄像头，可选择本地视频。',NotReadableError:'摄像头可能正被占用，请稍后再试。'})[e.name]||'无法开启摄像头，可尝试本地视频。')
    }
  }
  _resume(){
    const rev=this.rev;
    this.video?.play().catch(()=>{if(this.rev===rev&&!this.paused)this._drop('无法恢复播放，请重新打开画面。')})
  }
  setPaused(value){
    const changed=this.paused!==!!value;
    this.paused=!!value;
    if(this.mode==='demo')return;
    if(changed&&this.session){this.session.invalidate();this._acceptPose(null)}
    if(this.paused)this.video.pause();else this._resume()
  }
  draw(c){
    const v=this.video;
    if(this.mode==='demo'||!v||v.readyState<2||!v.videoWidth||!v.videoHeight)return false;
    const k=Math.min(v.videoWidth/405,v.videoHeight/720);
    const w=405*k,h=720*k;
    c.save();
    try{
      if(this.mode==='camera'){c.translate(480,0);c.scale(-1,1)}
      c.drawImage(v,(v.videoWidth-w)/2,(v.videoHeight-h)/2,w,h,37.5,0,405,720);
      return true
    }catch{return false}finally{c.restore()}
  }
  _surfaceFrame(frame){
    try{
      const image=this._capture(frame);
      this.track.read(image.data);
      return this.track.gray
    }catch{return null} // Keep tracking landmarks if a pixel read was denied.
  }
  sampleSurface(frame,anchors){
    const p={...anchors};
    fitSurface(p,null,this._surfaceFrame(frame));
    return p
  }
  _capture(frame=null){
    if(!this.g)return null;
    const g=this.g;
    g.setTransform(1/3,0,0,1/3,0,0);
    if(frame)g.drawImage(frame,37.5,0,405,720);
    else if(!this.draw(g))return null;
    const raw=g.getImageData(0,0,160,240),data=raw.data;
    const pixels=new Uint32Array(data.buffer,data.byteOffset,data.length/4);
    // Ignore both crop seams as possible tracking features.
    for(let start=0;start<pixels.length;start+=160){
      pixels.fill(pixels[start+13],start,start+13);
      pixels.fill(pixels[start+146],start+147,start+160)
    }
    return raw
  }
  point(x,y){
    if(this.mode==='demo'||!Number.isFinite(x)||!Number.isFinite(y))return false;
    const cx=limit(x,51,429),cy=limit(y,58,614);
    if(this.session){
      if(this.rawPose&&this.quality>=.22){
        const p=this.rawPose;
        this.bias={x:limit((cx-p.cx)/p.rx,-.42,.42),y:limit((cy-p.cy)/p.ry+.14,-.42,.42)};
        this._acceptPose(null);this._acceptPose(p);return true
      }
      this._useLocal('手动定位 · 轻量跟随')
    }
    const rx=limit(this.goal?.rx||96,66,146),ry=rx*1.16;
    this.manual={cx,cy,rx,ry,lx:cx-rx*1.39,ly:cy+1.16*ry,sx:cx+rx*1.39,sy:cy+1.16*ry,roll:0,quality:1};
    this._measure();return !this.manual
  }
  _frameNumber(){return this.videoFrame??this.video.currentTime}
  _measure(){
    const v=this.video;
    if(v.currentTime+.04<this.frameTime&&!this.manual)this._reset();
    if(this.session&&this.trackerMode==='loading'&&this.clock>=this.session.warmUntil){
      this.trackerMode='local';this.trackerNote='轻量跟随 · 正在加载头肩模型'
    }
    if(this.session&&this.trackerMode!=='local'){
      this.frameTime=v.currentTime;this.session.sample();return
    }
    const frame=this._frameNumber();
    if(frame!==this.seenTime){this.seenTime=frame;this.seenAt=this.clock}
    else if(!this.manual&&this.clock-this.seenAt>.36){
      if(this.quality>0)this._acceptPose(null);
      return
    }
    if(!this.manual&&this.goal&&(this.clock-this.at<.039||frame===this.measuredFrame))return;
    const elapsed=limit(this.clock-this.at,.001,.16);
    this.sampleId++;
    this.at=this.clock;this.frameTime=v.currentTime;this.measuredFrame=frame;
    let img;
    try{img=this._capture()}catch{}
    if(!img){this._acceptPose(null);return}
    if(this.weakFor>.58)this.track.reset();
    const hint=this.manual;this.manual=null;
    const fresh=!this.track.pose;
    const p=this.track.step(img,fresh?0:this.track.last+elapsed,hint);
    if(this.track.points.filter(o=>!o.part).length<4||!poseKeys.every(key=>Number.isFinite(p[key])))p.quality=0;
    if(p.quality<.22){
      this.weakFor=(fresh?0:this.weakFor)+elapsed;
      // Hold the last credible bounds until a confident re-acquisition.
      this.goal={...(this.pose||fallback()),quality:0,leftQuality:0,rightQuality:0}
    }else{
      fitSurface(p,hint?null:this.goal,this.track.gray);
      this.weakFor=0;this.goal=p
    }
    if(!this.pose||hint)this.pose={...this.goal};
    this.quality=this.pose.quality=this.goal.quality;
    this.pose.leftQuality=this.goal.leftQuality;this.pose.rightQuality=this.goal.rightQuality
  }
  step(dt){
    dt=Number.isFinite(dt)?limit(dt,0,.15):1/60;
    this.clock+=dt;
    let level=0;
    if(!this.paused){
      if(this.mic)level=this.voice.read(dt);
      else if(this.clip.state==='on'){
        const s=this.clip.session;
        level=this.clip.read(dt);
        if(level>.002||this.video?.audioTracks?.length||this.video?.mozHasAudio||this.video?.webkitAudioDecodedByteCount>0)s.active=true
      }
    }
    this.level=limit(level,0,1);
    if(this.mode==='demo')return null;
    if(!this.paused||!this.pose)this._measure();
    if(!this.pose)return {...fallback(),sampleId:this.sampleId};
    const k=1-Math.exp(-dt*41);
    const quick=1-Math.exp(-dt*78);
    for(const key of poseKeys){
      const gain=this.goal.fastAxes?.includes(key)?quick:k;
      this.pose[key]+=(this.goal[key]-this.pose[key])*gain
    }
    if(this.goal.crown){
      this.pose.crown=this.goal.crown;
      // The measured profile belongs to the *target* head. Re-project
      // heights onto the currently drawn axes while moving, so the rain
      // cannot overshoot the crown as the pose catches up.
      if(this.goal.fastAxes?.some(k=>k==='cy'||k==='ry')){
        const offset=this.pose.cy-this.goal.cy;
        this.pose.crown=this.goal.crown.map((r,i)=>
          (r*this.goal.ry+offset/Math.sqrt(1-((i-8)/10)**2))/this.pose.ry)
      }
      this.pose.light=this.goal.light;this.pose.exposure=this.goal.exposure
    }
    return {...this.pose,sampleId:this.sampleId}
  }
}
})();
