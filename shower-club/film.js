// A single highlight direction from gift to name to signature.
let opal=true;
function spectrum(c,x,y,X,Y,soft=false){
 const g=c.createLinearGradient(x,y,X,Y);
 const hues=soft?['#dbfffc','#adebff','#e8deff','#ffcfea','#fff7de']:['#75fff5','#58bdff','#ab84ff','#ff9bdc','#ffdfab'];
 for(let i=0;i<5;i++)g.addColorStop([0,.25,.56,.83,1][i],hues[i]);
 return g
}
function lightPool(c,x,y,r,col,alpha,stretch=1){
 if(!(r>0&&alpha>.002))return;
 c.save();c.globalAlpha*=clamp(alpha);c.translate(x,y);c.scale(1,stretch);
 const g=c.createRadialGradient(0,0,0,0,0,r);
 g.addColorStop(0,col+'f4');g.addColorStop(.31,col+'a5');g.addColorStop(1,col+'00');
 c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
}
function film(c,r,t,grade=0){
 if(r<1.4)return;
 if(airy&&r>4.5)return membrane(c,r,t,grade);
 const hero=grade===2,stamp=grade===1;
 const a=c.globalAlpha;
 c.save();c.rotate(.072*sin(1.96*t));
 const circ=(s=1,h=0,end=2*PI)=>{c.beginPath();c.arc(0,0,s*r,h,end)};
 c.lineCap="round";
 // Gradient reflected only in the shells, leaving the centre transparent.
 const shell=spectrum(c,-r*.82,-r*.70,.73*r,.72*r);
 if(hero)lightPool(c,0,0,r*1.44,'#8aa5ff',.34);
 circ();c.fillStyle=shell;c.globalAlpha=a*(hero?.57:stamp?.39:r>5?.19:.57);c.fill();
 const g=c.createRadialGradient(.04*r,.017*r,r*.1,0,0,r);
 g.addColorStop(0,hero?'#28209899':stamp?'#4031966e':'#8191ff04');
 g.addColorStop(.52,hero?'#4442c75f':'#8470fd15');
 g.addColorStop(.72,'#b477ff30');g.addColorStop(.88,'#d9f6ff4a');g.addColorStop(.954,'#f8f4ffd7');g.addColorStop(1,'#c674ff5a');
 c.globalAlpha=a;c.fillStyle=g;c.fill();
 c.strokeStyle=spectrum(c,-.94*r,.48*r,r,-.44*r);c.lineWidth=max(.72,r*.048);c.stroke();
 if(r>5){
  circ(.96,-2.92,-1.2);c.strokeStyle='#f8ffff';c.lineWidth=max(.82,.036*r);c.stroke();
  // A tapered crescent, cut by the same reflected window as in the icon.
  c.beginPath();c.moveTo(-r*.79,-.17*r);
  c.bezierCurveTo(-.72*r,-.59*r,-.39*r,-.85*r,.052*r,-.81*r);
  c.bezierCurveTo(-.38*r,-.72*r,-.61*r,-.5*r,-.79*r,-.17*r);
  c.fillStyle='#fafcff';c.fill();
  circ(.856,.48,1.42);c.lineWidth=max(.74,r*.043);c.strokeStyle='#fff1dfcc';c.stroke();
  circ(.891,2.22,2.86);c.lineWidth=max(.78,r*.038);c.strokeStyle='#baffffed';c.stroke();
  circ(.909,-1.12,-.59);c.strokeStyle='#ffcfee';c.lineWidth=max(.78,r*.053);c.stroke();
  if(hero||stamp||r>12){
   const x=r*.6,y=-r*.66,w=r*(.168+.038*sin(t*3.25));
   lightPool(c,x,y,2*w,'#fffafa',.58);
   c.fillStyle='#fff';inkStar(c,x,y,w,.035)
  }
 }else{
  c.fillStyle='#ffffff';c.beginPath();c.arc(-.29*r,-.38*r,.27*r,0,2*PI);c.fill()
 }
 c.restore()
}
function edgeLight(c,x,y,r,w,m,color,a=1,white=1){
 c.save();c.globalAlpha*=a;c.strokeStyle=color;c.lineJoin=c.lineCap='round';
 c.beginPath();for(let i=0;i<=36;i++){
   const [u,v]=m(i/36);
   if(i)c.lineTo(u,v);else c.moveTo(u,v)
 }
 for(const [size,opacity] of [[3.2,.095],[1.85,.20],[1,.66],[.39,.92]]){
   c.save();c.globalAlpha*=opacity*(size<.5?white:1);c.lineWidth=w*size;
   if(size<.5)c.strokeStyle='#fcffff';
   c.stroke();c.restore()
 }c.restore()
}
// Strands keep their own simulated start, end and velocity. A faint
// reflection is grouped per row. Beads belong to that row, never to a screen grid.
function prismRain(c,p,shower,q,wet,labels){
 if(wet<.001||!q)return;
 const time=q.elapsed,phase=time*1.37;
 const k=clamp(p.rx/100,.68,1.35),cap=p.cy-p.ry;
 c.save();c.globalAlpha=wet;
 lightPool(c,p.cx-.52*p.rx,cap*.48,p.rx*.91,'#57d9ff',.12,.87);
 lightPool(c,p.cx+.69*p.rx,cap*.47,p.rx*.78,'#ff95ec',.105,.84);
 function noText(x,y,r){
   for(const b of labels)if((b.x-x)**2+(b.y-y)**2<=(b.r+r+1.5)**2)return false;
   return true
 }
 const wash=spectrum(c,p.cx-p.rx*.95,cap*.16,p.cx+p.rx,cap*.63);
 const colors=["#78ffff","#95cbff","#bb9fff","#ffa8e1"];
 c.lineCap='round';
 // Coloured optical fringe on selected drops, the narrow clear core is added by the shower.
 for(const b of shower.particles){
    if(b.seed<(shower.lean?.897:.52)||b.y<0||b.y>517||b.x<39||b.x>441||!noText(b.x,b.y,6))continue;
    if(b.mode===0){
      // Match the opacity falloff on the top row and around the name.

      const u=(b.x-p.cx)/p.rx,h=flowHalf(b)*k;
      const x=b.x,y=b.y,v=.5+.5*cos(b.n*.91+b.j*.43-time*1.76);
      const color=colors[clamp(floor((u+1)*1.89),0,3)];
      c.strokeStyle=wash;
      c.beginPath();c.moveTo(x,y-h);c.lineTo(x,y+h);
      c.globalAlpha=wet*(softLook?.56:1)*(.23+.34*v);c.lineWidth=2.3+.77*b.r;c.stroke();
      if(b.seed>(shower.lean?.978:softLook?.92:.858)){
        c.globalAlpha=wet;lightPool(c,x,y+h,5.5+3*v,color,.38+.22*v,1.08);
        c.globalAlpha=wet*.86;c.strokeStyle=color;c.lineWidth=2.4+.7*v;
        c.beginPath();c.moveTo(x-.18,y+.11*h);c.lineTo(x-.18,y+h+.63);c.stroke()
      }
    }else if(b.seed>(shower.lean?.967:.912)&&(b.mode===6||b.mode===2||b.mode===3||b.mode===1||b.mode===7)){
      const a=b.mode===1?.75:1;
      c.globalAlpha=wet*a;
      const r=1.22+b.r*(b.mode===1?1.05:1.78);
      lightPool(c,b.x,b.y,r*3.1,b.side<0?'#64deff':'#ffa1ec',.54);
      c.save();c.translate(b.x,b.y);film(c,r,time);c.restore()
    }
 }
 // Only illuminate real impact points, never sketch a fixed outline on a bare head.
 for(const side of [-1,1]){
   const rail=new Side(p,side);
   c.globalAlpha=wet;
   const flow=(q.elapsed*.79+(side>0?.57:0))%1;
   for(const onHead of [true,false]){
     const hits=shower.contacts[(onHead?0:2)+(side>0?1:0)];
     if(!hits)continue;
     const w=onHead?.39:.61,count=clamp(hits/(onHead?12:7));
     const f=onHead?.17+.59*flow:.08+.81*flow;
     const get=t=>onHead?rail.arc(t,5*k):rail.at(t,2.64*k);
     const pos=get(f),M=u=>{let pt=get(f+(u-.5)*w);return [pt.x,pt.y]};
     const pt=M(0),end=M(1),g=c.createLinearGradient(...pt,...end);
     const loc=(d)=>side<0?['#7eefff00','#72eeff','#b7baff','#f186ff00'][d]:['#af8aff00','#ab94ff','#ffa7d2','#ffe1af00'][d];
     for(let u=0;u<4;u++)g.addColorStop([0,.29,.65,1][u],loc(u));
     const strength=count*(.72+.22*sin(phase))*sin(PI*flow)**.7;
     c.globalAlpha=wet;
     lightPool(c,pos.x,pos.y,26,side<0?'#64fff9':'#ff9cfa',strength*.5,.59);
     edgeLight(c,0,0,1,4.2,M,g,strength,.48);
     if(noText(pos.x,pos.y,6)){
       c.globalAlpha=wet*strength;c.fillStyle='white';
       inkStar(c,pos.x,pos.y,6.8+2.5*sin(time*3+side),.11)
     }
   }
 }
 c.restore()
}
function opalWaterTips(c,list,wet,labels,q,p){
 if(wet<.01||!q)return;
 c.save();
 for(const b of list){
   if(b.mode!==0||b.seed<(softLook?.966:.954)||b.y<6||b.y>p.cy||b.x<41||b.x>438||labels.some(a=>Math.hypot(b.x-a.x,b.y-a.y)<a.r+7))continue;
   const r=(2.1+.91*b.r)*(.9+.1*sin(b.j+.5*b.age));
   const y=b.y+flowHalf(b)*clamp(p.rx/100,.68,1.35);
   c.save();c.globalAlpha=wet;c.translate(b.x,y);film(c,r,q.elapsed);
   if(b.seed>.986){c.globalAlpha=wet*(.38+.61*sin(b.age*5+b.j)**2);c.fillStyle='#fff';inkStar(c,0,0,6.8,.03)}
   c.restore()
 }
 c.restore()
}
function mirrorLustre(c,arc,cx,cy,rx,ry,side,t,alpha){
 c.save();c.globalAlpha=alpha;
 const fade=smooth(.13,.68,t),cold=side<0;
 const g=c.createLinearGradient(0,cy-ry*.97,0,cy+ry*.90);
 for(const [u,col] of [[0,'#80ceff00'],[.18,cold?'#8cecff':'#ffc4e6'],[.38,cold?'#90fbfc':'#a490ff'],[.61,cold?'#a9a0ff':'#ffb1df'],[.8,cold?'#f9b0ed':'#fff9ca'],[1,'#c2e7ff00']])g.addColorStop(u,col);
 edgeLight(c,0,0,1,softLook?3.3:4.2,v=>arc(v,1),g,(softLook?.68:.88)*fade,0);
 const u=clamp(.96-smooth(0,.92,t)*.74,.16,.96);
 const [x,y]=arc(u,1);lightPool(c,x,y,39,cold?'#8ffbff':'#ffc6fc',(.4+.23*sin(t*3.73))*(1-smooth(.72,1.6,t)));
 for(const [i,j] of (cold?[[.32,8.7],[.352,3.1],[.622,5]]:[[.23,4],[.61,7],[.636,2.5]])){
    const [x,y]=arc(i+.018*sin(t*2+i*9),.8*j+1);
    if(x-j<38||x+j>442)continue;
    c.save();c.translate(x,y);film(c,j*fade,t);c.restore()
 }
 c.restore()
}

