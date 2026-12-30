// Secondary light on the same stage and clock as the falling gift.
// No frame accumulation: a scrub, the three screens and a paused frame
// all sample the exact same splash and echo.
let tideEnabled=true;
const tide=(()=>{
 const enabled=()=>tideEnabled&&warmRoom&&iridescentGlass&&sparkleEnabled&&naturalGleam;
 const rnd=seeded(7134901);
 const dust=Array.from({length:166},()=>({
   u:rnd(),v:rnd(),w:rnd(),d:rnd(),e:rnd(),z:rnd(),phi:rnd()*2*PI,h:floor(5*rnd())
 }));
 const discs=new Map();
 function glow(c,x,y,rx,ry,tone,opacity,theta=0){
   if(opacity<.006||rx<.3||ry<.3)return;
   let sheet=discs.get(tone);
   if(!sheet){
     sheet=document.createElement('canvas');sheet.width=sheet.height=160;
     const a=sheet.getContext('2d'),s=a.createRadialGradient(80,80,0,80,80,80);
     for(const [t,k] of [[0,'ff'],[.17,'c0'],[.42,'63'],[.72,'19'],[1,'00']])s.addColorStop(t,tone+k);
     a.fillStyle=s;a.fillRect(0,0,160,160);discs.set(tone,sheet)
   }
   c.save();c.globalAlpha*=clamp(opacity);c.translate(x,y);if(theta)c.rotate(theta);
   c.drawImage(sheet,-rx,-ry,2*rx,2*ry);c.restore()
 }
 const energy=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
 const daylight=p=>p.light?max(...p.light):0;
 const outside=(p,x,y,margin=0)=>{
   const u=(x-p.cx)/(p.rx+margin),v=(y-p.cy)/((y<p.cy?crownRadius(p,u):p.ry)+margin);
   return smooth(.96,1.1,Math.hypot(u,v))
 };
 // The central field stays untouched. Reflected color only grazes the room
 // where a wave reaches the edge of the camera, bright or dark.
 function room(c,p,t,impact,echo,gain,wall,side){
   const start=energy(t,-.08,.28,.43,1.36),hit=energy(impact,-.14,.12,.23,.77);
   const rise=energy(echo,-.15,.18,.41,.92),strength=(.29+.82*start+.78*hit+.86*rise)*gain;
   const x=side<0?VIEW.left:VIEW.right,y=clamp(p.cy+p.ry,336,558);
   const base=c.globalAlpha;
   c.globalAlpha=base*clamp(strength);
   const vignette=c.createRadialGradient(p.cx,p.cy,0,p.cx,p.cy,458);
   vignette.addColorStop(0,'#17243c00');vignette.addColorStop(.35,'#15183100');
   vignette.addColorStop(.65,wall>.5?'#39366333':'#2114392f');
   vignette.addColorStop(1,wall>.5?'#30377570':'#130e2860');
   c.fillStyle=vignette;c.fillRect(37.5,0,405,720);
   glow(c,480-x,86,169,218,'#74c9ff',.38+.22*start,-.8*side);
   glow(c,x,177,148,296,'#ffb5bf',.26+.15*rise,.24*side);
   glow(c,x,y+37,162,144,'#6cbeff',.13+.33*hit);
   glow(c,480-x,y+76,180,248,'#bc96ff',.22+.2*rise,.37*side);
   c.globalAlpha=base
 }
 // Spread a small volume of water on the tangent of the sleeve. The
 // crown is a continuous density field for the first 1/4 second only.
 // A falling neck breaks into droplets when surface tension takes over.
 const rand=seeded(904719);
 const fingers=Array.from({length:19},(_,i)=>{
   const dir=i<6?-1:1,depth=rand(),fan=(i*.618+.21*rand())%1;
   const speed=177+253*rand();
   return {vx:dir*(58+speed*fan),vy:-(114+speed*(.39+.43*rand())*(1-.66*fan)),
     delay:rand()*.062,z:depth,bend:rand()*2-1,weight:rand(),w:rand(),life:.38+.39*rand(),split:.115+rand()*.105}
 });
 const spray=Array.from({length:168},(_,i)=>{
   const d=fingers[i%fingers.length],r=rand(),s=.52+.94*rand();
   return {delay:d.delay+.093*rand(),vx:d.vx*s+102*(rand()-.49),
    vy:d.vy*s-124*rand(),z:rand(),life:.39+.64*rand(),radius:.39+3.29*r**4,
    phase:rand()*6.28,drag:.23+rand()*.84,depth:rand(),flash:rand(),h:floor(rand()*5)}
 });
 let crown;
 function surface(c,x,y,side,t,wall,alpha,slope){
   if(t<0||t>.395||alpha<.008)return;
   if(!crown){
     const W=418,H=252,canvas=document.createElement('canvas');
     canvas.width=W;canvas.height=H;
     const ctx=canvas.getContext('2d');
     crown={ctx,W,H,canvas,img:ctx.createImageData(W,H),field:new Float32Array(W*H)}
   }
   const {W,H,canvas,img,field,ctx}=crown;
   field.fill(0);img.data.fill(0);
   const s=1.75,ox=156,oy=184;
   function add(px,py,r,strength){
     if(r<.34||strength<.02)return;
     const u=ox+px*s,v=oy+py*s,R=r*s*1.65,inv=1/(R*R);
     const left=max(1,floor(u-R)),right=min(W-2,floor(u+R));
     const lo=max(1,floor(v-R)),hi=min(H-2,floor(v+R));
     for(let j=lo;j<=hi;j++){
       const yy=1-(v-j)**2*inv;
       for(let i=left;i<=right;i++){
         const k=yy-(u-i)**2*inv;
         if(k>0)field[j*W+i]+=strength*k*k*k
       }
     }
   }
   // Short connected roots flow along the inclined surface, while each
   // tip detaches at a different speed. No connection across the chest.
   const wet=energy(t,-.012,.046,.15,.319),spread=40*(1-exp(-19*t));
   for(let i=-17;i<=17;i++){
     const f=i/17,px=f*spread;
     add(px,1+1.3*sin(13*f-12*t)+slope*px,2.8+3.1*(1-abs(f)),.62*wet)
   }
   for(const d of fingers){
     const time=t-d.delay;
     if(time<=0)continue;
     const k=1-smooth(d.split,d.split+.15,time);
     const height=time*(d.vy+501*time);
     const extent=3*d.bend+d.vx*time;
     const w=(.86+d.w+.22*d.weight)*smooth(-.01,.035,time);
     for(let i=0;i<=30;i++){
       const u=i/30;
       const a=clamp(1.1-u*1.28);
       const attach=1-smooth(d.split*(1.32-.53*u),d.split+.102+.027*d.z,time);
       const tip=smooth(.89,.995,u)*(1-smooth(.144,.28,time));
       const radius=w*((1.33+4.65*a*a)*attach+1.25*tip);
       const px=extent*(.42*u+.58*u*u)+d.bend*(3+5*d.z)*sin(PI*u)+d.vx*.025*(1-u);
       const py=(height-6*d.z)*u+sin(PI*u)*(2-11*d.z)+slope*(1-u)*px;
       add(px,py,radius*(.96+.17*sin(13*u+12*d.z)),(.27+.51*d.z)*(.54+.46*k))
     }
   }
   // Normals of the thin water meniscus give a narrow silver rim, a
   // displaced cool shadow on light walls and broken hot speculars.
   const rgba=img.data;
   for(let i=W+1;i<field.length-W-1;i++){
     const v=field[i];if(v<.084)continue;
     const dx=field[i-1]-field[i+1],dy=field[i-W]-field[i+W];
     const h=1/sqrt(dx*dx+dy*dy+.075*v+.001);
     const nx=dx*h,ny=dy*h;
     const caustic=clamp(-.47*nx-.88*ny),rim=nx*nx+ny*ny;
     const highlight=clamp(.89*caustic**5+.48*rim**4+.56*max(0,.78*nx+.62*ny)**8);
     const focus=.5+.5*cos(3.4*Math.log1p(v)+2.7*ny+1.7*nx+21*t);
     const sheen=clamp(highlight+.26*focus*rim);
     rgba[4*i]=62-25*wall+200*sheen;
     rgba[4*i+1]=137-50*wall+159*sheen;
     rgba[4*i+2]=177-28*wall+160*sheen;
     rgba[4*i+3]=255*smooth(.084,.32,v)*clamp(.12+.19*wall+.13*focus+.49*sheen+.12*rim)
   }
   ctx.putImageData(img,0,0);
   c.save();c.translate(x,y);c.scale(-side,1);c.globalAlpha*=alpha*(1-smooth(.23,.39,t));
   c.drawImage(canvas,-ox/s,-oy/s,W/s,H/s);c.restore()
 }
 // A drop is optically dense on the far side with two unequal pin lights.
 // Cache a very small number of material samples, never the camera frame.
 const drops=new Map();
 function liquid(c,x,y,r,alpha,wall,angle=0,stretch=1){
   if(r<.22||alpha<.028||x<33-r||x>447+r)return;
   const key=wall>.46?1:0;
   let lens=drops.get(key);
   if(!lens){
     lens=document.createElement('canvas');lens.width=lens.height=64;
     const p=lens.getContext('2d');
     p.translate(32,32);p.beginPath();p.arc(0,0,27,0,2*PI);
     const f=p.createRadialGradient(-4,-8,0,0,0,28);
     for(const [at,cold,hot] of [[0,'#8eb1e235','#50659637'],[.43,'#9fddfd42','#647ab076'],[.62,'#466ebe77','#384f80a3'],[.82,'#c7f2ffb8','#a9dcf6ed'],[.93,'#eafcffff','#526e9fe1'],[1,'#5282a877','#495581a8']])f.addColorStop(at,key?hot:cold);
     p.fillStyle=f;p.fill();
     p.beginPath();p.ellipse(-10,-14,11,6,-.68,0,PI*2);
     p.fillStyle='white';p.fill();p.beginPath();p.arc(6,-18,2.9,0,2*PI);p.fill();
     p.beginPath();p.arc(0,0,20,.34,1.62);p.lineCap='round';p.lineWidth=5;
     p.strokeStyle='#fffdecee';p.stroke();drops.set(key,lens)
   }
   const size=r*1.21;
   c.save();c.globalAlpha*=clamp(alpha);c.translate(x,y);
   if(stretch>1.08){
     c.rotate(angle);c.scale(1/sqrt(stretch),stretch);c.rotate(-angle)
   }
   c.drawImage(lens,-size,-size,2*size,2*size);c.restore()
 }
 // Analytic ballistic motion with air resistance. Flight time is in
 // seconds from the measured landing, independent of playback frame rate.
 function projectile(d,time){
   const f=(1-exp(-d.drag*time))/d.drag;
   return {x:d.vx*f,y:d.vy*f+944*(time-f)/d.drag,
      vx:d.vx*(1-d.drag*f),vy:d.vy*(1-d.drag*f)+944*f}
 }
 function impact(c,p,hit,age,a,wall,lean){
   if(age<0||age>1.47||a<.01)return;
   // Brief time stretch at the rebound lets the fine rim and separated
   // tips read at 30 fps. The rest of the gift keeps its own audio clock.
   const t=age*(.646+.145*age);
   const {x,y,side:s}=hit,flash=energy(t,-.01,.06,.083,.251);
   glow(c,x,y,87,40,'#a1deff',flash*.59*a,hit.angle);
   glow(c,x,y,42,23,'#fff6d2',flash*.67*a,hit.angle);
   surface(c,x,y,s,t,wall,a,-s*Math.tan(hit.angle));
   reflection(c,x,y,1.22,flash*a,4,2,wall);
   for(let i=0;i<fingers.length;i++){
     const d=fingers[i],v=t-d.delay;
     if(v<0||v>d.life)continue;
     const speedY=d.vy+1002*v;
     const px=x-s*(3*d.bend+v*d.vx),py=y-6*d.z+v*(d.vy+501*v);
     const power=a*outside(p,px,py,-8)*energy(v,.015,.119,d.life*.52,d.life);
     // A separated tip leaves a short procession of much smaller drops.
     // Each follows a slightly different launch speed and arc.
     if(power>.04&&d.w>.28){
       for(let j=1;j<=3;j++){
         const u=v-j*(.009+.009*d.z);
         if(u<0)continue;
         const bx=x-s*(3*d.bend+u*d.vx*(1-j*.045))+1.27*j*d.bend;
         const by=y-6*d.z+u*(d.vy*(1-j*.032)+501*u);
         const f=power*energy(v,d.split*.58,d.split+.045,.29,.51);
         liquid(c,bx,by,(1.8+d.z)*(.99-.19*j),f,wall,Math.atan2(s*d.vx,speedY),1.26);
         reflection(c,bx,by,.32,f*.61,4,0,wall)
       }
     }
     liquid(c,px,py,(1.36+2.47*d.w)*(1-.34*v),power,wall,Math.atan2(s*d.vx,speedY),1+.7*(1-smooth(.078,.28,v)));
     if(i%3===0)reflection(c,px,py,.56+d.w*.34,power*gleamPulse(v-.23-.19*d.z,.11,.16),4,2,wall)
   }
   for(let i=0;i<(lean?96:spray.length);i++){
     const d=spray[i],v=t-d.delay;
     if(v<0||v>d.life)continue;
     const b=projectile(d,v),px=x-s*b.x,py=y+b.y;
     if(px<33||px>447||py>643)continue;
     const f=v/d.life,k=energy(f,0,.092,.46,1)*a*outside(p,px,py,-7);
     if(k<.022)continue;
     const size=d.radius*(1-.38*f);
     const exposure=.42+.55*(.5+.5*sin(d.phase+16*v))**2;
     const tilt=Math.atan2(s*b.vx,b.vy),elong=1+clamp((Math.hypot(b.vx,b.vy)-94)/390)*.86;
     if(d.depth>.94)reflection(c,px,py,.67+size*.47,.68*k,d.h,1,wall);
     else{
       liquid(c,px,py,max(.62,size),k*(.42+.58*exposure),wall,tilt,elong);
       reflection(c,px-.22*size,py-.55*size,.2+.21*size,k*exposure,d.h,0,wall);
       if(d.flash>.91)reflection(c,px,py,.43+.41*d.z,k*gleamPulse(f-.24-.51*d.z,.15,.23),4,2,wall)
     }
   }
 }
 // Optically close, cropped soap film. Keep it clear of labels and reduce
 // opacity in front of a light wall.
 function near(c,p,t,s,a,wall){
   if(a<.015)return;
   for(let j=0;j<2;j++){
     const side=j?-s:s,life=j?energy(t,.41,.87,1.35,2.19):energy(t,-.16,.25,.67,1.37);
     if(!life)continue;
     const k=j?(t-.42)/1.7:t/1.38,r=(j?61:74)+16*k;
     const x=(side<0?37.5:442.5)+side*r*(.67-.26*sin(PI*k));
     const y=(j?713:250)-k*(j?242:266);
     const visibility=outside(p,x-side*r,y,12);
     if(!visibility)continue;
     c.save();c.globalAlpha*=life*a*visibility*(.72-.15*wall);c.translate(x,y);
     giftLens(c,r,false,k);
     c.restore();
     const theta=(side<0?-.38:PI+.38)+.58*sin(4*t);
     reflection(c,x+r*cos(theta),y+r*sin(theta),1.17,visibility*life*a*.89,4,2,wall)
   }
 }
 // The tilt response always starts against the lean, rounds the crown,
 // then lands on the low side. It is a group of free drops, never a band.
 function ricochet(c,p,labels,dir,age,gain,wall,lean,under=false){
   if(age<0||age>1.18||gain<.03)return;
   const start=labels.find(n=>n.side===-dir),target=labels.find(n=>n.side===dir);
   const px=p.cx,py=p.cy,R=min(181,p.rx+48);
   const ceiling=py-crownRadius(p,0)-29;
   const down=under||ceiling<40;
   const span=under?.57:.68;
   const base=under?min(564,py+p.ry+59):down?min(563,py+p.ry+47):max(47,ceiling);
   const left=start?.x??px-dir*R,right=target?.x??px+dir*R;
   const y0=start?.y??py,y1=target?.y??py;
   for(let j=0;j<(lean?26:44);j++){
     const d=dust[j+20],tip=j===0;
     const v=(age-(tip?0:.022+.25*d.u))/(span+(tip?0:.085*d.w));
     if(v<=0||v>=1)continue;
     const k=.31*v+.69*smooth(0,1,v),phi=k*PI;
     const spread=(tip?0:sin(phi)**.68);
     const reach=(down?1:-1)*sin(phi);
     const cx=px-dir*R*cos(phi),cy=py+abs(base-py)*reach;
     const x=mix(mix(left,cx,smooth(0,.26,k)),right,smooth(.74,1,k))+(d.v-.5)*40*spread;
     const y=mix(mix(y0,cy,smooth(0,.26,k)),y1,smooth(.74,1,k))+(d.e-.5)*57*spread;
     let safe=outside(p,x,y,4);
     for(const b of labels)safe*=smooth(b.r*.72,b.r+5,Math.hypot(x-b.x,y-b.y));
     const a=safe*gain*energy(v,.01,.14,.89,1);
     if(a<.012)continue;
     const size=tip?6.5:.61+3.33*d.w*d.w;
     liquid(c,x,y,size,a,wall);
     if(tip){
       glow(c,x,y,39,32,'#acebff',a*.76);
       reflection(c,x,y,1.19,a,4,2,wall);
     }else{
       reflection(c,x,y,.46+.55*d.e,a*(.74+.26*sin(8*v+d.phi)),d.h,j%8===0?1:0,wall)
     }
   }
 }
 // A short sound returning from one shoulder to the other. The complete
 // perimeter is exclusive to a full wave or a group gift.
 function duetEcho(c,p,g,labels,hit,dt,a,wall,lean){
   const r=g.q.response,voice=r?.level||0;
   if(dt<.1||dt>1.99)return;
   ricochet(c,p,labels,-hit.side,dt-.096,a,wall,lean,true);
   ricochet(c,p,labels,hit.side,dt-.763,a*.86,wall,lean,true);
   const ink=waterInk(c,p);
   for(let i=0;i<2;i++){
     const b=labels.find(b=>b.side===(i?hit.side:-hit.side));if(!b)continue;
     const u=dt-(i?1.20:.55);
     const f=energy(u,0,.145,.22,.54)*a*b.a;
     if(f<.01)continue;
     c.save();c.lineWidth=1.12;c.lineCap='round';c.globalAlpha*=f;c.beginPath();
     for(let j=0;j<23;j++){
       const theta=j/22*2.85-1.42;
       const dx=-b.side*cos(theta),dy=sin(theta);
       const r=b.r+5+u*19;
       const h=(1.4+(4.9+6.8*voice)*(.5+.5*cos(1.31*j-13*u)))*f;
       const x=b.x+r*dx,y=b.y+r*dy;
       if(outside(p,x,y,-8)<.18)continue;
       c.moveTo(x,y);c.lineTo(x+dx*h,y+dy*h)
     }
     strokeWater(c,ink);c.restore();
     reflection(c,b.x-b.side*b.r*.76,b.y-.68*b.r,1.12,f,4,2,wall)
   }
 }
 // One glint collects the small drops on the outer hairs. Gravity
 // accelerates it towards the precise point shared by the bubble and
 // impact solver. All samples use this frame's head, never a trail of
 // historical camera positions.
 function slidePoint(p,side,hit,phase){
   const rail=new Side(p,side),k=rail.k;
   const t=clamp(phase),u=t*(.40+.60*t);
   const bend=clamp(1.35*p.rx/(1.35*p.rx+max(34,hit.y-p.cy)),.39,.74);
   if(u<bend){
     const angle=.21+(PI*.5-.21)*u/bend;
     const h=k*(1.5-7.4*smooth(.46,1.29,angle)+.86*sin(angle*11));
     return rail.arc(angle,h)
   }
   const v=(u-bend)/(1-bend),y=mix(p.cy,hit.y,v);
   const hair=rail.hair(y)-k*(6.76+1.35*sin(7*v));
   const x=mix(p.cx+side*hair,hit.x,smooth(.48,1,v));
   return {x,y}
 }
 function slide(c,p,g,a,labels){
   if(g.clock<.44||g.clock>=LAND_AT||g.water.previewSeconds!=null)return;
   const bubble=ensembleHero(p,g,LAND_AT),side=bubble.side;
   const hit=silkContact(new Side(p,side),bubble.x,bubble.r,0);
   const u=(g.clock-.44)/(LAND_AT-.44);
   const k=clamp(p.rx/112,.74,1.18),ink=waterInk(c,p);
   const power=a*smooth(0,.12,u),n=g.lean?7:12;
   c.save();c.lineCap='round';
   let prev=slidePoint(p,side,hit,u);
   for(let j=1;j<=n;j++){
     const f=1-j/(n+1);
     const b=slidePoint(p,side,hit,u-.102*j/n);
     let show=power*f*f;
     for(const o of labels)show*=smooth(o.r-1,o.r+3,Math.hypot(o.x-b.x,o.y-b.y));
     if(show>.02){
       const wall=ink.at(b.x,b.y);
       c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(b.x,b.y);
       c.lineWidth=k*(1.43+f*1.42);c.globalAlpha=show*.61;
       c.strokeStyle=wall>.4?'#3c648e':'#a8e6ff';c.stroke();
       c.lineWidth=k*(.33+1.12*f);c.globalAlpha=show;c.strokeStyle='#fcffff';c.stroke()
     }
     prev=b
   }
   c.restore();
   for(const [delay,size] of [[0,3.32],[.066,1.46],[.12,.86]]){
     const pt=slidePoint(p,side,hit,u-delay);
     let show=power*smooth(delay,delay+.08,u);
     for(const o of labels)show*=smooth(o.r-2,o.r+4,Math.hypot(o.x-pt.x,o.y-pt.y));
     if(show<.012)continue;
     const light=ink.at(pt.x,pt.y),v=slidePoint(p,side,hit,u-delay-.008);
     liquid(c,pt.x,pt.y,k*size,show,light,Math.atan2(v.x-pt.x,pt.y-v.y),1.39);
     if(delay===0){
       glow(c,pt.x,pt.y,13,11,'#bceaff',.43*show);
       const flash=.23+.77*(.5+.5*sin(18*u+.3))**4;
       reflection(c,pt.x-1,pt.y-1,1.12,show*flash,4,2,light)
     }
   }
 }
 function stage(c,p,g,b,alpha=1,labels=[b]){
   if(!enabled()||!c.drawImage||typeof document==='undefined'||!b||alpha<.008)return;
   const q=g.q,sec=g.elapsed,hit=q.impact;
   const side=hit?.side||b.side||(b.x<p.cx?-1:1),wall=daylight(p);
   const dt=hit?sec-q.landedSec:-5;
   const age=q.sent?sec-q.releasedSec:-2;
   const idle=g.water.previewSeconds!=null,t=sec+(g.water.previewSeconds||0);
   const strength=alpha*(g.tier===1?.82:g.tier===3?.88:1)*(g.ensemble?.86:1);
   const gain=strength*(q.sent?1-smooth(.48,1.1,age):1);
   const lean=g.lean||g.ensemble;
   if(gain<=.002)return;
   c.save();
   c.beginPath();c.rect(VIEW.left,0,VIEW.w,VIEW.h);
   c.moveTo(p.cx+p.rx*.89,p.cy);
   c.ellipse(p.cx,p.cy,p.rx*.89,p.ry*.93,0,0,PI*2);c.clip('evenodd');
   room(c,p,t,dt,age,gain,wall,side);
   if(!idle)near(c,p,t,-side,gain*.82,wall);
   if(!idle&&(p.sampleId==null||p.quality>=.22)){
     if(!hit)slide(c,p,g,gain,labels);
     // Gesture water has its own lifetime, including the mirror phase.
     if(hit){
       const sleeve=p.exposure?localExposure(p.exposure,hit.x,hit.y):wall;
       impact(c,p,hit,dt,gain,sleeve,lean);
       if(g.tier===3&&!g.ensemble)duetEcho(c,p,g,labels,hit,dt,gain,sleeve,lean);
     }
   }
   c.restore()
 }
 // The pen is the last travelling highlight of the wave. Its reflection
 // blooms at the tip of the live stroke, then separates into condensation.
 function mirror(c,p,board,paths,age,fade,voice){
   if(!enabled()||!c.drawImage||typeof document==='undefined'||!paths||!board)return;
   const at=clamp((age-.61)/1.72);
   const ink=paths.at(-1)?.at(-1);
   const wall=daylight(p),a=fade*energy(age,.10,.44,3.79,4.8);
   if(a<.005)return;
   c.save();c.globalAlpha*=a;
   const nearTop=!board.below;
   const y0=board.center;
   const glowPower=energy(age,.05,.51,1.95,3.63);
   glow(c,50,y0-26,123,168,'#9deaff',.45*glowPower);
   glow(c,446,y0+2,141,166,'#ffbbd8',.56*glowPower);
   for(let i=0;i<48;i++){
     const d=dust[81+i],s=i%2?-1:1;
     const x=240+s*(130+72*d.e)+5*sin(d.phi+age);
     const y=(nearTop?d.u:1-d.u)*721-26*age*d.v;
     const v=outside(p,x,y,10)*(1-smooth(3.19,4.3,age));
     if(v<.06)continue;
     const intensity=(.5+.5*sin(age*(2.4+d.z)+d.phi))**4;
     reflection(c,x,y,.26+d.e*.72,intensity*.92*v,d.h,i%3?0:1,.66);
     if(i%7===0)reflection(c,x,y,.51,intensity*v,4,2,wall)
   }
   if(ink){
     const x=240+(ink[0]-240)*board.size,y=y0+(ink[1]-86)*board.size;
     const a=clamp((age-.61)/1.72);
     const level=voice?.length?clamp(voice[Math.round((.38*a+.62*smooth(0,1,a))*(voice.length-1))]):0;
     const flash=energy(age,.56,.69,2.39,2.94);
     const finish=energy(age,2.26,2.59,2.64,3.4);
     if(finish>.005){
       // Follow the last bead on the wet stroke as it starts to drop.
       const px=x+1.7*board.size,py=y+(4+17*smooth(2.48,3.98,age))*board.size;
       glow(c,px,py,36,26,'#9be2ff',.61*finish);
       reflection(c,px,py,1.41,finish,4,2,.61);
     }
     glow(c,x,y,54+26*level,46+15*level,'#fff3cd',(.73+.26*level)*flash);
     reflection(c,x,y,1.15+.53*at+.65*level,flash,4,2,.36);
     reflection(c,x,y,1.94,flash,0,0,0);
     for(let j=0;j<14;j++){
       const d=dust[j];
       const t=(age*1.51+d.v)%1,f=sin(PI*t);
       const bx=x+cos(d.phi)*37*t,by=y+24*sin(d.phi)*t+11*t*t;
       reflection(c,bx,by,.21+.57*d.w,f*flash,d.h,0,.62)
     }
     // Leave the area below the signature clear. A last glint skims
     // the top edge of each letter, without generating an underline.
     if(age>2.21){
       const points=paths.flat();
       for(let i=0;i<points.length;i+=4){
         const [xx,yy]=points[i],v=dust[i%dust.length];
         const t=age-(2.25+clamp((xx-60)/345)*.97+.19*v.u);
         const f=energy(t,0,.13,.18,.48);
         if(f<=0||v.e<.64)continue;
         const x=240+(xx-240)*board.size,y=y0+(yy-91)*board.size;
         reflection(c,x,y,.27+.63*v.v,f*.94,v.h,0,.66);
         if(v.z>.84)reflection(c,x,y,.45,f*.86,4,2,.38)
       }
     }
   }
   c.restore()
 }
 return {stage,mirror,enabled,projectile,glow,liquid,outside,slidePoint}
})();
