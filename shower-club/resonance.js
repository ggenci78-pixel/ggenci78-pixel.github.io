// A response is attached to the live input, never to a random animation cue.
// All positions are sampled by age, so pausing can't create extra particles.
const resonance=(()=>{
 const random=seeded(104307);
 const drops=Array.from({length:156},()=>({a:random(),b:random(),u:random(),w:random(),z:random(),h:floor(random()*5)}));
 const {glow,liquid,outside}=tide;
 const pulse=responses.envelope;
 function clear(p,x,y,labels,mist){
   const edge=min(x-VIEW.left,VIEW.right-x,y-41,605-y);
   if(edge<1)return 0;
   let a=outside(p,x,y,1)*smooth(0,9,edge);
   for(const b of labels) a*=smooth(b.r+1,b.r+12,Math.hypot(x-b.x,y-b.y));
   if(mist&&steamState.board){
     const board=steamState.board;
     const beyond=max(abs(y-board.center)-63*board.size,abs(x-240)-137*board.size);
     a*=smooth(-3,18,beyond)
   }
   return a
 }
 // A small touch point follows the measured pose. The spray itself
 // remains ballistic after launch. Neither appears on an automatic bounce.
 function contact(c,p,e,r,k,alpha){
   const age=r.time-e.at,hand=e.kind==='shoulder',s=e.dir;
   const amount=hand?r.raised:r.lean;
   const impulse=(.54+.46*e.power)*pulse(age+.028,.082,.13,.34);
   const light=alpha*max(impulse,smooth(.02,.68,amount)*.90);
   if(light<.015)return;
   const edge=new Side(p,s);
   const a=hand?edge.at(.70):edge.arc(.75+.54*amount,12);
   const x=clamp(a.x,VIEW.left+16,VIEW.right-16),y=a.y;
   const wall=k.ink.at(x,y);
   if(hand){
     // Narrow jets start on the lifted shoulder, break into three beads,
     // then stay suspended in proportion to the real lift until release.
     for(let j=0;j<3;j++){
       const off=age-.041*j;
       if(off<0)continue;
       const f=smooth(0,.19,off);
       const dx=[8,-13,24][j];
       const height=[61,35,19][j]*(.24+.81*amount);
       const px=x+s*dx*f,py=y-4-f*height-8*sin(PI*clamp(off/.31));
       const v=light*clear(p,px,py,k.labels,k.mist);
       if(v<.03)continue;
       const radius=[8.5,5.4,3.6][j]*smooth(0,.085,off)*(.80+.20*amount);
       if(radius<.35)continue;
       c.save();c.translate(px,py);c.globalAlpha*=v;
       giftLens(c,radius,true,sin(4*off+j));c.restore();
       reflection(c,px-.35*radius,py-.84*radius,1.03,v,4,j===0?2:0,wall)
     }
   }else{
     // A single bead stays on the lower temple. Its place along the hair
     // follows the actual head angle, even after the initial cascade ends.
     for(let j=0;j<5;j++){
       const d=drops[22+j],at=edge.arc(.54+.96*amount-.092*j,10+6*d.u);
       const gain=light*clear(p,at.x,at.y,k.labels,k.mist)*(j===0?1:.51);
       if(gain>.025)liquid(c,at.x,at.y,j===0?3.3+3.3*amount:.75+1.46*d.b,gain,wall)
     }
   }
   const v=light*clear(p,x,y,k.labels,k.mist);
   if(v>.01){
     glow(c,x,y,hand?49:31,hand?24:44,hand?'#b0f5ff':'#ffdebc',v*.46);
     reflection(c,x,y,1.17,v,hand?4:2,0,wall)
   }
 }
 // Several small spouts start on one shoulder. Their delayed launches and
 // parabolic arcs stay in world space even when the shoulder drops again.
 function lift(c,p,e,age,k,alpha,quiet){
   if(age<0||age>1.34)return;
   const s=e.dir,x=clamp(e.hit.x,VIEW.left+25,VIEW.right-25),y=e.hit.y;
   const wall=k.ink.at(x,y),base=alpha*(.53+.47*e.power)*pulse(age,.055,.19,.47);
   glow(c,x,y-9,58,29,'#95efff',base*.61,e.hit.angle);
   reflection(c,x,y-3,1.5,base,4,2,wall);
   // Once the regular bubble is gone a lift can still answer beside the
   // sleeve, below the autograph, without bringing back the wave.
   if(e.uncovered&&age<.65&&duetEnabled&&iridescentGlass){
     const u=age/.65,px=clamp(x+s*(6+13*u),VIEW.left+22,VIEW.right-22);
     const py=y-11-4*u*(1-u)*(61+32*e.power)-17*u;
     const a=alpha*pulse(age,.08,.38,.65)*clear(p,px,py,k.labels,k.mist);
     if(a>.01)paintReplyPearl(c,{x:px,y:py,r:13+5*sin(PI*u),phase:age,side:s,
       squash:.13*exp(-5*age)*cos(19*age),a},.35+.45*e.power,p.light)
   }
   // The launch and the crown of the spout are two different highlights.
   for(let j=0;j<(quiet?25:42);j++){
     const d=drops[j],big=j<3;
     const wait=big?.056*j:.17*d.u,life=(big?.89-.065*j:.45+.44*d.z)*(.77+.23*e.power);
     const f=(age-wait)/life;
     if(f<0||f>=1)continue;
     const speed=(big?1.07-.19*j:.34+.55*d.z)*(.46+.54*e.power);
     const reach=clamp(p.ry*1.52,145,218)*speed;
     const sx=(big?[9,-22,36][j]:(d.w-.47)*98);
     const px=x+s*(sx*f*1.55+(d.a-.55)*18+sin(f*PI)*9*(d.u-.4));
     const py=y-(4*reach*f*(1-f))+f*23;
     const a=alpha*pulse(f,.05,.55,1)*clear(p,px,py,k.labels,k.mist);
     if(a<.025)continue;
     const r=big?7.9-j*.96:.55+2.78*d.b**3;
     const vy=4*reach*(1-2*f);
     const angle=Math.atan2(sx*s*1.5,vy);
     const stretch=1+min(1.24,abs(vy)/560)*(.47+.58*d.z);
     liquid(c,px,py,r,a,k.ink.at(px,py),angle,stretch);
     if(big||d.b>.72){
       const spark=a*(.33+.67*pulse(f,.32,.49,.67));
       reflection(c,px-r*.4,py-r*.53,big?1.36:.66,spark,d.h,0,wall);
       if(j===0){
         glow(c,px,py,25,24,'#a3e8ff',spark*.41);
         reflection(c,px,py,1.12,spark,4,2,wall)
       }
     }
   }
 }
 // A glint gathers at the crown and cascades down only the tipped side.
 // No continuous path or stroke is drawn between the moving pearls.
 function tilt(c,p,e,age,k,alpha,quiet,hold){
   if(age<0||age>1.32&&hold<.04)return;
   const dir=e.dir,side=new Side(p,dir);
   const end=side.at(.50),station=clamp(end.x,VIEW.left+17,VIEW.right-17);
   const chord=clamp((station-p.cx)*dir,p.rx+10,p.rx+55);
   const top=max(55,p.cy-crownRadius(p,0)-26);
   const peak=alpha*(.56+.44*e.power)*pulse(age,.03,.38,.78);
   const x=clamp(p.cx+dir*chord,VIEW.left+20,VIEW.right-20);
   const wall=k.ink.at(x,p.cy);
   glow(c,x,p.cy,53,142,'#a5daff',.22*peak+.09*alpha*hold,-.14*dir);
   for(let j=0;j<(quiet?19:32);j++){
     const d=drops[j+14],big=j<2;
     const delay=big?j*.062:.021+d.u*.207;
     const u=(age-delay)/(.75-.17*e.power+(big?0:.16*d.z));
     if(u<0||u>=1)continue;
     const t=clamp(u),ang=(.035+1.585*smooth(-.09,.78,t));
     const reach=(big?1:1+.25*(d.b-.53));
     const R=chord*reach;
     // Use the shoulder as the last control point, with a soft lateral fan.
     const f=smooth(.64,1,t);
     const xx=clamp(p.cx+dir*sin(ang)*R,VIEW.left+13,VIEW.right-13);
     const px=mix(xx,station,f)+(big?0:(d.a-.5)*34);
     const py=mix(p.cy-(p.cy-top)*cos(ang)*reach,end.y,f)+(big?0:(d.w-.5)*20);
     const a=alpha*pulse(t,.08,.78,1)*clear(p,px,py,k.labels,k.mist);
     if(a<.01)continue;
     const r=big?(9.65-j*2.2)*(.68+.32*e.power):.55+d.a*d.a*2.3;
     liquid(c,px,py,r,a,k.ink.at(px,py));
     if(big||d.a>.48)reflection(c,px-.46*r,py-.55*r,big?1.47:.66,a,d.h,0,k.ink.at(px,py));
     if(j===0){
       c.save();c.globalAlpha*=a*.94;c.translate(px,py);giftLens(c,r*1.16,true,sin(7*t));c.restore();
       glow(c,px,py,41,32,'#bcedff',a*.51);
       reflection(c,px,py,1.28,a,4,2,k.ink.at(px,py))
     }
   }
   const settle=alpha*(.49+.39*e.power)*pulse(age-.47+.09*e.power,.13,.25,.55);
   for(let i=0;i<7&&settle>.01;i++){
     const d=drops[i+84],pt=side.at(.03+.93*d.u,2+10*d.w);
     const a=settle*(.1+.9*(.5+.5*cos(age*11+14*d.a))**3)*clear(p,pt.x,pt.y,k.labels,k.mist);
     reflection(c,pt.x,pt.y,.63+.9*d.b,a,d.h,i%7===1?2:0,wall)
   }
 }
 function sing(c,p,g,k,a){
   const r=g.q.response,level=r.level,energy=r.drive,accent=r.accent;
   if(!r.heard||max(level,r.body,accent)<.023)return;
   const sec=g.elapsed;
   const drive=clamp(.39*level+.61*energy+.17*accent);
   const extent=clamp(.42*level+.49*energy+.09*r.body);
   const yc=p.cy-5;
   c.save();
   for(const s of [-1,1]){
     const edge=s<0?VIEW.left:VIEW.right;
     glow(c,edge,yc-24,112,209,s<0?'#9ceaff':'#e2b7ff',a*(.26*level+.24*accent));
     const sleeve=new Side(p,s),pin=sleeve.at(.53);
     glow(c,pin.x,pin.y,76,33,'#b8eaff',a*drive*.44);
     // Light returns along the sleeve on each measured onset.
     for(let j=0;j<10;j++){
       const d=drops[j+(s<0?36:58)];
       const angle=PI*(.07+.43*d.u);
       const pos=j<9?sleeve.at(d.u,3+(7+12*extent)*d.w):sleeve.arc(angle,3+7*d.u);
       let flash=0;
       for(const beat of r.beats){
         flash=max(flash,beat.value*pulse(sec-beat.at-.25*d.u,.07,.09,.32))
       }
       const alpha=clamp(a*(.19*level+1.16*flash))*clear(p,pos.x,pos.y,k.labels,k.mist);
       if(alpha>.015)reflection(c,pos.x,pos.y,.55+.73*d.a,alpha,d.h,j%7?0:2,k.ink.at(pos.x,pos.y))
     }
   }
   c.restore()
 }
 // A continuous surface, parametrised by travel time along the two banks.
 // Every onset launches a crest, a hollow, then a smaller reflected lip.
 // The source is off centre. Both paths meet continuously near the crown.
 const N=312;
 const samples=Array.from({length:N},(_,i)=>{
   const theta=i*2*PI/N-PI/2,nx=cos(theta),ny=sin(theta);
   const u=theta-PI/2-.16;
   const dist=Math.acos(clamp(cos(u),-1,1))/PI;
   const delay=.6*dist-.046*sin(u)+.011*sin(2*u);
   return {theta,nx,ny,dist,delay,seed:drops[i>>1]}
 });
 function heard(r,delay){
   const n=r.recent.length;if(!n)return 0;
   const x=n-1+clamp(1-r.release*30)-delay*30;
   if(x<=-1)return 0;
   if(x>=n-1)return r.recent[n-1];
   const i=floor(x);
   return mix(r.recent[i]||0,r.recent[i+1],x-i)
 }
 function pressure(r,t,s){
   const {dist,delay}=s;
   // Broadening and damping with propagation. Interpolate the 30 Hz
   // amplitude history as well as the attacks, so a swell travels too.
   const level=.55*heard(r,delay)+.29*heard(r,delay+.034)+.16*heard(r,delay+.079);
   const change=level-heard(r,delay+.13);
   let front=0,returning=0;
   for(const b of r.beats){
     const dt=(t-b.at-delay)/(1+.33*dist);
     if(dt<=0||dt>.46)continue;
     const energy=b.value*(1-.24*dist);
     front+=energy*pulse(dt,.073,.077,.153);
     returning+=energy*(.54*pulse(dt-.076,.075,.084,.171)
                         -.31*pulse(dt-.171,.082,.087,.198)
                         +.095*pulse(dt-.27,.073,.076,.19))
   }
   const peak=clamp(front+.48*max(0,change));
   return {level,peak,bend:Math.tanh(1.34*(front-returning)+.73*change)}
 }
 function gapAt(x,y,labels){
   let gap=min(x-VIEW.left-1,VIEW.right-x-1,y-43,596-y);
   for(const b of labels)gap=min(gap,Math.hypot(x-b.x,y-b.y)-b.r*.97);
   return gap
 }
 // Draw tangential lines of reflected light on a meniscus. Each pass
 // groups adjacent segments by exposure to avoid 300 gradients per frame.
 function rim(c,points,base,wall,lean){
   const m=points.length;
   const bands=Array.from({length:14},()=>new Path2D());
   const facets=lean?null:Array.from({length:4},()=>new Path2D());
   for(let i=0;i<m;i++){
     const b=points[i],next=points[(i+1)%m];
     if(min(b.a,next.a)<.015)continue;
     const a=min(b.a,next.a);
     if(facets){
       // Only the small lenses at turning slopes catch a tint. A crest
       // opens these slivers, the following trough drains them again.
       const n=Math.round(4*clamp(a*(b.rim-.17)*1.29));
       if(n){
         const v=facets[n-1];
         v.moveTo(b.x,b.y);v.lineTo(next.x,next.y);v.lineTo(next.x2,next.y2);
         v.lineTo(b.x2,b.y2);v.closePath()
       }
     }
     const line=(start,slots,v,x,y,X,Y)=>{
       const j=Math.round(clamp(v)*slots);
       if(!j)return;
       const path=bands[start+j-1];
       path.moveTo(x,y);path.lineTo(X,Y)
     };
     line(0,8,a*(.85+.15*b.fleck),b.x,b.y,next.x,next.y);
     line(8,3,a*.86*b.rim**2,b.x2,b.y2,next.x2,next.y2);
     line(11,3,a*b.flare*.89,b.x3,b.y3,next.x3,next.y3)
   }
   if(facets){
     const tint=c.createLinearGradient(VIEW.left,40,VIEW.right,530);
     tint.addColorStop(0,'#ffefd5');tint.addColorStop(.33,'#9fe9ff');
     tint.addColorStop(.56,'#f4fbff');tint.addColorStop(1,'#ddc7ff');
     for(let i=0;i<4;i++){
       c.globalAlpha=base*(i+1)*.054;c.fillStyle=tint;c.fill(facets[i])
     }
   }
   c.lineCap=c.lineJoin='round';
   for(let j=0;j<bands.length;j++){
     const pass=j<8?0:j<11?1:2;
     const gain=pass===0?(j+1)/8:pass===1?(j-7)/3:(j-10)/3;
     const path=bands[j],opacity=base*gain;
     if(pass===0){
       // A broad, feathered penumbra, with a tiny displaced reflection.
       // The dark side of the lens belongs on the wall, not on the hair.
       c.save();c.translate(.62,.95);
       c.strokeStyle=wall.light>.32?'#365583':'#b3deff';
       c.globalAlpha=opacity*.046;c.lineWidth=12;c.stroke(path);
       c.globalAlpha=opacity*.08;c.lineWidth=6;c.stroke(path);
       c.globalAlpha=opacity*(wall.light>.32?.23:.10);c.lineWidth=2.7;c.stroke(path);
       c.restore()
     }
     c.globalAlpha=opacity*(pass===1?.56:pass===0?.86:.96);
     c.lineWidth=pass===0?.68+.43*gain:pass===1?.45+.37*gain:.55+.78*gain;
     c.strokeStyle=pass===1?'#cbf5ff':pass===2?'#fffdfa':'#f6fdff';
     c.stroke(path)
   }
   c.globalAlpha=base
 }
 function wave(c,p,g,k,a,r,wet,voice){
   const q=g.q,t=g.elapsed,age=q.sent?t-q.releasedSec:0;
   const air=wet?t-q.landedSec:-1,hit=q.impact;
   const end=wet?(g.canSign?1:1-smooth(.55,1.10,age)):0;
   const arrival=wet&&air>.16&&end>.005;
   if(!arrival&&!voice)return;
   const cx=p.cx,cy=p.cy-5,wall=k.ink;
   const roof=crownRadius(p,0),margin=clamp((cy-roof)*.18,12,32);
   const up=roof+margin,down=p.ry+48;
   const left=max(p.rx+15,min(p.rx+39,cx-VIEW.left-23));
   const right=max(p.rx+15,min(p.rx+39,VIEW.right-cx-23));
   const angle=hit?Math.atan2((hit.y-cy)/down,(hit.x-cx)/(hit.x<cx?left:right)):0;
   const offsetX=hit?hit.x-(cx+(hit.x<cx?left:right)*cos(angle)):0;
   const offsetY=hit?hit.y-(cy+down*sin(angle)):0;
   const gain=voice?max(smooth(.02,.24,max(r.level,r.body*.86,r.accent*.6)),
       .75*(1-smooth(.46,.86,t-r.since))):0;
   const base=c.globalAlpha,points=[];
   c.save();
   for(let i=0;i<N;i++){
     const s=samples[i],{theta,nx,ny,seed:d}=s;
     const rx=nx<0?left:right;
     const ry=ny<0?mix(up,crownRadius(p,nx)+margin,.45):down;
     const delta=Math.atan2(sin(theta-angle),cos(theta-angle)),f=abs(delta)/PI;
     const birth=.196+.14*f+.114*d.u;
     const settle=.590+.435*f+.115*d.w;
     const v=arrival?clamp((air-birth)/(settle-birth)):0;
     const joined=arrival?smooth(.38+.41*f,.65+.43*f,air)*end:0;
     const swell=arrival?pulse(air-.41-.38*f,.21,.245,.65):0;
     const P=voice?pressure(r,t,s):null;
     const local=P?P.level:0,peak=P?P.peak:0;
     const room=nx<0?cx-VIEW.left:VIEW.right-cx;
     const damp=1-.52*smooth(.66,1,abs(nx))*clamp((rx+36-room)/29);
     // Low undulations give the leading edge curvature. The only sharp
     // waves come from measured pressure changes or the gift's impact.
     const tideTime=5.1*(t-s.delay);
     const slow=sin(3*theta-1.66*t+.54*sin(2*theta+1.23*t));
     const small=sin(5*theta+2.22*t+.46*cos(3*theta-1.76*t));
     const capillary=sin(13*theta+.75*small+4.3*t+1.22*slow);
     const glass=.73*slow+.23*small+.04*capillary;
     const travel=sin(tideTime+.47*slow);
     const drift=damp*(5.6*glass+2.6*sin(2*theta+.74*t)+5.2*swell+local*(1.5+3.9*travel+1.55*glass)+12.7*(P?P.bend:0));
     const x=cx+(rx+drift)*nx,y=cy+(ry+drift)*ny;
     if(!(i&3)&&v>0&&v<1){
       const ease=1-(1-v)**1.73;
       const arc=angle+delta*ease+sin(PI*v)*.09*(d.u-.46);
       const spread=sin(PI*ease)*(d.a-.42)*(81-32*f)+ease*drift;
       const px=cx+((cos(arc)<0?left:right)+spread)*cos(arc)+offsetX*(1-ease);
       const py=cy+((sin(arc)<0?up:down)+spread)*sin(arc)+offsetY*(1-ease)
          -sin(PI*v)*(7+29*d.w)*(1-.67*f);
       const opacity=a*end*pulse(v,.22,.58,1)*clear(p,px,py,k.labels,false);
       if(opacity>.025){
         liquid(c,px,py,(.7+2.67*d.w**2)*(1-.39*ease),opacity,wall.at(px,py),arc,1+.34*ease);
         if(d.u>.77)reflection(c,px,py,.49+d.a*.25,opacity*.74,d.h,0,wall.at(px,py))
       }
     }
     const gap=gapAt(x,y,k.labels);
     const vis=smooth(.1,7.4,gap)*outside(p,x,y,1);
     // Light rakes across the two flanks at different times. At rest
     // the return from the shoulder loses its highlights as it recedes.
     const flank=smooth(.18,.51,abs(nx)+.052*small);
     const after=joined*(.61+.37*(1-smooth(1.68,2.76,air)));
     const show=max(gain,after)*vis;
     // A changing angle of incidence produces broad dim arcs, narrow
     // silver caustics and isolated glints, all attached to the same crest.
     const flash=.5+.5*cos(4*theta+.69*small+.63*slow-2.42*t+.08*capillary);
     const fleck=clamp(.17+.72*flash+.1*capillary+.47*peak);
     const lens=clamp(.38*flash**3+.12*local+.71*peak+.21*swell+.055*small);
     const depth=min(max(0,gap*.82),1.22+1.77*lens+1.45*flash**2+3.66*peak+1.24*local);
     const lip=depth*(.63+.16*small+.09*capillary);
     const flare=clamp(.26*flash**6+.72*peak+.17*swell+.06*capillary);
     // Leave open water at the nape and crown. Only an arriving peak
     // can briefly carry a glint through those two penumbras.
     const incidence=clamp(.31+.36*flash**3+.47*peak+.07*local+.12*swell+.05*small);
     const arcLight=incidence*clamp(flank+.7*peak+.17*swell);
     points.push({x,y,x2:x-depth*nx,y2:y-depth*ny,x3:x+lip*nx,y3:y+lip*ny,
       a:show*clamp(arcLight),fleck,rim:lens,flare,peak,swell})
   }
   rim(c,points,base*a,wall,g.lean);
   for(let i=0;i<N;i+=2){
     const b=points[i],{seed:d,nx,ny,theta}=samples[i];
     if(b.a<.02)continue;
     const wetTip=a*b.a*clamp(.86*b.flare+.91*b.peak+.32*b.swell);
     if(wetTip<.072||d.z<(g.lean?.83:.65))continue;
     if(!g.lean&&d.u>.44&&b.rim>.48){
       const bead=a*b.a*b.rim,backX=b.x*.61+b.x2*.39,backY=b.y*.61+b.y2*.39;
       liquid(c,backX,backY,.59+1.41*d.u*bead,bead,wall.at(backX,backY))
     }
     const rise=(.75+3.6*d.w+6*b.peak)*(.1+.9*d.a);
     const x=b.x3+nx*rise,y=b.y3+ny*rise;
     const spark=wetTip*clear(p,x,y,k.labels,false);
     if(spark<.03)continue;
     if(d.z>.94&&b.peak>.17){
       glow(c,b.x,b.y,25,10,ny<0?'#a6ebff':'#ffdace',spark*.62,theta+PI/2);
       reflection(c,b.x3,b.y3,.72+spark*.52,spark,d.h,2,wall.at(b.x3,b.y3))
     }
     liquid(c,x,y,.42+(1.46*d.b+.68*b.peak)*spark,spark,wall.at(x,y));
     if(d.u>.52)reflection(c,x,y,.43+.4*spark,spark,d.h,0,wall.at(x,y))
   }
   c.restore()
 }
 function paint(c,p,g,labels=null,gain=1){
   const q=g.q,r=q.response||{};
   if(!tide.enabled()||!c.drawImage||typeof document==='undefined'||!p||p.sampleId!=null&&p.quality<.22||g.water?.previewSeconds!=null)return;
   const wet=!!(q.impact&&(g.tier>=5||g.ensemble));
   const voice=!!(g.audioAvailable&&r.heard&&(max(r.level,r.body,r.accent)>.018||g.elapsed-r.since<.88));
   if(!r.move&&!wet&&!voice)return;
   const end=gain*(q.sent?smooth(0,.48,g.finishDuration-q.age):1);
   if(end<.005)return;
   const current=labels||((q.sent&&g.elapsed-q.releasedSec>.61)?[]:r.labels||[]);
   const k={ink:waterInk(c,p),labels:current,mist:g.mist};
   c.save();
   const perimeter=end*g.rippleGain;
   if(perimeter>.002){
     if(voice)sing(c,p,g,k,perimeter);
     if(wet||voice)wave(c,p,g,k,perimeter,r,wet,voice)
   }
   if(r.move)contact(c,p,r.move,r,k,end);
   if(r.tilt)tilt(c,p,r.tilt,g.elapsed-r.tilt.at,k,end,g.lean,r.lean||0);
   if(r.shoulder)lift(c,p,r.shoulder,g.elapsed-r.shoulder.at,k,end,g.lean);
   c.restore()
 }
 return {paint}
})();