// Triggered on receipt. The opal flies up in the right margin, tips to the left,
// and gives its light to the named bubble. Keep the face uncovered.
function showOpal(c,p,logo,t){
 if(airy)return driftEntry(c,p,t);
 if(!logo||t<.18||t>1.38)return;
 const u=smooth(.18,.90,t),v=smooth(.86,1.31,t);
 const h=smooth(.18,.61,t),j=smooth(.48,.91,t);
 const x=mix(mix(349,397,h),240,j)-162*v;
 const y=mix(mix(630,170,h),90,j)-22*sin(PI*v)+v*2;
 const r=36+26*j-26*v,fade=smooth(.18,.32,t)*(1-smooth(1.19,1.36,t));
 const a=fade*smooth(.78,1.02,Math.hypot((x-p.cx)/(p.rx+.75*r),(y-p.cy)/(p.ry+.75*r)));
 c.save();c.globalAlpha=a;
 for(let i=1;i<6;i++){
  const at=t-.047*i;
  const s=smooth(.18,.61,at),f=smooth(.48,.91,at),z=smooth(.86,1.31,at);
  const xx=mix(mix(349,397,s),240,f)-162*z+sin(i*3)*9,yy=mix(mix(630,170,s),90,f)-22*sin(PI*z)+z*2;
  if(Math.hypot(x-xx,y-yy)<r||at<.22||Math.hypot((xx-p.cx)/(p.rx+9),(yy-p.cy)/(p.ry+9))<1.02)continue;
  c.save();c.translate(xx,yy);c.globalAlpha*=.87-i*.11;film(c,7.5-i*.78,t);c.restore()
 }
 lightPool(c,x,y,r*1.53,'#85d6ff',.28);
 c.drawImage(logo,x-r,y-r,2*r,2*r);c.restore()
}
function flowTime(s){
 // One second for the gift, a longer quiet hold at the handwritten reveal.
 const t=clamp(s,0,9);return t<4.9?t-4:t<8.11?.9+.89*(t-4.9)/3.21:1.79+(t-8.11)*.795
}
function flowHalf(b){
   const group=2-abs((b.j+b.n*2)%5-2);
   const weight=.78+group*.232;
   return (1.48+2.45*b.r+.92*b.seed)*weight
}

