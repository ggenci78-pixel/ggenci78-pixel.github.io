// One pressure field, sampled from the common presentation clock. No history
// is advanced by drawing, so the three views can scrub in either direction.
function chorusWave(c,p,sec,energy,opacity){
 const level=clamp(energy||0)**.72;
 const chin=p.cy+p.ry;
 const alpha=c.globalAlpha*clamp(opacity)*(1-smooth(545,616,chin));
 if(!(alpha>.002))return;
 const x0=clamp(p.lx-31,49,160),x1=clamp(p.sx+31,320,431);
 const mid=(p.ly+p.sy)*.5,tilt=clamp(p.sy-p.ly,-86,86);
 const k=clamp((x1-x0)/356,.71,1);
 const n=160,axis=[],lead=[],reply=[],rim=[],shine=[];
 // Two moving clusters of partials travel from the sleeves towards the
 // centre. The live envelope changes both displacement and the crest width.
 const beat=sec*PI*3.74,t=sec*5.4;
 for(let i=0;i<=n;i++){
   const u=i/n,v=2*u-1,z=abs(v),x=mix(x0,x1,u);
   const fade=1-smooth(.71,1,z);
   const arch=clamp(mid-7+tilt*(u-.5)+34*k*(1-v*v),204,593);
   // Compress a crest when the singer leans towards a raised shoulder.
   // Falling back to the shoulder angle alone would put it over the mouth.
   const dist=min(1,((x-p.cx)/(p.rx+20))**2);
   const y=max(arch,chin+59-39*dist);
   const room=y-(p.cy+p.ry*sqrt(1-dist)+16);
   const h=sqrt(v*v+.009);
   const pulse=(.5+.5*cos(beat+7*h+1.6*v))**2;
   const lobe=.52+.48*cos(14.2*v+2.4*sin(2.46*sec)+.8*sin(9*v-t));
   const amp=min(room,k*fade*(4+level*(22+17*pulse+17*lobe)));
   const phase=14.1*v+1.18*sin(6.4*v+sec*2.1)+t;
   const bias=2.8*fade*sin(9.4*v-t*.51);
   const a=.75*sin(phase)+.25*sin(2.25*phase+v*4.1+t);
   const b=.73*sin(12*h+sec*6.18+.88*v)+.27*cos(28*v-1.7*t);
   axis.push(y+bias);
   lead.push(y+bias+amp*a);
   reply.push(y+bias+amp*(.48*b-.46*a));
   rim.push(y+bias+amp*(.65*a+.32*b));
   shine.push(y+bias+amp*(.32*sin(21*v-t*1.31)+.24*b))
 }
 c.save();c.lineCap=c.lineJoin='round';
 const x=i=>mix(x0,x1,i/n);
 const tint=c.createLinearGradient(x0,0,x1,0);
 const palette=['#7dfaff00','#63faff','#619bff','#bd83ff','#ff78da','#ffbb91','#fff1bd','#79f7ff','#99ddff00'];
 palette.forEach((col,i)=>tint.addColorStop(i/(palette.length-1),col));
 const pearl=opalSpectrum(c,x0,0,x1,0);
 const start=path=>{
   c.beginPath();c.moveTo(x0,path[0]);
   for(let i=1;i<=n;i++)c.lineTo(x(i),path[i])
 };
 const wash=(path,other,strength)=>{
   start(path);
   for(let i=n;i>=0;i--)c.lineTo(x(i),other[i]);
   c.globalAlpha=alpha*strength;c.fillStyle=tint;c.fill()
 };
 const line=(w,color,strength)=>{
   c.globalAlpha=alpha*strength;c.strokeStyle=color;c.lineWidth=w;c.stroke()
 };
 // A soap-film refraction between the direct sound and the delayed wave.
 // Use translucent edge bands instead of a full-canvas diffusion filter.
 wash(lead,reply,.18+.08*level);wash(lead,rim,.29);
 wash(reply,shine,.16);
 start(reply);line(5.2,tint,.14);line(1.72,tint,.93);line(.59,pearl,.94);
 start(rim);line(.77,pearl,.82);
 start(shine);line(1.09,tint,.87);
 // Short tapered groups of spectrum marks cross the neutral line. Leave
 // rests between attacks instead of filling the full width with equal bars.
 c.beginPath();
 for(let i=6;i<n-5;i+=2){
   const v=2*i/n-1;
   const envelope=(.5+.5*cos(v*15.4+1.8*sin(2.8*sec)))**2;
   const attack=.37+.63*(.5+.5*cos(beat+v*8))**2;
   const height=(1-smooth(.68,.96,abs(v)))*envelope*attack*level*k*(21+8*sin(1.68*i+t));
   if(height<1.1)continue;
   const y=axis[i],slope=(axis[i+1]-axis[i-1])/(2*(x1-x0)/n);
   c.moveTo(x(i)+slope*height,y-height);c.lineTo(x(i)-slope*height*.68,y+height*.68)
 }
 line(2.2,tint,.85);line(.92,'#fffaff',.84);
 start(lead);
 line(14,tint,.08);line(7,tint,.18);line(3.7,tint,.98);line(1.44,'#fffeff',.95);
 // Small glints travel with the pressure front, rather than sitting on a HUD.
 for(const s of [-1,1]){
   const f=(sec*.65+(s<0?.06:.53))%1;
   const at=(.5+s*.45*(1-f))*n,i=floor(at);
   c.globalAlpha=alpha*level*sin(PI*f);
   veilStar(c,x(at),mix(lead[i],lead[i+1],at-i),5.5+4*level,.95,-.17)
 }
 c.restore()
}
