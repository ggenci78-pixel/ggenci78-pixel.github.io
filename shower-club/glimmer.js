// Thin glancing reflections are a property of the sheet of water, not
// marks glued to individual falling streaks. Build a short local history
// from a seed so scrubbing backwards and all three cameras see the same light.
const causticPages=new Map();
function facetsAt(second){
 if(causticPages.has(second))return causticPages.get(second);
 const rand=seeded(Math.imul(second+718,0x89d37e75)),list=[];
 const tone=()=>rand()<.46?4:floor(rand()*4);
 const signed=()=>rand()*2-1;
 // Independent arrival times within a second, with no global shimmer period.
 const count=63+floor(rand()*19);
 for(let i=0;i<count;i++){
   const flash=i<14,blur=!flash&&rand()<.58;
   const peak=second+rand(),up=.08+rand()**1.65*.29;
   const down=.13+rand()**1.45*.38;
   const span=flash?.31+1.04*rand()**1.34:blur?.38+1.45*rand()**1.48:.27+1.02*rand()**1.7;
   const power=flash?.64+.36*rand():blur?.26+.61*rand()**1.4:.47+.53*rand();
   const patch={peak,up,down,span,power,flash,blur,hue:tone(),
     u:signed()*1.06,v:rand(),drift:signed()*15,fall:4+22*rand(),phase:rand()*PI*2,
     flicker:7+rand()*10,bits:[]};
   // A reflection can break into several short-lived pin lights. Their
   // maxima straddle the main flash and spread along a tiny ripple.
   const n=flash?3+floor(9*rand()**1.4):floor(6*rand()**2.4);
   const spread=5+23*rand(),slope=.12+.36*signed();
   for(let j=0;j<n;j++){
     const dx=spread*signed()*rand()**.6;
     patch.bits.push({dx,dy:dx*slope+signed()*(1+rand()*6),
       lag:.004*dx+.16*signed(),rise:.055+.13*rand(),fade:.085+rand()*.23,
       size:.19+.63*rand()**1.8,power:.4+.60*rand(),hue:tone(),soft:rand()<.22})
   }
   list.push(patch)
 }
 causticPages.set(second,list);
 if(causticPages.size>6)causticPages.delete(causticPages.keys().next().value);
 return list
}
function gleamPulse(delta,rise,fade){
 const u=abs(delta)/(delta<0?rise:fade);
 return u>=1?0:1-u*u*(3-2*u)
}
// The steady voice envelope opens up the whole shower. Each attack also
// scatters into a short succession of glints along real, moving droplets.
// Sample the response in seconds, independently of the water simulation
// clock, which can slow down or freeze when the mist starts forming.
function vocalLight(signal){
 if(!signal)return null;
 const level=clamp(signal.level||0),attack=clamp(signal.accent||0);
 const breath=.74*level+.26*clamp(signal.body||0);
 const strikes=signal.beats||[],time=signal.time||0;
 if(max(breath,attack)<.008&&(!strikes.length||time-strikes.at(-1).at>.55))return null;
 const delay=new Float32Array(33);
 for(let j=strikes.length-1;j>=0;j--){
   const age=time-strikes[j].at;
   if(age>.55)break;
   if(age<0)continue;
   for(let i=0;i<delay.length;i++){
     const d=age-.048-i*.009;
     const focus=gleamPulse(d,.048,.175)*strikes[j].value;
     delay[i]=max(delay[i],focus)
   }
 }
 return {breath,attack,delay}
}
// Stagger both sides and interleave near and far facets, so a note is
// perceived as changing exposure and sparkle rather than a moving stripe.
function vocalFacet(signal,p,u,y,seed){
 const down=clamp((y-p.cy+.91*p.ry)/(2.18*p.ry));
 const travel=.53*down+.22*clamp(abs(u))+.18*seed+(u>0?.07:0);
 return signal.delay[Math.round(32*travel)]
}
function sheetLight(c,p,ink,t,labels,k,lean,signal=null){
 const tick=floor(t),opacity=c.globalAlpha;
 for(let n=tick-1;n<=tick+1;n++)for(const a of facetsAt(n)){
   const d=t-a.peak;
   if(abs(d)>.68)continue;
   const f=gleamPulse(d,a.up,a.down);
   if(!f&&(!a.bits.length||lean))continue;
   const x=p.cx+a.u*p.rx+k*(a.drift*d+1.6*sin(7*d+a.phase));
   const u=(x-p.cx)/p.rx;
   const roof=p.cy-crownRadius(p,u)*sqrt(max(0,1-u*u));
   // Ease into the shoulder channels. Keep the cross-filter above the
   // actual crown, even on very tight camera crops.
   const ceiling=min(roof-7,p.cy-.60*p.ry);
   if(ceiling<=0)continue;
   const y=a.v*ceiling+k*a.fall*d;
   let gap=min(x-VIEW.left,VIEW.right-x,roof-y,y+15);
   for(const b of labels)gap=min(gap,Math.hypot(x-b.x,y-b.y)-b.r-2);
   if(gap<3)continue;
   const wall=ink.at(x,y),edge=smooth(3,21,gap);
   const theta=a.phase+a.flicker*d;
   const pulse=signal?vocalFacet(signal,p,u,y,a.v):0;
   const energy=signal?.breath||0;
   const strength=edge*a.power*(.88+.12*cos(theta))*(1+.56*energy+.88*pulse);
   const radius=k*(1+.15*wall)*(1+.24*energy+.37*pulse);
   if(a.blur){
     reflection(c,x,y,a.span*radius*(.81+.19*f),strength*f,a.hue,1,wall)
   }else if(f>0){
     const size=radius*a.span*(.75+.25*f);
     reflection(c,x,y,size*(a.flash?1.34:1),strength*f,a.hue,0,wall);
     if(a.flash){
       const peak=gleamPulse(d,a.up*.89,a.down*.76);
       const beam=min(a.span*radius*(.45+.60*peak),gap*.048);
       reflection(c,x,y,beam,edge*(.52+.48*a.power)*peak,4,2,wall);
       // Only some of the longer glints split. A smaller adjacent highlight
       // reaches the lens a little before or after the primary one.
       if(a.span>.64&&a.phase<4.4){
         const side=cos(a.phase*3.1);
         const echo=gleamPulse(d-.12*side,a.up*.74,a.down*.64);
         const dx=radius*(side*13+3*sin(a.phase));
         reflection(c,x+dx,y+.13*dx+4.8*sin(a.phase*4),min(.53*radius,gap*.032)*(.45+.55*echo),
           edge*echo*.82,a.hue,2,wall)
       }
     }
   }
   if(lean)continue;
   for(const b of a.bits){
     const sparkle=gleamPulse(d-b.lag,b.rise,b.fade);
     if(!sparkle)continue;
     const px=x+b.dx*k,py=y+(b.dy+sin(theta+b.dx)*.9)*k;
     const dx=(px-p.cx)/p.rx;
     const distance=p.cy-crownRadius(p,dx)*sqrt(max(0,1-dx*dx))-py;
     const weight=edge*b.power*smooth(3,14,distance)*sparkle;
     reflection(c,px,py,b.size*radius*(.86+.51*sparkle),weight,b.hue,b.soft?1:0,wall)
   }
 }
 c.globalAlpha=opacity
}
// Diffraction only at the brightest peaks. Each arc has its own instant
// of reflection, so the wave never behaves like a rotating row of lamps.
const arcFacets=Array.from({length:288},(_,i)=>{
 const rand=seeded(Math.imul(i+32,0x563b52dd));
 return {at:.08+rand()*1.06,up:.05+rand()*.16,down:.11+rand()*.24,
   scale:.23+.95*rand()**2,level:.45+.55*rand(),flare:rand()<.19,hue:floor(rand()*5)}
});
function waveGleam(c,x,y,i,f,gap,wall){
 const a=arcFacets[i],r=a.scale*(.69+.31*f);
 reflection(c,x,y,r,f*a.level,a.hue,0,wall);
 if(a.flare)reflection(c,x,y,min(gap/39,.16+.65*r),f*f,4,2,wall)
}