function makeMembraneReady(){const ctx=document.createElement("canvas").getContext("2d");driftMembranes.set(0,makeMembrane(ctx,0));driftMembranes.set(1,makeMembrane(ctx,1))}

// Layers for a clear soap membrane. All shading is calculated locally from
// the normal of the sphere. The image seen through the centre is the scene.
let airy=true,airClock=0;
const driftMembranes=new Map();
function makeMembrane(c,grade){
 const S=288;
 const plate=(typeof document==="undefined")?new c.canvas.constructor(S,S):document.createElement("canvas");
 plate.width=plate.height=S;
 const ctx=plate.getContext('2d'),out=ctx.createImageData(S,S),pix=out.data;
 const exp2=(x)=>Math.exp(-x*x);
 let a=0,r=0,g=0,b=0;
 function deposit(v,R,G,B){
   if(v<=.0001)return;
   const h=1-v;
   r=r*h+R*v;g=g*h+G*v;b=b*h+B*v;a=a*h+v;
 }
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   const x=(i+.5-S/2)/(S*.492),y=(j+.5-S/2)/(S*.492);
   const d=Math.hypot(x,y);
   if(d>1.004)continue;
   const n=sqrt(max(0,1-d*d)),f=(1-n),h=Math.atan2(y,x);
   a=r=g=b=0;
   // Fine diffuse tint. The label has just enough blue shade to support
   // white lettering over a bright shoulder, but the hair still shows through.
   deposit((grade===2?.28:grade===1?.19:.031)*(1-smooth(.47,1,d)),30,48,103);
   deposit(.043+.27*f**1.45,174,207,245);
   deposit(.19*exp2((d-.865)/.138),202,229,255);
   const nw=exp2((x+.52)/.56)*exp2((y+.79)/.38);
   const sw=exp2((x+.49)/.56)*exp2((y-.76)/.43);
   const se=exp2((x-.56)/.4)*exp2((y-.78)/.33);
   const ne=exp2((x-.79)/.46)*exp2((y+.35)/.74);
   // A slowly changing hue around the rim. Leave gaps between the coloured bands.
   deposit(.83*nw*smooth(.52,1.01,d),255,124,173);
   deposit(.64*ne*smooth(.56,1.03,d),101,221,255);
   deposit(.71*sw*smooth(.59,.99,d),100,210,253);
   deposit(.82*se*smooth(.60,.99,d),255,161,208);
   deposit(.38*exp2((x-.14)/.48)*exp2((y+.91)/.18),255,234,203);
   deposit(.38*exp2((x+.88)/.24)*exp2((y-.1)/.57),122,178,220);
   // The reflected horizon bends upward across the underside.
   const horizon=.48-.102*x*x+.025*x,sky=smooth(horizon-.048,horizon+.042,y);
   deposit(sky*(.20+.41*exp2((y-.73)/.17))*(1-smooth(.8,1,d)),172,234,255);
   deposit(.17*exp2((y-horizon)/.028)*(1-smooth(.48,.91,d)),252,253,255);
   deposit(.37*exp2((y-.80)/.125)*exp2((x+.18)/.47),223,250,255);
   deposit(.23*exp2((d-.932)/.055),245,252,255);
   // Reflection of the soft, arched light above the bubble.
   const dome=smooth(-.17,-.8,y)*(1-smooth(.80,.96,d));
   deposit(dome*.48,211,233,255);
   const q=Math.hypot((x-.047)/.436,(y+.44)/.365);
   deposit(.38*(1-smooth(.35,1.14,q))*smooth(-.33,-.74,y),255,255,255);
   deposit(.48*exp2((q-.91)/.082)*smooth(-.47,-.76,y),255,255,255);
   deposit(.34*exp2((x+.63)/.162)*exp2((y+.49)/.225),255,229,242);
   const line=exp2((d-.982)/.018);
   deposit(line*(.24+.30*(.5+.5*sin(h*3.14))),246,252,255);
   deposit(smooth(.990,1,d)*.33,80,128,177);
   deposit(exp2((d-.961)/.052)*nw*.8,255,141,186);
   deposit(exp2((d-.968)/.037)*ne*.44,132,241,255);
   deposit(exp2((d-.967)/.037)*se*.61,255,169,200);
   deposit(exp2((d-.974)/.024)*exp2((x+.2)/.38)*smooth(.8,1,y)*.54,118,184,254);
   const k=(j*S+i)*4;
   pix[k]=r/a;pix[k+1]=g/a;pix[k+2]=b/a;pix[k+3]=255*a*(1-smooth(.993,1.003,d))
 }
 ctx.putImageData(out,0,0);return plate
}
function legacySkin(c,r,t,grade=0,phase=0){
 if(r<.66||c.globalAlpha<.001)return;
 if(!driftMembranes.has(grade))driftMembranes.set(grade,makeMembrane(c,grade));
 c.save();c.rotate(.041*sin(t*1.58+phase)+.023*cos(t*1.09+phase*1.27));
 const width=r/.984;
 c.drawImage(driftMembranes.get(grade),-width,-width,width*2,width*2);
 if(r>3.2){
  c.scale(r,r);
  const k=.029*sin(t*2.34+phase);
  c.lineCap='round';
  const arc=(radius,a,z,w,color)=>{
    c.beginPath();c.arc(0,0,radius,a+k,z+k);c.lineWidth=w;c.strokeStyle=color;c.stroke()
  };
  arc(.963,3.77,4.13,.035,'#fff1fae3');
  arc(.972,4.16,4.51,.021,'#fff5f6d9');
  arc(.964,4.98,5.78,.027,'#efffffc9');
  arc(.917,.72,1.56,.021,'#fff9fa8e');
  arc(.958,1.76,2.38,.025,'#dbffffc9');
  c.fillStyle='#ffffffcf';c.beginPath();
  c.ellipse(-.661+k,-.537-k,.048,.106,.62,.0,PI*2);c.fill();
  c.fillStyle='#ffffffd5';c.beginPath();c.arc(-.57+k,-.646-k,.025,0,2*PI);c.fill();
  c.fillStyle='#efffffce';c.beginPath();c.ellipse(.797,-.261+k,.022,.063,-.42,0,2*PI);c.fill();
  if(r<9)arc(.89,0,2*PI,.66/r,'#eaf9ff8c')
 }
 c.restore()
}


