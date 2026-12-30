// A single optical response for the shower, the film and the echo. All the
// coloured energy lives in a soft fringe. The image centre stays white.
// Pin lights and the two diffraction axes share the same lens orientation.
let sparkleEnabled=true,naturalGleam=true;
const opticalTones=[
  ['#fff4d7','#ffcb87','#e680aa','#845768'],
  ['#e5faff','#93e5fc','#8185fd','#32579b'],
  ['#fff7fc','#ffb9db','#ae9cff','#784d93'],
  ['#f9fffa','#aeffec','#88c6fc','#297b8e'],
  ['#fffcf0','#ffdeb9','#b5dfff','#496790']
];
const lensPlates=new Map();
function lensPlate(hue,type,day){
 const key=hue+type*5+(day?15:0);
 if(lensPlates.has(key))return lensPlates.get(key);
 const [white,rim,spill,shadow]=opticalTones[hue];
 const sheet=document.createElement('canvas');
 const spread=[10,10,60][type],s=type===2?3:5;
 sheet.width=sheet.height=2*spread*s;
 const g=sheet.getContext('2d');
 g.translate(spread*s,spread*s);g.scale(s,s);
 function pool(x,y,w,h,col,stops){
   g.save();g.translate(x,y);g.scale(w,h);
   const ramp=g.createRadialGradient(0,0,0,0,0,1);
   for(const [u,a] of stops)ramp.addColorStop(u,col+Math.round(255*a).toString(16).padStart(2,'0'));
   g.fillStyle=ramp;g.fillRect(-1,-1,2,2);g.restore()
 }
 const fog=[[0,.85],[.19,.56],[.45,.21],[.75,.055],[1,0]];
 if(type===2){
   // Thin, tapered diffraction spikes, plus a weaker companion on each
   // side. Use linear attenuation along each ray and a soft falloff across.
   function axis(angle,length,power){
     g.save();g.rotate(angle);
     function beam(y,width,col,opacity,advance=0,extent=1){
       g.save();g.globalAlpha*=opacity*power;
       pool(advance,y,length*extent,width,col,[[0,1],[.19,.78],[.49,.4],[.80,.12],[1,0]]);
       g.restore()
     }
     if(day){
       beam(.98,1.48,shadow,.47);
       beam(.31,3.2,spill,.30,1,.70)
     }
     beam(0,2.9,rim,day?.26:.4,0,.87);
     beam(-.56,.47,spill,.72,-length*.08,.91);
     beam(.61,.52,rim,.55,length*.09,.89);
     beam(0,day?.62:.43,'#ffffff',1);
     beam(1.93,.24,white,.36,1,.55);
     beam(-1.43,.30,white,.42,-2,.65);
     g.restore()
   }
   axis(.115,59,.98);axis(-.704,37,.96);axis(1.19,18,.41);
   if(day)pool(.74,1,19,14,shadow,[[0,.70],[.25,.47],[.65,.125],[1,0]]);
   pool(0,0,20,15,rim,[[0,.78],[.26,.41],[.59,.10],[1,0]]);
   pool(0,0,8,8,white,fog);
   pool(0,0,3.1,2.9,'#ffffff',[[0,1],[.56,1],[1,0]]);
 }else if(type===1){
   // Out-of-focus discs have an airy centre, a coloured lower arc and a
   // second, softer edge. The lens never paints the face as a texture.
   if(day)pool(.45,.7,7,7,shadow,[[0,.61],[.32,.37],[.71,.08],[1,0]]);
   pool(0,0,9,9,spill,fog);
   pool(0,0,4.7,4.7,rim,[[0,.25],[.54,.38],[.73,.62],[1,0]]);
   pool(-.45,-.69,4,3.9,white,[[0,.68],[.47,.56],[.78,.67],[1,0]]);
   pool(-1.4,-1.6,1.8,1.6,'#ffffff',fog)
 }else{
   if(day)pool(.43,.56,5.8,5.1,shadow,[[0,1],[.24,.67],[.5,.21],[1,0]]);
   pool(0,0,10,9,spill,[[0,.63],[.33,.26],[.6,.08],[1,0]]);
   pool(0,0,5.5,5.2,rim,fog);
   pool(0,0,2.2,1.95,white,[[0,1],[.46,.93],[1,0]]);
   pool(-.12,-.15,1.22,1.15,'#ffffff',[[0,1],[.59,1],[1,0]])
 }
 lensPlates.set(key,sheet);return sheet
}
function reflection(c,x,y,size,amount,hue,kind,wall){
 if(size<.025||amount<.014||!c.drawImage||typeof document==='undefined')return;
 const before=c.globalAlpha,r=(kind===2?60:10)*size;
 const day=smooth(.18,.8,wall);
 if(day<1){
   c.globalAlpha=before*clamp(amount*(1-day));
   c.drawImage(lensPlate(hue,kind,false),x-r,y-r,r+r,r+r)
 }
 if(day>0){
   c.globalAlpha=before*clamp(amount*day);
   c.drawImage(lensPlate(hue,kind,true),x-r,y-r,r+r,r+r)
 }
 c.globalAlpha=before
}
// A patch of moving highlights. Satellites are tiny reflections on the
// neighbouring film, with different focus depths and staggered peaks.
function lightCluster(c,x,y,k,f,z,t,wall,room,lean=false){
 const hue=floor(z*4.999);
 const size=k*(.44+.56*f)*(1+.18*wall);
 reflection(c,x,y,size,smooth(lean?.39:.16,.52,f)*(.5+.5*f),hue,0,wall);
 if(f<.31)return;
 const glow=smooth(.31,.95,f);
 const flare=smooth(.53,.97,f);
 const n=lean?2:6;
 for(let i=0;i<n;i++){
   const a=sin(z*43+3.76*i),b=cos(31*z+i*1.74);
   const sx=(i%3===0?12:6.5)*a*k,sy=(b*4.6+1.8*a)*k;
   const pulse=.53+.47*cos(5.1*t+2.2*i+z*16);
   const h=(hue+(i%4))%5;
   reflection(c,x+sx,y+sy,k*(.18+.46*pulse),glow*(.42+.58*pulse),h,i===2?1:0,wall)
 }
 if(flare>.012){
   const span=min(room/60,k*(.53+.48*flare));
   reflection(c,x,y,span,flare,4,2,wall);
   if(!lean)reflection(c,x-6.2*k,y+2.4*k,span*.49,.68*flare,hue,2,wall)
 }
}
function filmLights(c,r,t,phase,featured){
 if(r<8||!sparkleEnabled)return;
 const a=phase*3.27+t*1.6, k=clamp(r/30,.32,1.14);
 for(let j=0;j<12;j++){
   const shift=naturalGleam?sin(j*31.33+phase)*.49:0;
   const theta=j*2.4+.36*phase+.12*sin(a+j)+shift;
   const edge=r*(.72+.21*cos(j*1.74+phase)**2),f=.5+.5*cos(a*(1.57+shift)+j*3.31);
   reflection(c,edge*cos(theta),edge*sin(theta),k*(.12+.32*f),.23+.58*f,j%5,0,0)
 }
 const theta=featured?-.75:-2.28+.31*sin(a),f=.5+.5*cos(a*1.54);
 const lower=1.39+.46*sin(a+.4);
 reflection(c,.97*r*cos(lower),.97*r*sin(lower),k*(.22+.20*(1-f)),.70*(1-f),2,2,0);
 reflection(c,.97*r*cos(theta),.97*r*sin(theta),k*(.31+.31*f),.44+.55*f,4,2,0)
}
