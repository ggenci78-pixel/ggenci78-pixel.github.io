// Glass stays registered to the viewer, not to the lettering or the skin.
const steamState={
 rare:false,hit:Infinity,dot:null,lines:[],manual:false,voice:null,
 plate:null,layer:null,preview:null,live:false,fonts:new Map()
};
function steamCanvas(c,w,h){
 const a=typeof document==='undefined'?new c.canvas.constructor(w,h):document.createElement("canvas");
 a.width=w;a.height=h;return a
}
function condensation(c) {
 if(steamState.plate)return steamState.plate;
 // Texture is in glass space. The opening is carved later, so the grain
 // doesn't chase a moving face. Compute grain once, at logical resolution.
 const W=486,H=864,plate=steamCanvas(c,W,H),ctx=plate.getContext('2d');
 const n=seeded(3480171),cell=Array.from({length:65536},()=>n()-.5);
 const noise=(x,y)=>{
   let u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
   a*=a*(3-2*a);b*=b*(3-2*b);const j=(u+(v<<8))&65535;
   return mix(mix(cell[j],cell[(j+1)&65535],a),mix(cell[(j+256)&65535],cell[(j+257)&65535],a),b);
 };
 const pic=ctx.createImageData(W,H),data=pic.data;
 for(let j=0;j<H;j++){
   const y=j/1.2,low=smooth(284,707,y);
   for(let i=0;i<W;i++){
     const x=i/1.2,k=(j*W+i)*4;
     const roll=noise(x/78,y/69),curl=noise(x/22,y/21),fine=noise(x/5,y/6);
     const air=roll*.65+curl*.25+fine*.1;
     const crown=1-smooth(103,241,y+air*84+curl*28);
     const scatter=n()-.5,texture=air*32+fine*5+scatter*17;
     const bl=clamp(.12+(x-40)/354+.21*roll+.047*curl);
     const top=1-smooth(44,210,y);
     const ray=.5+.5*Math.cos(x*.021+y*.008+roll*.52);
     const strength=.545-.22*low+.259*crown+.066*ray+air*.17+fine*.043;
     const a=clamp(strength+(scatter*.12+.055*curl)*strength,0,.961);
     data[k]  =169+53*bl+10*top+texture+9*ray;
     data[k+1]=214-10*bl+9*top+texture+8*ray;
     data[k+2]=239+texture*.74+6*top;
     if(!iridescentGlass){
       data[k]=239+texture*.83+6*top;data[k+1]=225+texture*.8+7*top;
       data[k+2]=206+texture*.8+11*top
     }
     data[k+3]=Math.round(255*a)
   }
 }
 ctx.putImageData(pic,0,0);
 ctx.save();ctx.scale(1.2,1.2);
 for(let i=0;i<2850;i++){
   const x=n()*405,y=n()*708,z=n(),r=.19+.8*z*z*z;
   const alpha=(.08+n()*.32)*(1-.35*smooth(310,565,y));
   ctx.fillStyle='#405475';ctx.globalAlpha=alpha*.67;ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
   ctx.fillStyle='#ffffff';ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(x-.14*r,y+.68*r,r*.72,0,2*PI);ctx.fill()
 }
 ctx.restore();
 steamState.plate=plate;return plate
}
const slidingBeads=(()=>{
 const rng=seeded(481001),beads=[];
 for(let i=0;i<254;i++){
   const x=38+404*rng(),y=719*rng(),s=rng();
   const across=y<168&&Math.abs(x-240)<145;
   const r=(.51+1.51*s**4+(i%11===0?1.51+rng()*2.5:0))*(across?.81:1);
   beads.push({x,y,r,seed:rng(),born:rng()*.815,alpha:(.49+.44*rng())*(across?.61:1)})
 }
 return beads
})();
function mirrorDrop(ctx,x,y,r,a=1,trail=0,lean=-.29){
 if(a<.008||r<.15)return;
 ctx.save();ctx.translate(x,y);const op=ctx.globalAlpha*a;
 if(trail>.12){
    ctx.lineCap='round';ctx.beginPath();const drift=.84*Math.sin(x*.37+y*.013);ctx.moveTo(.62,-trail);ctx.bezierCurveTo(-1.65*drift,-trail*.71,1.8*drift,-trail*.38,0,0);
    ctx.strokeStyle='#275485';ctx.globalAlpha=op*.25;ctx.lineWidth=Math.max(.58,r*.98);ctx.stroke();
    ctx.strokeStyle='#daffff';ctx.globalAlpha=op*.55;ctx.lineWidth=Math.max(.24,r*.24);ctx.stroke()
 }
 ctx.scale(1,1+Math.min(.42,trail*.022));
 ctx.globalAlpha=op*.64;ctx.fillStyle='#3a5891';ctx.beginPath();ctx.arc(0,0,r,0,2*PI);ctx.fill();
 ctx.globalAlpha=op*.74;ctx.strokeStyle='#e0fbff';ctx.lineWidth=.45;ctx.stroke();
 ctx.globalAlpha=op;ctx.fillStyle='#d0fdff';ctx.beginPath();
 ctx.ellipse(.08*r,.5*r,.69*r,.32*r,lean,0,2*PI);ctx.fill();
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-r*.3,-r*.37,r*.25,0,2*PI);ctx.fill();ctx.restore()
}
function steamFit(ctx,name) {
 const cache=steamState.fonts;
 if(cache.has(name))return cache.get(name);
 const str=String(name??'').trim();
 const chars=typeof Intl!=='undefined'&&Intl.Segmenter?
     Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(str),a=>a.segment):Array.from(str);
 function bounds(text,plain=false){
   const script=!plain&&mirrorCursive(text),list=(script||mirrorFallback(ctx,text)||[]).filter(row=>row.length);
   let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
   for(const row of list)for(const [x,y] of row){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
   if(!list.length)return null;
   return {list,script:!!script,w:Math.max(8,xmax-xmin),h:Math.max(6,ymax-ymin),x:(xmax+xmin)/2,y:(ymax+ymin)/2}
 }
 const whole=bounds(str);
 const fallback={strokes:[],total:0,width:7,span:212,latin:false,label:str};
 if(!whole){cache.set(name,fallback);return fallback}
 // Keep all characters. Break once near the middle when a single line
 // would have to be smaller than the display's wet-edge detail.
 let groups=[whole];
 const shortAscii=/^[\u0020-\u007e]+$/.test(str)&&chars.length<=16;
 if(!shortAscii&&chars.length>8&&whole.w/whole.h>7.3) {
   let split=Math.ceil(chars.length/2);
   for(const j of [split,split+1,split-1,split+2,split-2]){
     if(/^[\s_\-.]$/.test(chars[j])){split=j+1;break}
   }
   const a=bounds(chars.slice(0,split).join('').trim(),!whole.script),b=bounds(chars.slice(split).join('').trim(),!whole.script);
   if(a&&b)groups=[a,b];
 }
 const two=groups.length>1,inkHeight=two?38:whole.script?81:78;
 const latin=groups.every(g=>g.script);
 const angle=two?-.019:latin?-.088:-.035,cs=Math.cos(angle),sn=Math.sin(angle);
 let total=0,span=0,width=Infinity;
 const strokes=[];
 for(const [part,g] of groups.entries()){
   const size=Math.min(g.script?1.59:1.04,(two?304:302)/g.w,inkHeight/g.h);
   const thick=g.script?clamp(6.43*size,2.34,10.6):clamp(7.25*size,1.59,8);
   width=Math.min(width,thick);span=Math.max(span,g.w*size);
   for(const s of g.list) {
     let last=null;
     if(strokes.length) total+=Math.min(10,130/g.list.length);
     strokes.push(s.map(([vx,vy])=>{
       const x=size*(vx-g.x),y=size*(vy-g.y)+(two?(part?24:-24):0);
       const m=[240+x*cs-y*sn,86+y*cs+x*sn];
       if(last)total+=Math.hypot(m[0]-last[0],m[1]-last[1]);
       last=m;return [...m,total]
     }))
   }
 }
 const res={strokes,total,width,span,latin,two};
 if(cache.size>=14)cache.delete(cache.keys().next().value);cache.set(name,res);return res
}
function steamTrace(shape,amount){
 const top=amount*shape.total,visible=[];
 if(amount<=0)return visible;
 for(const s of shape.strokes){
   if(!s.length||s[0][2]>top)break;
   let line=[s[0]];
   for(let i=1;i<s.length;i++){
     const a=s[i-1],b=s[i];
     if(b[2]>top){
       const u=clamp((top-a[2])/Math.max(.0001,b[2]-a[2]));
       line.push([mix(a[0],b[0],u),mix(a[1],b[1],u)]);
       break
     }
     line.push(b)
   }
   visible.push(line)
 }
 return visible
}