// A translucent film, with diffuse reflections above and below the pair of
// specular highlights. The foreground is never flattened into the material.
let softLook=true,clearLook=true;
const bend={x:0,y:0,vx:0,vy:0,light:0,edge:-.72,active:false};
const airyPlates=new Map();
function silkyPlate(c,mint=false,clear=false){
 // The largest shell is ~47 units in radius at 1080/405 px per unit.
 // Keep the main reflection crisp, while the small mint beads need less.
 const N=mint?152:256,unit=N/2.72;
 const plate=typeof document==='undefined'?new c.canvas.constructor(N,N):document.createElement('canvas');
 plate.width=N;plate.height=N;
 const ctx=plate.getContext('2d'),data=ctx.createImageData(N,N),rgba=data.data;
 const G=v=>Math.exp(-v*v),spot=(x,y,w,h)=>Math.exp(-x*x/(w*w)-y*y/(h*h));
 let ar,ag,ab,a;
 function pigment(t,R,G,B){
  if(t<.00008)return;
  const d=1-t;
  ar=ar*d+R*t;ag=ag*d+G*t;ab=ab*d+B*t;a=a*d+t
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=(i+.5-N*.5)/unit,y=(j+.5-N*.5)/unit;
   const d=Math.sqrt(x*x+y*y);if(d>1.345)continue;
   const phi=Math.atan2(y,x);
   // Minute asymmetry of a floating film instead of a geometric button outline.
   const z=d*(1+.009*sin(3*phi+.5)+.003*cos(phi*4-1)),inside=1-smooth(.95,1.017,z);
   ar=ag=ab=a=0;
   const m=spot(x+.68,y+.63,.55,.48),per=spot(x-.72,y-.61,.40,.44);
   const rim=G((z-.966)/.078);
   const low=spot(x-.03,y-.82,.84,.29),west=spot(x+.87,y,.29,.9);
   pigment(.105*G((z-.994)/.182),153,207,255);
   // Defocused second reflections in the direction of the window.
   pigment(.30*G((z-1.075)/.133)*m,119,187,254);
   pigment(.19*G((z-1.123)/.116)*per,175,157,252);
   pigment(.135*G((z-1.023)/.069)*spot(x+.35,y-.99,.6,.32),131,201,255);
   pigment(.32*G((z-.87)/.202),163,211,255);
   pigment(.25*inside*west,130,159,255);
   pigment(.42*inside*G((z-.84)/.129)*(.5-.45*sin(phi*2+.2)),176,176,250);
   pigment(inside*.28*spot(x+.27,y+.23,.63,.82),181,248,255);
   pigment(inside*.22*spot(x-.58,y-.19,.67,.62),255,195,239);
   pigment(inside*(mint?.385:.235)*spot(x-.08,y-.37,.59,.55),mint?78:199,mint?255:249,mint?212:132);
   pigment(inside*.21*spot(x+.23,y-.51,.5,.43),113,252,225);
   pigment(inside*.25*spot(x-.19,y+.59,.59,.32),248,254,255);
   pigment(.37*rim,141,198,255);
   pigment(.48*G((z-.954)/.047)*spot(x+.13,y+.96,.68,.21),126,146,249);
   pigment(.31*rim*spot(x+.58,y-.72,.46,.53),121,164,254);
   pigment(.68*G((z-.842-.022*x)/.077)*low,mint?188:255,mint?158:130,mint?252:179);
   pigment(.80*G((z-.866)/.052)*spot(x+.60,y-.60,.18,.25),mint?223:255,mint?173:155,mint?255:92);
   pigment(.73*G((z-.901)/.042)*spot(x+.55,y-.73,.21,.21),255,242,167);
   pigment(.44*G((z-.93)/.027)*spot(x+.57,y-.7,.28,.32),255,255,249);
   pigment(.56*G((z-.92)/.045)*spot(x-.69,y-.65,.49,.31),145,252,255);
   pigment(.56*G((z-.845)/.055)*spot(x+.54,y+.66,.38,.27),156,238,255);
   pigment(.83*G((z-.839)/.022)*spot(x+.58,y+.62,.32,.26),242,255,255);
   pigment(.9*G((z-.889)/.022)*spot(x-.744,y-.508,.17,.27),249,255,255);
   pigment(.69*G((z-.873)/.019)*spot(x+.33,y+.8,.39,.19),232,249,255);
   pigment(.46*G((z-.962)/.022)*spot(x-.37,y+.89,.46,.27),195,230,255);
   pigment(.49*G((z-.997)/.022)*spot(x+.192,y-.99,.27,.09),212,240,255);
   if(a>.0001){
     const k=(j*N+i)*4;rgba[k]=ar/a;rgba[k+1]=ag/a;rgba[k+2]=ab/a;
     // Preserve reflected highlights and the prismatic rim, but let the
     // scene show through the centre and narrow the defocused outer halo.
     const opacity=clear?(.365+.565*smooth(.41,.89,z))*(1-.46*smooth(1.005,1.23,z)):1;
     rgba[k+3]=255*a*(1-smooth(1.205,1.345,z))*opacity
   }
 }
 ctx.putImageData(data,0,0);return plate
}
function veilStar(c,x,y,r,s,slant=-.17){
 if(s<=.003||r<=0)return;
 c.save();c.translate(x,y);c.rotate(slant);
 c.globalAlpha*=clamp(s);
 lightPool(c,0,0,r*1.63,'#f6fcff',.45,.8);
 lightPool(c,.27*r,.04*r,2.36*r,'#aafcff',.43,.067);
 lightPool(c,-1.3*r,0,r*1.88,'#ffa6bb',.38,.084);
 c.fillStyle='#fffefa';c.scale(1.43,.94);inkStar(c,0,0,r,.02);
 c.beginPath();c.arc(0,0,.147*r,0,2*PI);c.fill();c.restore()
}
function softFilm(c,r,t,grade=0,phase=0){
 if(r<.6||c.globalAlpha<.002)return;
 const main=grade===3, pal=grade===1||phase>1.1&&phase<2.1||phase>5.1&&cos(phase*3)<0;
 const px=(clearLook?2:0)+(pal?1:0);
 if(!airyPlates.has(px))airyPlates.set(px,silkyPlate(c,pal,clearLook));
 const a=c.globalAlpha;
 c.save();
 const vx=main?clamp(bend.vx*.001,-.085,.085):0;
 c.rotate(.072*sin(1.98*t+phase)+.063*sin(.91*t+1.8*phase)+vx);
 c.globalAlpha=a*(main?.945:grade===1?.89:.84);
 c.drawImage(airyPlates.get(px),-1.36*r,-1.36*r,2.72*r,2.72*r);
 if(r>5){
  const u=sin(1.72*t+phase)*.115,v=.5+.5*cos(2.54*t+phase);
  const glint=(ang,start,width,len,alpha,color)=>{
    c.globalAlpha=a*alpha;c.strokeStyle=color;c.lineWidth=Math.max(.38,width*r);c.lineCap='round';
    c.beginPath();c.arc(0,0,start*r,ang-len,ang+len);c.stroke()
  };
  glint(3.98+u,.89,.028,.098,.63+.18*v,'#f5feff');
  glint(4.19+u,.89,.02,.056,.68,'#c1f8ff');
  glint(.68-.82*u,.91,.023,.09,.69-.2*v,'#fffbed');
  glint(2.36+u,.862,.02,.087,.61,'#fff6ed');
  if(!main&&r<27){
    glint(3.86+u,.927,.044,.23,.61,'#c6fbff');
    glint(.98-u,.928,.036,.31,.45,'#ffedfa')
  }
  if(main){
    c.globalAlpha=a;
    const br=(x,d,b)=>Math.exp(-Math.pow((x-d)/b,2));
    const hit=.81*br(t,1.957,.115);
    const angle=2.31-.22*sin(t*2.17);
    veilStar(c,r*.86*cos(angle),r*.86*sin(angle),r*.36,hit,-.123);
    
  }
 }
 c.restore()
}
function membrane(c,r,t,grade=0,phase=0,featured=false){
 if(warmRoom&&iridescentGlass)return giftMembrane(c,r,t,grade,phase,featured);
 if(!softLook)return legacySkin(c,r,t,grade===3?0:grade,phase);
 softFilm(c,r,t,grade,phase)
}


