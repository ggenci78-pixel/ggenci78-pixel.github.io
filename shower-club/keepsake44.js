// A still print of the recipient's own gift. It never samples the camera,
// live mirror canvas, voice history, other viewers or automatic ink cache.
function paintKeepsake(canvas,{name,count=10,time},icon){
 const W=canvas.width=960,H=canvas.height=1280,c=canvas.getContext('2d');
 const tau=Math.PI*2;
 const stamp=typeof time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)?time:'';
 const label=String(name??'').trim();
 let seed=90651;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 function colors(g,stops){
   for(let i=0;i<stops.length;i++)g.addColorStop(i/(stops.length-1),stops[i]);
   return g
 }
 function pool(x,y,w,h,col,angle=0){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function disc(x,y,r,col){
   c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()
 }
 function glint(x,y,r){
   pool(x,y,3.4*r,2.3*r,'#fcfbffbe');pool(x,y,5*r,.16*r,'#ffffffe6',-.16);
   c.save();c.translate(x,y);c.rotate(-.16);c.beginPath();c.moveTo(0,-r);
   for(let i=0;i<4;i++){
     c.bezierCurveTo(.07*r,-.13*r,.13*r,-.07*r,r,0);c.rotate(Math.PI/2)
   }
   c.fillStyle='#ffffff';c.fill();c.restore()
 }
 // Wide highlights and a fine, irregular ground read through the glass.
 c.fillStyle=colors(c.createLinearGradient(0,0,840,1280),
     ['#9cdaef','#c7ddfd','#c4bdec','#9c9fdb']);c.fillRect(0,0,W,H);
 pool(960,15,774,860,'#ffddeb');pool(65,334,490,680,'#96eeff');
 pool(362,560,729,533,'#f2f5ff');pool(840,704,420,500,'#dfebff');
 pool(11,1120,667,513,'#91cce7');pool(899,1140,420,391,'#edaed9');
 pool(458,1149,451,262,'#d5e5ff');pool(528,682,730,172,'#ffffff69',-.64);
 for(const [x,y,w,h,t] of [[71,69,432,90,-.73],[900,414,603,78,-.81],[377,962,799,96,-.7],[380,1010,699,17,-.7]])
   pool(x,y,w,h,'#ffffff5c',t);
 for(let i=0;i<126;i++){
   const x=rng()*W,y=rng()*H,d=Math.abs(y-595);
   if(d<218)continue;
   const r=1+20*rng()**4;
   pool(x,y,2.4*r,2.4*r,'#ffffff48');
   disc(x,y,r,'#ffffff3a')
 }
 // Frost is prepared on a separate, smaller texture to avoid a large
 // synchronous readback from the print canvas on every receipt.
 const grain=canvas.ownerDocument.createElement('canvas');
 grain.width=480;grain.height=640;
 const g=grain.getContext('2d'),img=g.createImageData(480,640);
 for(let j=0;j<img.data.length;j+=4){
   const z=Math.floor(rng()*256);
   img.data[j]=img.data[j+1]=img.data[j+2]=z;img.data[j+3]=255
 }
 g.putImageData(img,0,0);
 c.save();c.globalCompositeOperation='soft-light';
 for(const [sz,opacity] of [[28,.125],[8,.095],[2,.19]]){
   c.globalAlpha=opacity;c.drawImage(grain,0,0,480*sz,640*sz)
 }
 c.restore();
 // A reflected sliver, a lit lower lens and a bead distinct from the
 // concentric bubble. The centre of the card stays clear for lettering.
 function dew(x,y,r,alpha,trail){
   c.save();c.translate(x,y);c.globalAlpha=alpha;
   if(trail>0){
     const g=c.createLinearGradient(0,-trail,0,0);
     g.addColorStop(0,'#eaffff00');g.addColorStop(1,'#ebffffaa');
     c.beginPath();c.moveTo(1,-trail);
     c.bezierCurveTo(-.32*r,-.53*trail,.12*r,-.4*trail,0,0);
     c.strokeStyle=g;c.lineWidth=.47*r;c.stroke()
   }
   c.scale(1,trail?1.3:1);
   disc(.16*r,.34*r,r,'#466ba437');
   const lens=c.createRadialGradient(.14*r,.62*r,0,0,0,r);
   lens.addColorStop(0,'#f5ffff');lens.addColorStop(.32,'#c4f8ffcc');
   lens.addColorStop(.82,'#5384c075');lens.addColorStop(1,'#4e67a4b3');
   disc(0,0,r,lens);c.lineWidth=Math.max(.85,r*.08);
   c.strokeStyle='#f0ffffbc';c.stroke();disc(-.33*r,-.39*r,.24*r,'#ffffff');
   c.restore()
 }
 function bubble(x,y,r){
   const s=c.createRadialGradient(x,y,0,x,y,r);
   for(const [t,col] of [[0,'#c7fbff0a'],[.68,'#85d7ff18'],[.86,'#88e6f765'],[.93,'#e9d9ffb0'],[.98,'#ffeddcd0'],[1,'#c3eaff99']])
     s.addColorStop(t,col);
   disc(x,y,r,s);
   const film=colors(c.createLinearGradient(x-r,y-r,x+r,y+r),
     ['#88e6ff','#ffffff','#b5c8fc','#fcdfef','#cdffff']);
   c.lineWidth=r*.019;c.strokeStyle=film;c.stroke();
   c.lineCap='round';
   for(const [off,start,end,w,col] of [[.93,3.43,4.48,.048,'#ebffffca'],[.91,3.61,4.05,.051,'#ffffff'],[.95,4.63,5.32,.028,'#ffffff9e'],[.935,.66,1.76,.05,'#ffe8df90'],[.962,1.13,1.91,.015,'#ffffff']]){
     c.beginPath();c.arc(x,y,r*off,start,end);c.lineWidth=w*r;c.strokeStyle=col;c.stroke()
   }
   pool(x-.42*r,y-.66*r,.43*r,.14*r,'#ffffffc7',-.55);
   pool(x+.4*r,y+.66*r,.34*r,.13*r,'#ffeabaeb',-.55)
 }
 bubble(917,261,109);bubble(785,189,22);bubble(30,962,172);bubble(220,1032,32);
 // Freeze the bead pattern to the name and the delivery time. Reopening
 // this card generates the same print even after the next round begins.
 for(const ch of label+stamp)seed=Math.imul(seed^ch.codePointAt(0),16777619);
 for(let i=0;i<340;i++){
   const x=rng()*W,y=rng()*H;
   if(y<160||Math.abs(y-591)<208&&Math.abs(x-480)<404||y>1070&&Math.abs(x-480)<290)continue;
   const r=.8+6.4*rng()**6;
   dew(x,y,r,.38+.52*rng(),0)
 }
 for(const [x,y,r,h] of [[159,299,16,42],[298,361,7,0],[799,353,12,0],[703,858,12,51],[850,969,20,70],[812,1044,6,0],[339,927,10,0],[90,811,8,0],[722,1117,8,0]])
   dew(x,y,r,.77,h);
 for(const [x,y,r] of [[814,235,21],[760,266,8],[195,928,24],[242,897,9],[549,318,8],[851,958,11]])
   glint(x,y,r);
 const ink='#203665';
 c.fillStyle=ink;c.textBaseline='middle';
 if(icon&&icon.naturalWidth>0)c.drawImage(icon,68,61,89,89);
 c.font='600 28px -apple-system, Arial, sans-serif';c.textAlign='left';
 let x=icon?.naturalWidth?176:74;
 for(const ch of 'BUBBLE FM'){
   c.fillText(ch,x,107);x+=c.measureText(ch).width+3.5
 }
 c.textAlign='right';c.font='italic 45px Georgia, serif';c.fillText('×'+count,878,105);
 c.textAlign='center';c.font='italic 61px "Times New Roman", Georgia, serif';
 c.fillText('Shower Club',480,stamp?1125:1166);
 if(stamp){
   c.font='500 25px -apple-system, Arial, sans-serif';c.fillStyle='#334877';
   c.save();
   if('letterSpacing' in c)c.letterSpacing='3px';
   c.fillText(stamp,480,1197);
   c.restore()
 }
 // Reuse the mirror's centre lines directly without accessing its live
 // cache or brush. Browser text handles mixed names and colour emoji.
 const units=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(label),s=>s.segment):Array.from(label);
 const paths=typeof mirrorCursive==='function'?mirrorCursive(label):null;
 c.save();c.translate(480,590);c.lineCap=c.lineJoin='round';
 const pen=colors(c.createLinearGradient(-320,-90,315,96),
     ['#284984','#1c3164','#37467e']);
 function limits(paths){
   let a=Infinity,b=-Infinity,d=Infinity,e=-Infinity;
   for(const stroke of paths)for(const [x,y] of stroke){
     a=Math.min(a,x);b=Math.max(b,x);d=Math.min(d,y);e=Math.max(e,y)
   }
   return {a,b,d,e}
 }
 function script(paths,s,baseline){
   const {a,b,d,e}=limits(paths);
   c.save();c.translate(0,baseline);c.rotate(-.075);c.beginPath();
   for(const stroke of paths)stroke.forEach(([x,y],i)=>{
     const X=s*(x-(a+b)/2),Y=s*(y-(d+e)/2);
     if(!i)c.moveTo(X,Y);else c.lineTo(X,Y)
   });
   const w=6.2*s;
   for(const [size,tone] of [[w+8,'#6583bc57'],[w+4,'#f5ffffc9'],[w,pen]]){
     c.strokeStyle=tone;c.lineWidth=size;c.stroke()
   }
   c.strokeStyle='#ffffff68';c.lineWidth=Math.min(1.3,w*.065);
   let n=0;const flecks=[];
   for(const stroke of paths){
     c.beginPath();
     for(let i=0;i<stroke.length;i++){
       const [x,y]=stroke[i],u=stroke[Math.max(0,i-1)],v=stroke[Math.min(stroke.length-1,i+1)];
       const dx=v[0]-u[0],dy=v[1]-u[1],offset=.43*w/Math.max(.001,Math.hypot(dx,dy));
       const X=s*(x-(a+b)/2)-dy*offset,Y=s*(y-(d+e)/2)+dx*offset;
       if(!i||Math.sin(i*.16)<-.26)c.moveTo(X,Y);else c.lineTo(X,Y);
       if(++n%31===0&&w>11)flecks.push([X,Y,1.8+3.1*rng()])
     }
     c.stroke()
   }
   for(const [x,y,r] of flecks)dew(x,y,r,.87,0);
   c.restore()
 }
 if(paths?.length){
   const {a,b,d,e}=limits(paths);
   const wrap=units.length>9&&b-a>400;
   const split=Math.ceil(units.length/2);
   const lines=wrap?[units.slice(0,split),units.slice(split)].map(chars=>mirrorCursive(chars.join(''))):[];
   if(wrap&&lines.every(row=>row?.length)){
     const s=Math.min(...lines.map(row=>{
       const {a,b,d,e}=limits(row);
       return Math.min(716/(b-a+8),110/(e-d+8))
     }));
     lines.forEach((row,i)=>script(row,s,(i-.5)*154))
   }else script(paths,Math.min(716/(b-a+8),255/(e-d+8)),0)
 }else{
   const font='"Kaiti SC","STKaiti","KaiTi","Bradley Hand","PingFang SC","Microsoft Yahei",sans-serif';
   const lines=[label];c.font='100px '+font;
   if(units.length>8&&c.measureText(label).width>790){
     let cut=1,best=Infinity;
     for(let i=1;i<units.length;i++){
       const diff=Math.abs(c.measureText(units.slice(0,i).join('')).width-c.measureText(units.slice(i).join('')).width);
       if(diff<best){cut=i;best=diff}
     }
     lines.splice(0,1,units.slice(0,cut).join(''),units.slice(cut).join(''))
   }
   const size=Math.min(lines.length===1?224:146,71600/Math.max(1,...lines.map(l=>c.measureText(l).width)));
   c.rotate(-.017);c.font=size+'px '+font;c.textBaseline='alphabetic';
   for(const [i,line] of lines.entries()){
     const m=c.measureText(line);
     const Y=(i-(lines.length-1)/2)*size*1.32+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
     c.strokeStyle='#e9fbffdf';c.lineWidth=size*.041;c.strokeText(line,0,Y,716);
     c.fillStyle=pen;c.fillText(line,0,Y,716);
     c.strokeStyle='#273b6b';c.lineWidth=size*.006;c.strokeText(line,0,Y,716)
   }
 }
 c.restore();
 return canvas
}