// Remove actual alpha, then retain the displaced water along each side.
// Both the automatic strokes and direct touches use this exact same brush.
function wipePath(c,paths,w,life=0,press=1,voice=null,compact=false){
 if(!paths.length)return;
 c.save();c.lineJoin=c.lineCap='round';
 c.beginPath();
 for(const s of paths){
   if(!s?.length)continue;
   c.moveTo(s[0][0],s[0][1]);
   if(s.length===1)c.lineTo(s[0][0]+.05,s[0][1]);
   for(let j=1;j<s.length;j++)c.lineTo(s[j][0],s[j][1])
 }
 const draw=(n,a,color)=>{c.lineWidth=Math.max(.28,n);c.globalAlpha=a*press;c.strokeStyle=color;c.stroke()};
 c.globalCompositeOperation='destination-out';
 draw(w*1.54,.13,'#000');draw(w*1.21,.25,'#000');
 c.globalCompositeOperation='source-over';
 draw(w*1.18,.21,'#4e77a6');
 c.save();c.translate(-.18,.65);draw(w+.64,.63,'#f7ffff');c.restore();
 c.globalCompositeOperation='destination-out';
 draw(w,.64,'#000');draw(w*.78,.94,'#000');
 c.globalCompositeOperation='source-over';
 if(compact){
   // On a small name, the four individual ridges and trailing beads
   // would fill in the counters. Keep a single cool wet edge instead.
   draw(w*.96,.72,iridescentGlass?'#25386d':'#553d3c');
   c.restore();return
 }
 if(w>5) {
   // Cool reflection in the cleared path. The warm room is darker than
   // the cobalt scene, so let the reflection tint the exposed background.
   if(warmRoom&&iridescentGlass)draw(.94*w,.54,'#283a82');
   // Parallel fine ridges of moisture, broken at changes of direction.
   for(const [edge,weight] of [[-.43,.52],[.47,.69],[.3,.25],[-.24,.15]]){
     c.beginPath();
     for(const line of paths) {
        for(let i=0;i<line.length;i++){
          const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)];
          const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.max(.001,Math.hypot(dx,dy));
          const p=line[i],r=w*(edge+.013*sin(i*.26));
          const x=p[0]-dy/len*r,y=p[1]+dx/len*r;
          if(!i||sin(.19*i+edge*11.2)<-.63)c.moveTo(x,y);else c.lineTo(x,y)
        }
     }
     draw(.29+w*.022,weight,'#edfdff')
   }
 }
 c.globalAlpha=1;
 // Condensation squeezed into pearled edge beads. Only a few collect enough to run.
 let k=0;
 for(const line of paths){
   let dist=0;
   for(let i=1;i<line.length;i++){
     const [x,y]=line[i],dx=x-line[i-1][0],dy=y-line[i-1][1];
     const d=Math.hypot(dx,dy);dist+=d;
     if(dist<4.6+Math.abs(Math.sin(k*9.6))*8.2||!d)continue;
     const s=sin((k+49)*24.613),t=sin((k+15)*1.713);
     dist=0;k++;
     const hand=t>0?1:-1;
     const drip=s>.905&&w>4;
     let r=drip?1.87+.48*t:.35+.63*abs(t);
     // Anchor real voice levels to distance along the finished glyph.
     // Growing a stroke or seeking back never moves a bead to another sample.
     if(voice){
       const u=clamp((line[i][2]??line[i-1][2]??0)/voice.total);
       r*=.73+.96*clamp(voice.levels[Math.round(u*(voice.levels.length-1))])
     }
     const off=Math.max(0,life-.17-(1+t)*.3);
     const shift=drip?Math.min(26,off*off*(5.61+.76*sin(2.19*k))):0;
     mirrorDrop(c,x+dy/d*hand*(w*.54+r*.35),y-dx/d*hand*(w*.54+r*.35)+shift,r,.89*press,shift)
   }
 }
 c.restore()
}
function trailCursor(c,paths,w,a,manual=false) {
 if(!paths.length||a<.01)return;
 const [x,y]=paths.at(-1).at(-1);
 c.save();c.globalAlpha*=a;
 lightPool(c,x,y,1.91*w,'#f8feff',.48,.88);
 c.beginPath();c.arc(x,y,.56*w,0,PI*2);
 c.lineWidth=.8;c.strokeStyle='#ffffffb6';c.stroke();
 mirrorDrop(c,x-.21*w,y+.39*w,Math.max(1.7,w*.265),.94);
 if(manual)veilStar(c,x+.26*w,y-.26*w,w*.77,.77,-.13);
 c.restore()
}
// Fit actual stroke bounds independently so a short CJK name stays as tall
// as the adjoining cursive names. Keep slots stable even for duplicate names.
function fitInscription(d,name,width,height){
 const shape=steamFit(d,name);
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const line of shape.strokes)for(const [x,y] of line){
   l=min(l,x);r=max(r,x);t=min(t,y);b=max(b,y)
 }
 if(shape.label){l=90;r=390;t=59;b=113}
 const scale=min(width/(r-l+shape.width),height/(b-t+shape.width));
 return {shape,dx:(l+r)/2,dy:(t+b)/2,scale}
}
function groupInscriptions(d,q,board){
 if(q.shared.length>=4){
   // Two centred rows share the same frame, even with an odd attendance.
   // Keep a half-slot inset on the short row rather than stretching it.
   const cols=Math.ceil(q.shared.length/2),pitch=370/cols;
   const height=(cols===5?28:31)*board.size;
   const center=board.below?board.center:Math.max(104,board.center+17);
   return q.shared.map(({key,name},i)=>{
     const second=i>=cols,n=second?q.shared.length-cols:cols;
     const x=240+(i%cols-(n-1)*.5)*pitch;
     const cy=center+(second?1:-1)*(height+11)*.5;
     return {...fitInscription(d,name,pitch-11,height),key,name,x,cy,start:.36+.088*i};
   })
 }
 const people=q.shared.slice(0,3),n=min(3,max(q.sharedSlots||0,people.length)),pitch=380/n;
 const height=(n===2?57:49)*board.size;
 const cy=board.below?board.center:board.center+19;
 return people.map(({name,ink},i)=>({
   ...fitInscription(d,name,pitch-14,height),x:50+(i+.5)*pitch,cy,start:ink??(.35+i*.21)
 }))
}
function sharedMirror(d,q,board,age){
 if(age<=.35)return;
 const compact=q.shared.length>=4;
 if(board.slots?.length!==q.shared.length||compact&&board.slots.some((s,i)=>s.key!==q.shared[i].key||s.name!==q.shared[i].name)){
   board.slots=groupInscriptions(d,q,board)
 }
 const slots=board.slots;
 for(const slot of slots){
   const {shape,x,cy,dx,dy,scale,start}=slot;
   const a=clamp((age-start)/(compact?1.17:1.68)),u=.38*a+.62*smooth(0,1,a);
   if(!u)continue;
   const paths=u>=1?shape.strokes:steamTrace(shape,u);
   d.save();d.translate(x,cy);d.scale(scale,scale);d.translate(-dx,-dy);
   if(shape.label){
     d.save();d.font='600 54px sans-serif';d.textAlign='center';d.textBaseline='middle';
     d.globalAlpha=u;d.globalCompositeOperation='destination-out';
     d.fillText(shape.label,240,86,300);
     if(compact){
       d.globalCompositeOperation='source-over';d.globalAlpha=.78*u;d.fillStyle='#25386d';
       d.fillText(shape.label,240,86,300)
     }
     d.restore()
   }
   wipePath(d,paths,shape.width,age-start-1.2,1,null,compact);
   if(!compact)trailCursor(d,paths,shape.width,smooth(0,.07,a)*(1-smooth(.92,1,a)));
   d.restore();
 }
}
function steamWindow(d,p,age,name,shared=false,compact=false){
 const cx=clamp(Number.isFinite(p?.cx)?p.cx:240,40,440);
 const cy=clamp(Number.isFinite(p?.cy)?p.cy:300,10,710);
 const rx=clamp(p?.rx||125,47,245),ry=clamp(p?.ry||135,53,304);
 const top=cy-ry,chin=cy+ry;
 const prev=steamState.board;
 // Lock the inscription to the glass once the first stroke arrives. If
 // there is no headroom, the low strip is safer than covering the eyes.
 if(!prev||prev.name!==name||!!prev.compact!==compact||prev.age>age+.1||age<(shared?.35:.6)){
   const below=compact?top<148&&chin<519:top<100&&chin<583;
   const center=below?(compact?clamp(chin+87,505,558):clamp(chin+138,507,614)):clamp(top*.5,59,89);
   const size=below?.94:clamp((top+12)/168,.70,1);
   steamState.board={below,center,size,name,age,compact}
 }
 const board=steamState.board;
 board.age=age;board.name=name;
 // Airy fog opens around the tracked eyes and nose. A glossy diagonal
 // reflection sweeps over the glass but never crosses the clear cutout.
 const v=age*.37,loc=172+154*Math.sin(v-.7);
 const g=d.createLinearGradient(loc-179,0,loc+107,102);
 g.addColorStop(0,'#fffffa00');g.addColorStop(.41,'#fffffa00');
 g.addColorStop(.55,'#faffff20');g.addColorStop(.66,'#f8ffff0a');g.addColorStop(1,'#fffaff00');
 d.fillStyle=g;d.fillRect(37.5,0,405,720);
 if(board.below){
   d.save();d.scale(1,.61);
   const patch=d.createRadialGradient(240,board.center/.61,4,240,board.center/.61,220);
   patch.addColorStop(0,'#f4f3ffe0');patch.addColorStop(.69,'#f5f3ffc9');patch.addColorStop(1,'#f8f8ff00');
   d.fillStyle=patch;d.fillRect(37.5,board.center/.61-220,405,440);d.restore()
 }
 d.save();d.globalCompositeOperation="destination-out";
 const breath=1+.062*Math.sin(age*1.21);

 // Pre-rasterize the alpha field. Keep all destination coordinates in
 // positive glass space so transformed Porter-Duff masks are never clipped
 // to the lower-right quadrant by canvas backends.
 if(!steamState.windowMask){
   const mask=steamCanvas(d,256,256),ctx=mask.getContext('2d');
   const pic=ctx.createImageData(256,256);
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
     const u=(x-127.5)/92,v=(y-127.5)/92;
     const r=Math.sqrt(u*u+v*v)+.011*Math.sin(u*10+v*4)*Math.cos(v*11);
     pic.data[(y*256+x)*4+3]=Math.round(255*(1-smooth(.58,1.31,r)))
   }
   ctx.putImageData(pic,0,0);steamState.windowMask=mask
 }
 const w=(rx+17)*breath*128/92,h=(ry+18)*breath*128/92;
 const x=cx-w,y=cy+15-h,X=Math.max(37.5,x),Y=Math.max(0,y);
 const dx=Math.min(442.5,cx+w)-X,dy=Math.min(720,cy+15+h)-Y;
 if(dx>0&&dy>0)d.drawImage(steamState.windowMask,(X-x)*128/w,(Y-y)*128/h,dx*128/w,dy*128/h,X,Y,dx,dy);
 d.restore();
 return {cx,cy,rx,ry,board}
}
function steamFinish(c,p,q,t,name) {
 const age=t-4,extra=steamState.manual?0:q?.extraMist||0;
 if(age<0||age>=5+extra)return;
 const reveal=smooth(.02,.69,age),fade=1-smooth(4.33+extra,4.98+extra,age);
 if(reveal*fade<.001)return;
 const gt=steamState;
 // Limit the fill rate for live feeds. Keep 2x for posters and offline renders.
 const reduced=gt.live===true&&c.canvas.width<970;
 const pane=reduced?(gt.preview||(gt.preview=steamCanvas(c,540,960))):(gt.layer||(gt.layer=steamCanvas(c,810,1440)));
 const d=pane.getContext('2d');
 d.save();d.clearRect(0,0,pane.width,pane.height);d.drawImage(condensation(c),0,0,pane.width,pane.height);
 d.scale(pane.width/405,pane.height/720);d.translate(-37.5,0);
 const count=!gt.manual&&Array.isArray(q?.shared)?q.shared.length:0;
 const shared=count>=2&&count<=10;
 const {cx,cy,rx,ry,board}=steamWindow(d,p,age,name,shared,shared&&count>=4);
 if(age<.92){
   d.save();d.globalCompositeOperation="destination-in";
   const breath=d.createRadialGradient(cx,cy,2,cx,cy-age*75,44+age*641);
   breath.addColorStop(0,'#fff');breath.addColorStop(.53,'#fff');breath.addColorStop(1,'rgba(255,255,255,'+smooth(.3,.92,age)+')');
   d.fillStyle=breath;d.fillRect(37.5,0,405,720);d.restore()
 }
 for(const b of slidingBeads){
    const k=age-b.born,r=b.r*(.45+.55*smooth(-.03,.64,k));
    const trail=r>2.35?Math.min(62,Math.pow(max(0,k-b.seed*2.9),1.69)*r*1.15):0;
    const y=b.y+trail,x=b.x+sin(k*.93+b.seed)*trail*.05;
    const opacity=smooth(.78,1.20,Math.hypot((x-cx)/(rx+21),(y-cy)/(ry+21)));
    if(opacity>.01)mirrorDrop(d,x,y,r,b.alpha*smooth(.03,.46,k)*opacity,trail)
 }
 const shape=shared?null:steamFit(d,name);
 const inscribe=()=>{
   d.translate(240,board.center);d.scale(board.size,board.size);d.translate(-240,-86)
 };
 let path,depth;
 if(shared){
   sharedMirror(d,q,board,age);
   if(gt.lines.length)wipePath(d,gt.lines,10.3)
 }else if(gt.manual){
   depth=10.3;
   const through=clamp((age-.51)/2.04);
   if(through<1){
     let total=0;
     const strokes=gt.lines.filter(line=>line.length).map((line,i)=>{
       if(i)total+=12;
       return line.map(([x,y],j)=>{
         if(j)total+=Math.hypot(x-line[j-1][0],y-line[j-1][1]);
         return [x,y,total]
       })
     });
     path=steamTrace({strokes,total},through);
   }else path=gt.lines;
   wipePath(d,path,depth,age-2.37);
   if(through<1)trailCursor(d,path,depth,1,true);
 }else{
   const t=clamp((age-.61)/1.72),u=.38*t+.62*smooth(0,1,t);
   d.save();inscribe();
   path=steamTrace(shape,u);depth=shape.width;
   if(shape.label){
     d.save();d.font='600 54px sans-serif';d.textAlign='center';d.textBaseline='middle';
     d.globalAlpha=u;d.globalCompositeOperation='destination-out';
     d.fillText(shape.label,240,86,300);d.restore()
   }
   const voice=q?.signature==='voice'&&gt.voice?.length&&shape.total>0?
     {levels:gt.voice,total:shape.total}:null;
   wipePath(d,path,depth,age-1.7,1,voice);
   trailCursor(d,path,depth,smooth(.0,.055,t)*(1-smooth(.96,1,t)));
   if(age>2.1&&path.length){
     const [x,y]=path.at(-1).at(-1),settle=smooth(2.12,2.67,age),drip=17*smooth(2.48,3.98,age);
     mirrorDrop(d,x+1.7,y+.47*depth+drip,settle*2.94,settle,drip)
   }
   d.restore();
   if(gt.lines.length)wipePath(d,gt.lines,10.3)
 }
 if(gt.drag)trailCursor(d,gt.lines,10.3,1,true);
 // A thin new veil of moisture gradually refills the oldest wiped areas.
 const settleAge=age;
 if(!shared&&settleAge>3.96&&!gt.drag){
   d.save();d.globalAlpha=.91*smooth(3.96,4.87,settleAge);
   const yy=gt.manual?355:board.center;
   const mist=d.createLinearGradient(37.5,yy-90,432,yy+130);
   const z=smooth(3.96,4.87,settleAge);
   mist.addColorStop(0,'#e2f5ffdf');mist.addColorStop(z*.86,'#e9f2ffbf');mist.addColorStop(Math.min(1,z*.86+.28),'#f3e8ff00');
   // Only refill the wiped areas, keeping the tracked face clear.
   const coat=(paths,w)=>{
     d.strokeStyle=mist;d.lineWidth=w*1.6;d.lineJoin=d.lineCap='round';d.beginPath();
     for(const line of paths){
       if(!line.length)continue;
       d.moveTo(line[0][0],line[0][1]);
       for(let i=1;i<line.length;i++)d.lineTo(line[i][0],line[i][1])
     }
     d.stroke()
   };
   if(gt.manual)coat(path,depth);
   else{d.save();inscribe();coat(path,depth);d.restore();if(gt.lines.length)coat(gt.lines,10.3)}
   d.restore()
 }
 d.restore();
 c.save();c.globalAlpha*=fade*reveal;
 c.drawImage(pane,37.5,0,405,720);
 if(!shared&&!gt.manual)tide.mirror(c,p,board,path,age,1,q?.signature==='voice'?gt.voice:null);
 c.restore()
}
function prismArc(c,x,y,X,Y,shift){
 const g=c.createLinearGradient(x,y,X,Y);
 for(const [i,color] of ['#69fffa','#6bc4ff','#ac8dff','#ff87ed','#ffb18d','#fff1b2','#73ffea'].entries())g.addColorStop(i/6,color);
 return g
}
function orbPoint(t) {
 const u=clamp((t-2.14)/1.91);
 return [393+6.1*sin(u*5.68),458-115*(.27*u+.73*smooth(0,1,u))-6.2*sin(u*6.28)]
}
function rainbowCatch(c,t) {
 const s=steamState,age=t-2.14;
 s.dot=null;
 if(!s.rare||age<0||t>5.13)return;
 const pop=t-s.hit,[x,y]=orbPoint(Math.min(s.hit,t));
 const light=smooth(0,.26,age)*(1-smooth(3.83,4.16,t));
 const r=(30.3+sin(age*5.87)*1.74)*(.64+.36*smooth(.03,.27,age));
 if(!iridescentGlass){
   const fade=pop<0?light:1-smooth(0,.38,pop);
   if(pop<0&&light>.28)s.dot={x:x-37.5,y,r:r+11};
   if(fade>.01){
     const a=pop<0?0:smooth(0,.38,pop);
     hollow(c,x,y,r*(1+a*.51),fade,t);
     for(let j=0;j<3;j++)hollow(c,x+(.46+j*.24)*r,y-r*(.92+.24*j)-a*38,4-j,fade,t)
   }
   return
 }
 if(pop<0){
   if(light<.002)return;
   s.dot=light>.28?{x:x-37.5,y,r:r+11}:null;
   c.save();c.globalAlpha*=light;c.translate(x,y);
   const f=smooth(.0,.57,age);c.scale(1+.037*sin(f*PI),1-.037*sin(f*PI));
   lightPool(c,0,0,r*1.57,'#a79bff',.54);membrane(c,r,t,3,1.76);
   c.rotate(sin(t*2.4)*.39);
   const arc=prismArc(c,-r*.93,-r*.41,r,.49*r,0);
   c.beginPath();c.arc(0,0,.94*r,0,2*PI);c.strokeStyle=arc;c.shadowColor='#feeaff';c.shadowBlur=5;c.lineWidth=3.45;c.stroke();
   c.shadowBlur=0;c.lineWidth=.83;c.strokeStyle='#fffaff';c.stroke();
   c.rotate(-sin(t*2.4)*.39);
   // A passing, lens-white echo of the sound mark reflected in this bubble.
   for(let j=-2;j<=2;j++){
     const h=(.093+.052*(2-abs(j))+.102*sin(age*5.2+j*.91)**2)*r;
     c.beginPath();c.lineCap='round';c.lineWidth=3.05;c.strokeStyle='white';
     c.moveTo(j*5.22,h);c.lineTo(j*5.22,-h);c.stroke()
   }
   veilStar(c,21,-19,12+2*sin(t*5),1,-.12);veilStar(c,-19,21,6.9,.86,.14);c.restore()
 }else if(pop<1.22){
   const u=clamp(pop/.45),g=smooth(0,1,u);
   if(u<1){
     c.save();c.globalAlpha*=1-g;c.strokeStyle=prismArc(c,x-35,y-20,x+35,y+30,0);c.lineWidth=2.6-.85*g;c.beginPath();c.arc(x,y,30+g*23,0,2*PI);c.stroke();
     veilStar(c,x,y,28*(1-g),1,-.21);
     for(let j=0;j<13;j++){
        const th=j*2.42,d=(19+45*g)*(.75+.34*sin(4*j));
        mirrorDrop(c,x+d*cos(th),y+d*sin(th)+g*8.2,1.3+1.2*cos(j*.53)**2,1-g)
     }c.restore()
   }
   for(let j=0;j<16;j++){
     const v=clamp((pop-j*.014)/.987),k=smooth(0,1,v);
     const X=x+19*sin(k*PI)-142*k**3,Y=y-(y-119)*k;
     if(v<=.001||v>=.999)continue;
     c.save();c.globalAlpha*=sin(v*PI)**.45*(1-.052*j);
     if(j===0)veilStar(c,X,Y,13.9,1,-.17);
     else {c.fillStyle=['#a8fffd','#e0caff','#fface6','#ffe39d'][Math.floor(j/4)];c.beginPath();c.arc(X,Y,3.7-j*.17,0,2*PI);c.fill()}
     c.restore()
   }
 }
}