// A bubble travelling the last few centimetres above the singer's shoulder.
// The same function drives the free bubble and the name; the handoff is geometric.
function earlyBubble(p,t,s=-1){
 const rail=new Side(p,s),land=rail.at(.665);
 const sideRoom=(s<0?p.cx-VIEW.left:VIEW.right-p.cx)-p.rx;
 const endR=clamp((sideRoom-12)/2,21.5,30.3);
 const endX=clamp(p.cx+s*(p.rx+sideRoom*.44),VIEW.left+endR+5,VIEW.right-endR-5);
 const endY=land.y-endR-3;
 const u=clamp((t-.18)/1.77),k=u*u*(3-2*u),breath=sin(PI*u);
 const m=smooth(1.03,1.95,t);
 const r=mix((1.34+.15*breath)*endR,endR,m)*(.67+.33*smooth(.15,.6,t));
 const dx=6.2*breath*sin(PI*(u+.065));
 const x=endX-s*(73*(1-k)-dx+6*breath*sin(2*PI*u));
 const y=endY+(190-22*u)*(1-k)+3.1*sin(2*PI*u)*breath;
 const squash=.018*sin(t*5.2)*breath;
 return {x:clamp(x,VIEW.left+r+3,VIEW.right-r-3),y,r,squash}
}
function driftEntry(c,p,t){
 if(softLook)return silkEntry(c,p,t);
 if(t<.18||t>2.84)return;
 const main=earlyBubble(p,t);
 function dab(x,y,r,al,phase,squash=0){
   if(r<.25||al<=.001)return;
   c.save();c.globalAlpha*=al;c.translate(x,y);c.scale(1+squash,1-squash);
   membrane(c,r,t,0,phase);c.restore()
 }
 if(t<1.44)dab(main.x,main.y,main.r,smooth(.18,.48,t),0,main.squash);
 const a=clamp(t-.23,0,2.6),b=clamp(t-.38,0,2.6);
 // The leading, smaller sphere lifts away first. The second has a longer
 // interval before it leaves the group and slides out of focus.
 const smallX=main.x+main.r*1.38+6.4*sin(3.18*t);
 const smallY=main.y-main.r*.82-34*smooth(.76,1.84,t)+2.7*cos(2*a);
 const mediumX=main.x+main.r*1.56+5*sin(3.31*b)+18*smooth(1.25,2.18,t);
 const mediumY=main.y+main.r*1.28+3*sin(2.7*t)-37*smooth(1.88,2.87,t);
 dab(smallX,smallY,16.1*(.86+.14*sin(a*3))*smooth(.2,.6,t),smooth(.22,.55,t)*(1-smooth(1.22,1.74,t)),1.82);
 dab(mediumX,mediumY,30.8*(.91+.09*sin(b*2.4))*smooth(.36,.78,t)*(1-.37*smooth(1.39,2.47,t)),smooth(.37,.71,t)*(1-smooth(1.76,2.48,t)),2.34,.016*sin(b*5))
}
function driftMain(main,p,cue,s,land,foam){
 if(!cue||!airy)return;
 if(softLook)return silkMain(main,p,cue,s,land,foam);
 const a=airClock,time=cue.caught?cue.air:0;
 const m=earlyBubble(p,a,s),lift=smooth(0,1.38,time);
 const free=clamp(time/1.75),dy=clamp((m.y-(p.cy-36))*.61,91,140);
 const r=cue.caught?mix(m.r,main.r,smooth(0,.44,time)):m.r;
 const carry=clamp((time-.12)/1.45);
 const endX=clamp(p.cx+s*(p.rx+r+3.4),VIEW.left+r+4,VIEW.right-r-4);
 const u=sin(PI*free);
 main.x=clamp(mix(m.x,endX,smooth(.02,.82,time))+s*(4.5*sin(5.4*time))*u,VIEW.left+r+3,VIEW.right-r-3);
 const pulse=sin(PI*clamp((a-1.86)/.42));
 main.y=m.y+1.7*pulse-dy*(.76*lift+.24*free)-6*sin(PI*carry)-2.6*main.wind-3*main.voice;
 main.r=r;main.squash=m.squash+.058*pulse-.023*u;
}
function driftJoin(c,p,shapes,q){
 const t=q.age;
 if(!(t>0&&t<.68))return;
 for(const bubble of shapes){
  if(!bubble.label)continue;
  const sign=bubble.x<p.cx?-1:1;
  for(let i=0;i<2;i++){
    const u=clamp((t-i*.075)/.58);
    if(!u||u===1)continue;
    const r=(i?5.1:10.3)*(1-.51*u);
    const alpha=smooth(.05,.29,u)*(1-smooth(.55,1,u));
    const x=clamp(bubble.x+sign*((i?-11:11)+6*sin(3.7*u)),VIEW.left+r+2,VIEW.right-r-2);
    const y=bubble.y-bubble.r*.84-(i?47:81)*u;
    c.save();c.globalAlpha*=alpha;c.translate(x,y);membrane(c,r,t,0,i*3);c.restore()
  }
 }
}

