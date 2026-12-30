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
 const N=156;
 const samples=Array.from({length:N},(_,i)=>{
   const v=i*2*PI/N-PI/2;
   const theta=v+.014*sin(8*v+.37)+.011*sin(17*v-.19)+.004*sin(27*v+.89)+.011*(drops[i].a-.5);
   const u=theta-PI/2-.16;
   const dist=Math.acos(clamp(cos(u),-1,1))/PI;
   const delay=.49*dist-.04*sin(u)+.012*sin(2*u);
   return {theta,dist,delay,seed:drops[i]}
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
   for(const b of labels)gap=min(gap,Math.hypot(x-b.x,y-b.y)-b.r*(1+abs(b.squash||0))-3);
   return gap
 }
 // A finite set of wet reflections. The bright edge and cooler shadow
 // taper independently into the falling bead, even over bright walls.
 const jets=new Map();
 function filament(light){
   const tone=Math.round(light*6);
   if(jets.has(tone))return jets.get(tone);
   const paper=document.createElement('canvas');paper.width=48;paper.height=120;
   const p=paper.getContext('2d'),wall=tone/6;
   p.scale(6,5);p.translate(4,0);
   const strip=(x,width,color,strength)=>{
     const g=p.createLinearGradient(0,0,0,24);
     for(const [u,alpha] of [[0,.82],[.13,1],[.56,.84],[.84,.55],[1,0]])
       g.addColorStop(u,'rgba('+color+','+alpha*strength+')');
     const w=width/2;
     p.fillStyle=g;p.beginPath();p.moveTo(x-w,0);
     p.bezierCurveTo(x-w*.56,6,x-w*.73,15,x*.47-w*.45,24);
     p.lineTo(x*.47+w*.45,24);
     p.bezierCurveTo(x+w*.73,15,x+w*.56,6,x+w,0);
     p.closePath();p.fill()
   };
   strip(.14,4.4,'132,213,248',.16);
   strip(.32,2.41,'51,82,120',.13+.78*wall);
   strip(-.18,1.86,'152,231,255',.78-.23*wall);
   strip(-.39,1.1,'251,255,255',1-.23*wall);
   jets.set(tone,paper);return paper
 }
 // The specular lip follows only a moving crest, never the outline.
 // Interpolate halfway between adjacent samples so it has no corners.
 // Missing samples (silence, labels, edges) split the path on both sides.
 const lips=Array.from({length:N},()=>({gain:0,x:0,y:0,light:0}));
 function drawLips(c,alpha){
   c.save();c.lineCap='round';
   for(let i=0;i<N;i++){
     const v=lips[i];if(v.gain<.028)continue;
     const prev=lips[(i+N-1)%N],next=lips[(i+1)%N];
     if(!prev.gain||!next.gain)continue;
     const a=alpha*v.gain*smooth(0,.14,max(prev.gain,next.gain));
     if(a<.018)continue;
     const x0=(prev.x+v.x)/2,y0=(prev.y+v.y)/2;
     const x1=(v.x+next.x)/2,y1=(v.y+next.y)/2;
     c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(v.x,v.y,x1,y1);
     // A blue-grey refracted edge on pale walls. On dark hair the same
     // tapered glint has a broad, very faint ice blue reflection.
     const w=.53+.93*v.gain;
     c.globalAlpha=a*(.27+.62*v.light);
     c.lineWidth=w+1.5;c.strokeStyle=v.light>.26?'#305382':'#7de3ff';c.stroke();
     c.globalAlpha=a*(1-.32*v.light);
     c.lineWidth=w;c.strokeStyle='#f6ffff';c.stroke()
   }
   c.restore()
 }
 function wave(c,p,g,k,a,r,wet,voice){
   const t=g.elapsed,q=g.q,hit=q.impact;
   if(!hit||(!wet&&!voice))return;
   const air=t-q.landedSec;
   if(!(air>.14))return;
   const cx=p.cx,cy=p.cy-7,base=c.globalAlpha;
   // Reserve space for the tips even when the camera is close. Favour
   // the visible side when the performer isn't centred in the crop.
   const width=space=>max(p.rx+12,min(p.rx+54,space-27));
   const left=width(cx-VIEW.left),right=width(VIEW.right-cx);
   const roof=crownRadius(p,0),up=roof+clamp(cy-roof-65,19,54),down=p.ry+59;
   const angle=Math.atan2((hit.y-cy)/down,(hit.x-cx)/(hit.x<cx?left:right));
   const offsetX=hit.x-(cx+(hit.x<cx?left:right)*cos(angle));
   const offsetY=hit.y-(cy+down*sin(angle));
   const scale=clamp(p.rx/111,.76,1.11);
   const tail=g.ensemble?1.05:.37;
   const live=voice?clamp(.70*r.level+.30*r.drive):0;
   if(!voice&&air>1.5+tail)return;
   c.save();c.lineCap='round';
   for(let i=0;i<N;i++){
     const s=samples[i],{theta,seed:d}=s;
     const lip=lips[i];lip.gain=0;
     // Travel around both sides of the head. Farther droplets arrive
     // later, even on a loud onset during the initial fall.
     const delta=Math.atan2(sin(theta-angle),cos(theta-angle)),f=abs(delta)/PI;
     const birth=.14+.155*f+.104*d.u,settle=.475+.446*f+.071*d.w;
     if(air<=birth)continue;
     const u=clamp((air-birth)/(settle-birth)),ease=1-(1-u)**1.78;
     const arc=angle+delta*ease+sin(PI*u)*.125*sin(d.a*6.28+air*3.7);
     const nx=cos(arc),ny=sin(arc);
     const time=air-settle,align=smooth(-.105,.105,time);
     const P=voice?pressure(r,t,s):null;
     const local=P?P.level:0,peak=P?P.peak:0;
     const power=clamp(.08*live+.92*local+.26*peak);
     const voiced=smooth(.045,.32,max(power,.68*peak));
     const crest=pulse(time+.106,.135,.164,.47);
     // A quiet splash briefly stretches into short wet strands. When the
     // local note recedes, the same strands pinch off into falling pearls.
     // Both release and attack use the propagation delay of THIS surface.
     const after=voice?max(heard(r,s.delay+.16),.98*heard(r,s.delay+.30),
                    .86*heard(r,s.delay+.44),.62*heard(r,s.delay+.58),.25*heard(r,s.delay+.71)):0;
     const wake=clamp(after*2.4);
     const back=voice?max(0,t-r.since-s.delay):0;
     const quietTime=wet?smooth(.12+.15*d.u,.53+.26*d.b+.15*tail,time):1;
     const echo=wet?1-smooth(.38+.29*d.a+tail*.30,1.06+.24*d.u+.44*tail,time):0;
     const drained=max(quietTime,smooth(.03,.29,back)*wake);
     const release=drained*(1-voiced);
     const driftAway=max(quietTime*smooth(.0,.74+.22*d.b,time),
                         smooth(.06,.77,back)*wake)*(1-voiced);
     const beads=max(echo,wake)*(1-voiced);
     const life=max(echo,wake,voiced);
     if(align>.999&&life<.008)continue;
     const slow=sin(3*arc-2.29*t+.68*sin(4*arc+1.08*t));
     const small=sin(7*arc+3.18*t+.61*slow);
     const offset=1.35*slow+.41*small;
     // A long swell and shorter capillary crests travel on top of the
     // measured pressure. Their energy is zero when the signal is quiet.
     const phase=7.8*(t-s.delay)+offset;
     const swell=sin(phase);
     const surface=sin(8*arc+phase+.54*sin(5*arc-1.34*t));
     const ridge=(.5+.5*cos(11*arc-1.3*phase+.74*small+.77*cos(4*arc+t)))**1.7;
     const glint=(.5+.5*cos(21*arc+phase+offset))**3;
     const group=clamp(.74*ridge+.17*glint+.09*(.5+.5*surface)+.53*peak);
     const room=nx<0?cx-VIEW.left:VIEW.right-cx,rx=nx<0?left:right;
     const ry=ny<0?up:down;
     const tight=smooth(.66,1,abs(nx))*clamp((rx+41-room)/30);
     const headroom=smooth(.68,1,-ny)*clamp((up+79-cy)/37);
     const narrow=max(tight,headroom);
     const retreat=10*(1-smooth(-.04,.55,time));
     const bend=P?P.bend:0;
     const push=power*(1+.43*(1-power));
     const run=1.95*slow+1.45*small+push*(7.9*swell+4.6*surface+6.3*ridge)+18.6*bend;
     // In a tight crop let the crest roll along the edge, rather than
     // cutting its tip off or reducing every stroke to the same length.
     const drift=(run>0?1-.53*narrow:1-.31*narrow)*run+3.1*crest-retreat;
     const across=power*(1.45*small+1.15*slow)+narrow*(5.9*bend+2.4*power*swell);
     const driftX=driftAway*(d.w-.5)*33;
     const fall=driftAway*driftAway*(11+39*d.z);
     const spread=sin(PI*ease)*(d.b-.43)*(79-28*f)+ease*(drift+
              (d.w-.5)*(2.2+3.6*power+14*release)+driftX);
     const x=cx+(rx+spread)*nx+(1-ease)*offsetX-ny*across*ease;
     const y=cy+(ry+spread)*ny+(1-ease)*offsetY-sin(PI*u)*(9+39*d.z)*(1-.66*f)+fall+nx*across*ease;
     const gap=gapAt(x,y,k.labels);
     const face=outside(p,x,y,2);
     const visible=smooth(0,7,gap)*face*smooth(0,.28,u);
     if(visible<.018)continue;
     const light=k.ink.at(x,y),opacity=base*a*visible;
     const elongate=smooth(.035,.32,group+.15*power+.06*d.b);
     const strand=align*max(voiced,echo*(1-release)*(.42+.33*crest));
     const current=clamp(.53*power+.62*peak+.20*group);
     const mixHeight=(.72+.52*d.a)*(.09+.91*smooth(.04,.47,d.z+.05*group));
     const height=scale*strand*(1.52+3.1*push+(.45+.55*elongate)*
             (group*(3.7*echo+13.9*push)+4.4*peak+2.5*glint+2.3*crest));
     const h=height*mixHeight;
     const direction=arc+.074*small+.064*slow+.062*surface+.085*(d.b-.45)
                  +.19*narrow*bend;
     const dx=cos(direction),dy=sin(direction);
     const inner=min(h*(.68+.29*d.b),gap-1,max(0,min(rx-p.rx,ry-(ny<0?roof:p.ry))+spread-4));
     const outer=min(h*(1.08+.20*d.w),gap-1);
     const tx=x+outer*dx,ty=y+outer*dy;
     // Use the coherent part of the wave, independent of individual
     // bead sizes. Sharp attacks draw a longer lip than a held vowel.
     if(voiced>.06&&time>.02&&gap>3){
       const rise=.52*ridge+.24*(.5+.5*surface)+.32*peak+.16*max(0,bend)+.14*(.5+.5*swell);
       const gain=voiced*visible*smooth(.03,.22,time)*smooth(.33,.84,rise)*(.39+.44*push)*smooth(4,15,gap);
       // Catch the reflection at the moving tips, outside the dark
       // refracted part of each jet. Remove uncorrelated droplet jitter.
       const lift=min(gap-2,height*1.14+3.8*push);
       const jitter=(d.w-.5)*(2.2+3.6*power);
       lip.x=x+lift*dx-jitter*nx;lip.y=y+lift*dy-jitter*ny;
       lip.light=light;lip.gain=gain
     }
     const alpha=opacity*clamp(.67+.32*current+.26*group+.15*glint+.12*voiced)*smooth(.5,2.25,outer);
     if(outer>.35&&alpha>.01){
       const width=.79+.43*current+.32*d.a+.17*voiced;
       c.save();c.globalAlpha=alpha;
       c.translate(tx,ty);c.rotate(direction+PI/2);
       c.drawImage(filament(light),-4*width,0,8*width,outer+inner);
       c.restore()
     }
     c.globalAlpha=base;
     const bead=mix(.92,clamp(beads*(.52+.64*release)+voiced*(.49+.41*group+.24*glint)),align);
     const radius=mix(.9+2.42*d.z**2,
        (1.07+1.66*d.z**2+.68*group+.41*peak)*(.91+.42*release),align);
     if(bead>.014&&gap>.8){
       const opacity=a*visible*bead*(.64+.36*d.b);
       const size=min(gap,radius*scale*mix(1,.56+.44*life,align));
       const px=mix(x,tx,align),py=mix(y,ty,align);
       liquid(c,px,py,size,opacity,light,direction+PI/2,1+.65*strand);
       if((d.z>.61||align<.92)&&!g.lean)
         reflection(c,px-.29*size,py-.48*size,.24+.18*size,opacity*(.58+.42*glint),d.h,0,light)
     }
     const flash=clamp(.5*crest+peak+.78*power*ridge+.33*glint*life);
     if(!g.lean&&ridge>.54&&voiced>.2&&d.z>.59){
       const flare=clamp((ridge-.54)*2.18)*voiced;
       glow(c,tx,ty,17,9,light>.56?'#6999c7':'#a3e5ff',a*visible*.29*flare,arc+PI/2)
     }
     if(d.z>.49&&flash>.11&&gap>3){
       const sparkle=flash*visible*a*clamp(.18+.83*life);
       if(!g.lean&&d.z>.81&&outer>4&&flash>.38){
         const reach=(2.3+7*d.w+5.7*peak)*strand;
         const px=tx+dx*reach,py=ty+dy*reach;
         const open=clear(p,px,py,k.labels,false);
         if(open>.06)liquid(c,px,py,.68+.69*d.w,sparkle*open,light)
       }
       waveGleam(c,tx,ty,(i*17)%288,sparkle,gap,light)
     }
   }
   if(voice)drawLips(c,base*a);
   c.restore()
 }
 function paint(c,p,g,labels=null,gain=1){
   const q=g.q,r=q.response||{};
   if(!tide.enabled()||!c.drawImage||typeof document==='undefined'||!p||p.sampleId!=null&&p.quality<.22||g.water?.previewSeconds!=null)return;
   const wet=!!(q.impact&&(g.tier>=5||g.ensemble));
   const voice=!!(g.audioAvailable&&r.heard&&(max(r.level,r.body,r.accent)>.018||g.elapsed-r.since<1.39));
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

