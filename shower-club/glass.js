// Live material for the Bubble FM gift. The illustration has a cyan skylight,
// a pink reflection near the foot and a lavender core. Keep opacity separate
// from hue so the room is still visible through the moving lens.
const giftPlates=new Map();
function giftPlate(c,small){
 if(giftPlates.has(small))return giftPlates.get(small);
 const n=small?88:208, canvas=typeof document==='undefined'?new c.canvas.constructor(n,n):document.createElement('canvas');
 canvas.width=n;canvas.height=n;
 const pen=canvas.getContext('2d'),image=pen.createImageData(n,n),pixels=image.data;
 const gauss=x=>exp(-x*x);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=((i+.5)/n-.5)*2.28,y=((j+.5)/n-.5)*2.28;
   const d=sqrt(x*x+y*y);
   if(d>1.12)continue;
   const radius=d*(1+.005*sin(3*Math.atan2(y,x)+.84));
   const inside=1-smooth(.976,1.008,radius),edge=smooth(.41,.96,radius);
   const u=clamp(.45+.61*x+.34*y);
   const left=clamp(.48-x*.72-y*.6);
   const pink=smooth(.12,.96,y+.34*x);
   // Short colour bands are defined in reflection space. The centre of the
   // main lens is darker than its satellites so white names always read well.
   let red=small?94+86*u:34+69*u,green=small?164+27*left:39+77*left,blue=small?249:225+30*left;
   const lay=(w,r,g,b)=>{red+=w*(r-red);green+=w*(g-green);blue+=w*(b-blue)};
   lay(.85*edge,76+79*u,192-103*u,255);
   lay(.42*gauss((x+.25)/.47)*gauss((y+.51)/.42),34,139,255);
   lay(.52*gauss((x-.47)/.46)*gauss((y-.23)/.47),140,59,255);
   lay(.66*edge*left,26,232,255);
   lay(.94*edge*pink,255,93,216);
   lay(.65*gauss((radius-.874)/.079),37+218*(1-left),231-116*(1-left),255-58*pink);
   lay(.7*gauss((radius-.836)/.073)*gauss((x-.44)/.60)*smooth(.36,.86,y),255,109,179);
   lay(.78*gauss((radius-.916)/.053)*(gauss((x+.53)/.14)+gauss((x-.36)/.24))*smooth(.12,.6,y),255,221,131);
   lay(.73*gauss((radius-.955)/.041),10+241*(1-left),234-136*(1-left),245);
   lay(.97*gauss((radius-.977)/.014),214,254,255);
   lay(.47*gauss((radius-.87)/.089)*gauss((x-.78)/.12)*gauss((y+.36)/.52),255,174,255);
   const white=gauss((radius-.853)/.074)*gauss((x+.46)/.41)*smooth(.17,.57,-y);
   lay(.92*white,242,248,255);
   // On the dark stage temper only the coloured rim. A slightly warm
   // neutral keeps the prismatic hue visible without a bright neon band.
   // The clear centre and near-white reflections pass through unchanged.
   const chroma=max(red,green,blue)-min(red,green,blue);
   const soften=.48*smooth(.55,.82,radius)*smooth(22,92,chroma);
   const neutral=.76*(.213*red+.715*green+.072*blue);
   lay(soften,neutral+5,neutral+2,neutral);
   const shell=small?.56+.41*edge:.43+.39*edge+.14*smooth(.79,.95,radius);
   const reflection=max(white,smooth(.64,.98,radius)**1.75);
   const film=(small?.085:.105)+.055*edge;
   const alpha=inside*mix(film,shell,reflection)+.18*gauss((radius-1.003)/.055);
   const k=(j*n+i)*4;
   pixels[k]=red;pixels[k+1]=green;pixels[k+2]=blue;pixels[k+3]=255*alpha
 }
 pen.putImageData(image,0,0);
 giftPlates.set(small,canvas);return canvas
}
function giftLens(c,r,small,light){
 if(r<.7)return;
 const plate=giftPlate(c,small);
 c.drawImage(plate,-1.14*r,-1.14*r,2.28*r,2.28*r);
 if(r<3)return;
 c.save();c.scale(r,r);c.rotate(.048*light);
 // The curved softbox in the upper left of the gift illustration.
 c.beginPath();c.moveTo(-.81,-.258);
 c.bezierCurveTo(-.78,-.552,-.398,-.893,-.019,-.839);
 c.bezierCurveTo(.108,-.816,-.096,-.78,-.156,-.756);
 c.bezierCurveTo(-.40,-.677,-.674,-.532,-.81,-.258);
 const cast=c.createLinearGradient(-.81,-.27,-.06,-.87);
 cast.addColorStop(0,'#fafcff55');cast.addColorStop(.37,'#fffffffa');
 cast.addColorStop(.62,'#fffffff5');cast.addColorStop(1,'#ebe5ff29');
 c.fillStyle=cast;c.fill();
 c.strokeStyle='#ecffffed';c.lineCap='round';c.lineWidth=small?.056:.023;
 for(const [from,to,at] of [[3.23,3.57,.95],[1.04,1.35,.91],[.36,.51,.903]]){
   c.beginPath();c.arc(0,0,at,from,to);c.stroke()
 }
 c.restore()
}
function giftStar(c,r,t){
 c.save();c.translate(.704*r,-.654*r);c.rotate(-.105+.10*sin(t*1.85));
 const z=r*(.213+.028*cos(t*3.3));
 c.scale(z,z);
 const glow=c.createRadialGradient(0,0,.01,0,0,1.52);
 glow.addColorStop(0,'#fffad2e6');glow.addColorStop(.38,'#ffd8c19c');glow.addColorStop(1,'#ffd2df00');
 c.fillStyle=glow;c.fillRect(-1.55,-1.55,3.1,3.1);
 const g=c.createLinearGradient(-.63,-.68,.64,.72);
 for(const [u,color] of [[0,'#ffd4f9'],[.32,'#fff9f0'],[.54,'#fff7be'],[.76,'#ffbde4'],[1,'#9282ff']])g.addColorStop(u,color);
 c.fillStyle=g;c.beginPath();c.moveTo(0,-1);
 for(let i=0;i<4;i++){
   c.bezierCurveTo(.17,-.28,.27,-.17,1,0);
   c.rotate(PI*.5)
 }
 c.closePath();c.fill();
 c.lineWidth=.072;c.strokeStyle='#fff6f2';c.stroke();
 c.fillStyle='#fff';inkStar(c,0,0,.70,0);
 c.restore()
}
function giftMembrane(c,r,t,grade,phase,featured){
 const name=grade===3;
 const tilt=sin(t*1.79+phase);
 c.save();
 c.globalAlpha*=name?(featured?1:.86):.49;
 if(name&&featured){
   // The two attached drops share the deformation of the main film. They
   // travel a fraction behind it at contact, without changing the hit area.
   const lag=.024*sin(3.4*t+.73*phase);
   c.save();c.translate(-.67*r,(-.80+lag)*r);giftLens(c,.257*r,true,tilt);c.restore();
   c.save();c.translate(.80*r,(.69-lag)*r);giftLens(c,.193*r,true,-tilt);c.restore()
 }
 c.rotate(.053*tilt+.029*cos(.91*t+phase*1.8));
 giftLens(c,r,!name,tilt);
 if(name&&featured)giftStar(c,r,t);
 if(warmRoom&&iridescentGlass)filmLights(c,r,t,phase,featured);
 c.restore()
}
// The five pearly capsules use the same silhouette as the gift. Their
// heights respond to the room envelope while the curved highlights stay put.
function giftMeter(c,q,y,split){
 c.save();c.translate(0,y);c.scale(split?.81:1,split?.79:1);c.rotate(.055);
 c.lineCap='round';c.shadowBlur=0;c.shadowOffsetY=0;
 const stroke=(x,h,width,dy,color)=>{
   c.beginPath();c.moveTo(x,dy-h);c.lineTo(x,dy+h);
   c.strokeStyle=color;c.lineWidth=width;c.stroke()
 };
 const pearl=c.createLinearGradient(0,-6,0,7);
 pearl.addColorStop(0,'#fff');pearl.addColorStop(.76,'#f6f2ff');pearl.addColorStop(1,'#e6c6ff');
 for(let i=-2;i<=2;i++){
   const h=1.17+(2-abs(i))*1.48+q.voice*(.63+1.11*cos(1.14*i+q.phase*4)**2);
   const x=i*4.43;
   stroke(x+.27,h,3.76,1.02,'#211378a8');
   stroke(x,h,3.47,.53,'#aa90f7');
   stroke(x-.08,h,3.10,0,pearl);
   stroke(x-.61,.38*h,.60,-.48*h,'#ffffff')
 }
 c.restore()
}