// The simulation is sampled on a timeline. A separate spring lets the viewer
// nudge the bubble even while paused. Paint never integrates the spring.
const grabList=[];
let buttonDown=false,txAim=0,tyAim=0;
function restFilm(){
 Object.assign(bend,{x:0,y:0,vx:0,vy:0,light:0,active:false,key:'main',edge:-.74});
 txAim=tyAim=0;buttonDown=false
}
restFilm();
function catchFilm(key,theta=-.7){
 restFilm();bend.active=true;bend.key=key;buttonDown=true;
 bend.vx=-54*cos(theta);bend.vy=-82-40*sin(theta);
 bend.edge=theta;bend.light=1
}
function guideFilm(dx,dy){
 const d=Math.hypot(dx,dy),m=d?Math.tanh(d/34)*26/d:0;
 txAim=dx*m;tyAim=dy*m;
 if(d>3)bend.edge=Math.atan2(dy,dx);
 bend.light=Math.max(bend.light,.48)
}
function looseFilm(){buttonDown=false;txAim=tyAim=0;bend.light=Math.max(.68,bend.light);bend.vy-=43}
function stepFilm(dt){
 if(!bend.active)return;
 const count=Math.ceil(clamp(dt,.0001,.12)*150),step=clamp(dt,.0001,.12)/count;
 const k=buttonDown?428:171,fr=buttonDown?34:16.9;
 for(let i=0;i<count;i++){
   bend.vx+=((txAim-bend.x)*k-fr*bend.vx)*step;
   bend.vy+=((tyAim-bend.y)*k-fr*bend.vy)*step;
   bend.x+=step*bend.vx;bend.y+=step*bend.vy;
   bend.light*=Math.exp(-step*(buttonDown?3.4:5.95))
 }
 if(!buttonDown&&Math.hypot(bend.x,bend.y,bend.vx*.05,bend.vy*.05)<.036&&bend.light<.01)restFilm()
}
function adjustFilm(x,y,r,key){
 const z=key===bend.key?1:key==='main'?.08:.17;
 const limit=r/(r+12)*z;
 const deltaX=limit*bend.x,deltaY=limit*bend.y;
 const cx=clamp(x+deltaX,VIEW.left+r+1,VIEW.right-r-1);
 const cy=clamp(y+deltaY,r+2,718-r);
 const deform=z*clamp((bend.vy-bend.vx)*.00032,-.04,.04);
 return {x:cx,y:cy,r,squash:deform}
}
function noteFilm(key,x,y,r){
 if(softLook&&r>=6)grabList.push({key,x:x-37.5,y,r})
}
function flick(c,key,r){
 if(!softLook||key!==bend.key||!bend.active||bend.light<.015)return;
 const a=bend.edge;
 veilStar(c,r*.88*cos(a),r*.88*sin(a),r*.44,bend.light,-.17);
 if(bend.light>.35){
   c.save();c.globalAlpha*=.62*(bend.light-.35);
   c.strokeStyle='#e1fbff';c.lineWidth=1.2;c.lineCap="round";
   c.beginPath();c.arc(0,0,r*(1.24-.21*bend.light),a-.64,a+.64);c.stroke();c.restore()
 }
}
// The bubble's lower ellipse sits tangent to the sloped shoulder. Sample the
// local tangent twice to resolve the point of contact on the curved sleeve.
function silkContact(rail,x,r,squash){
 const rx=r*(1+squash),ry=r/(1+squash);
 const dist=(x-rail.p.cx)*rail.s;
 let u=clamp((dist-rail.start)/rail.span);
 for(let i=0;i<2;i++){
   const k=rail.slope(u)*rx;
   u=clamp((dist-rx*k/sqrt(k*k+ry*ry)-rail.start)/rail.span)
 }
 const point=rail.at(u),dx=clamp((x-point.x)/rx,-1,1);
 return {x:point.x,y:point.y,cy:point.y-ry*sqrt(1-dx*dx),angle:rail.s*Math.atan(rail.slope(u))}
}
function silkPath(p,t,s=-1){
 const track=new Side(p,s),space=(s<0?p.cx-VIEW.left:VIEW.right-p.cx)-p.rx;
 const R=clamp((space-11)/2,21,31);
 const u=clamp((t-.125)/1.56),br=sin(PI*u),lead=.20*u+.80*u*u*(3-2*u);
 const r=R*(1+.50*(1-smooth(.81,1.78,t)))*(.83+.17*smooth(.14,.52,t));
 const homeX=p.cx+s*clamp(track.start+.73*track.span+.30*R,p.rx+.89*R,track.end+.35*R);
 const x=clamp(homeX-s*(77*(1-lead)+br*(10.6*cos(5.85*u)-4.2)),VIEW.left+r+3,VIEW.right-r-3);
 const elapsed=max(0,t-LAND_AT);
 const compression=.245*exp(-8.7*elapsed)*sin(21.8*elapsed);
 const squash=.018*br*sin(t*5.7)+compression;
 const contact=silkContact(track,x,r,squash);
 // Lift from below the camera, crest above the sleeve and fall under
 // gravity. The first contact and the controller's 'land' event coincide.
 const arc=R*.84;
 const crest=1.53;
 const h=t<crest?mix(187,-arc,smooth(.135,crest,t)):
   -arc*(1-clamp((t-crest)/(LAND_AT-crest))**2);
 const bounce=R*.21*sin(PI*clamp((elapsed-.072)/.26));
 return {x,y:contact.cy+h-bounce,r,squash,contact}
}
function silkEntry(c,p,t){
 if(t<.135||t>2.95)return;
 const side=p.cx-VIEW.left-p.rx<68&&p.cx<240?1:-1;
 const f=silkPath(p,t,side);
 function draw(key,q,alpha,phase){
  if(alpha<.002)return;
  const a=adjustFilm(q.x,q.y,q.r,key);
  c.save();c.globalAlpha*=alpha;c.translate(a.x,a.y);
  const e=(q.squash||0)+a.squash;
  c.scale(1+e,1/(1+e));
  membrane(c,a.r,t,key==='main'?3:0,phase);if(key==='main')carriedWave(c,a.r,t);flick(c,key,a.r);
  c.restore();
  if(alpha>.21)noteFilm(key,a.x,a.y,a.r)
 }
 if(t<1.44)draw("main",f,smooth(.135,.54,t),0);
 const b=clamp((t-.29)/1.99),h=clamp((t-.22)/1.76);
 const lift=u=>.42*u+.58*u*u*(3-2*u);
 const pathX=(d,z)=>p.cx+side*(22+d*lift(z)-7*sin(6.2*z));
 const s={x:pathX(76,h),y:582-167*lift(h)-23*h,
   r:(17.4-3*h)*(.63+.37*smooth(.18,.54,t)),squash:.018*cos(h*7.4)};
 const m={x:pathX(89,b),y:677-167*lift(b)-32*b,
   r:(29.8-7.2*b)*(.76+.24*smooth(.32,.78,t)),squash:.02*sin(b*7.5)};
 const clearFace=v=>smooth(.90,1.12,Math.hypot((v.x-p.cx)/(p.rx+v.r),(v.y-p.cy)/(p.ry+v.r)));
 draw('ahead',s,smooth(.21,.59,t)*(1-smooth(1.19,1.835,t))*clearFace(s),1.8);
 draw('after',m,smooth(.36,.79,t)*(1-smooth(1.74,2.48,t))*clearFace(m),2.38)
}
function silkMain(main,p,cue,s,land,foam){
 const m=silkPath(p,airClock,s);
 const t=cue.caught?max(0,airClock-cue.caughtAt):0;
 const active=cue.caught;
 const accent=cue.boost?airClock-cue.boostAt:cue.catchKind==='flow'?-1:t;
 const kick=accent<0?0:sin(PI*clamp(accent/.66));
 const z=clamp((t-.055)/1.58),lift=.31*z+.69*smooth(0,1,z);
 const spring=active?.164*exp(-6.35*t)*sin(18.4*t):0;
 const launch=active?sin(PI*clamp((t-.061)/.51)):0;
 const dy=clamp((m.y-p.cy+33)*.62,78,133);
 const anchor=foam?.anchor||p,shoulder=s<0?'ly':'sy';
 const lagX=clamp(anchor.cx-p.cx,-17,17)*(.22+.6*lift);
 const lagY=clamp(anchor[shoulder]-p[shoulder],-16,16)*(.15+.71*lift);
 // The resting name springs up automatically or follows the host gesture. The first
 // impulse springs off the point of contact; voice then drives the lift.
 const scale=foam?.switchSize??1;
 const rad=mix(m.r*scale,main.r*.97,smooth(0,.52,t));
 const x=m.x+lagX+s*(2.65*sin(4.82*t)*sin(PI*z)+3.2*launch-1.4*z);
 const swell=main.wind*1.86+1.36*main.voice;
 const depart=cue.sent&&!cue.caught?smooth(0,.48,cue.age):0;
 const y=m.y+lagY-dy*lift-4.1*sin(PI*z)-swell+m.r*(spring-.48*launch-.78*kick-depart);
 const pos=adjustFilm(x,y,rad,'main');
 main.squash=clamp(m.squash+spring-.046*launch-.015*sin(PI*z)+pos.squash,-.12,.20);
 const spread=rad*(1+main.squash);
 const bottom=abs(pos.y-p.cy)-rad/(1+main.squash);
 const safeX=p.cx+s*(p.rx*(1-smooth(.71,1.08,bottom/p.ry))*.94+spread);
 const guard=smooth(1.25,1.63,airClock);
 const limit=s<0?min(pos.x,safeX):max(pos.x,safeX);
 main.x=clamp(mix(pos.x,limit,guard),VIEW.left+spread+2,VIEW.right-spread-2);
 main.y=pos.y;main.r=rad;main.glyphSize=min(main.glyphSize,rad);
 main.contact=m.contact;
 main.rebound=active?(cue.boost?accent:t):-1;
 if(airClock>=1.44&&!(cue.sent&&cue.age>.27))noteFilm('main',main.x,main.y,main.r)
}
// A line of light spreads along the actual sleeve on the spring and on a later
// gesture. No extra particles, texture allocation or screen blur.
function shoulderRipple(c,q){
 const t=q.rebound;
 if(!(t>0&&t<.54&&q.contact&&q.r>9))return;
 const f=t/.54,a=smooth(0,.13,f)*(1-smooth(.31,1,f)),width=q.r*(.24+1.12*(1-(1-f)**2));
 c.save();c.translate(q.contact.x-q.x,q.contact.y-q.y);c.rotate(q.contact.angle);
 c.globalAlpha*=a;c.lineWidth=1.55;c.lineCap='round';
 const shine=c.createLinearGradient(-width,0,width,0);
 shine.addColorStop(0,'#8adfff00');shine.addColorStop(.24,'#80efff');
 shine.addColorStop(.50,'#ffffff');shine.addColorStop(.77,'#ffc6eb');shine.addColorStop(1,'#ffecbe00');
 c.strokeStyle=shine;
 c.beginPath();c.moveTo(-width,1.8);
 c.quadraticCurveTo(0,-3.5,width,1.8);c.stroke();
 veilStar(c,-width*.68,-1,5.8,.92,.05);
 veilStar(c,width*.75,-1,3.9,.86,-.15);
 c.restore()
}


// The five enamel marks follow the same breathing film as the touch target.
// By contact they have moved to the baseline of the live nickname meter.
let prismCue=true;
function carriedWave(c,r,t,q=null){
 if(!prismCue || t<.14 || t>=1.93 || r<3)return;
 const settle=smooth(1.24,1.842,t),show=smooth(.145,.375,t);
 const pulse=(center,width)=>Math.exp(-(((t-center)/width)**2));
 const drift=.064*sin(3.13*t);
 const pop=pulse(.577,.137),echo=pulse(.893,.12),twinkle=pulse(.678,.16);
 const arrive=(1-settle)*show;
 c.save();
 const op=c.globalAlpha;
 const halo=c.createRadialGradient(0,0,.09*r,0,0,.94*r);
 halo.addColorStop(0,'#343ab29c');halo.addColorStop(.59,'#5160d760');halo.addColorStop(1,'#886cf000');
 c.globalAlpha=op*arrive*(.8+.2*pop);
 c.fillStyle=halo;c.beginPath();c.arc(0,0,r,0,2*PI);c.fill();
 if(twinkle>.015){
   c.globalAlpha=op;
   veilStar(c,r*.728,r*(-.63+drift),r*.316,twinkle*.92,-.196)
 }
 const pt=q?q.glyphSize/30:r/30;
 c.translate(0,settle*10.6*pt);
 c.rotate((.09+drift)*(1-settle));
 const width=mix(r*.17,2.53*pt,settle);
 const step=mix(r*.258,4.08*pt,settle);
 c.globalAlpha=op*show*(1-smooth(1.832,1.93,t));
 c.shadowColor='#242061b0';c.shadowBlur=r*.11;c.shadowOffsetY=.72;
 c.lineCap='round';
 for(let n=-2;n<=2;n++){
   const v=2-Math.abs(n);
   const amp=.115+.133*v;
   const h0=r*amp*(.76+.24*show+pop*(.11+.141*v)+echo*.27*(2-v));
   const h1=pt*(1.93+v*1.34+(q?q.voice*(.72+1.05*cos(n*1.07+4*q.phase)**2):0));
   const h=mix(h0,h1,settle);
   c.lineWidth=width;c.strokeStyle='#fff';
   const y=-n*.022*r*(1-settle); c.beginPath();c.moveTo(step*n,y-h);c.lineTo(step*n,y+h);c.stroke();
 }
 c.restore()
}

