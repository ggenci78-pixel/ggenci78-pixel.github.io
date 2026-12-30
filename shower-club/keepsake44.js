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
 // The room behind the glass is entirely synthetic. Keep the origin of
 // the saved image independent of the stream, even in camera mode.
 c.fillStyle=colors(c.createLinearGradient(43,0,760,H),
   ['#236891','#2a3b60','#1b2e52','#404566','#192e52']);c.fillRect(0,0,W,H);
 pool(160,212,555,876,'#7ebedb');pool(882,120,480,486,'#f5c0bc');
 pool(823,850,694,496,'#ae756f');pool(27,975,328,702,'#488fad');
 pool(475,1244,588,608,'#111a38');pool(147,876,358,468,'#307596');
 for(const [x,y,r,col] of [[132,285,99,'#ffead4'],[704,186,154,'#f8b8b2'],
   [108,899,122,'#ffd2a0'],[258,989,44,'#ffdeb8'],[891,780,136,'#ffd1a0'],
   [957,974,70,'#ffddbc'],[759,932,60,'#febca7'],[682,956,32,'#fff5d2'],
   [179,866,28,'#eafffb'],[414,1204,77,'#9cf4ff']]){
   pool(x,y,r*2.5,r*2.9,col+'90');pool(x,y,r,r,col);pool(x,y,r*.64,r*.64,'#ffffefdf')
 }
 // Borrow just the shared mirror's immutable, procedural condensation.
 // Cut the lettering out of this print layer, never the live mirror.
 const pane=canvas.ownerDocument.createElement('canvas');
 pane.width=W;pane.height=H;
 const fog=pane.getContext('2d');
 fog.drawImage(condensation(c),0,0,W,H);
 function bloom(x,y,w,h,col,angle=0){
   fog.save();fog.translate(x,y);fog.rotate(angle);fog.scale(w,h);
   const g=fog.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
   fog.fillStyle=g;fog.fillRect(-1,-1,2,2);fog.restore()
 }
 bloom(38,371,468,733,'#99e4f883');
 bloom(910,351,559,660,'#f4d9f788');
 bloom(488,599,680,441,'#deedffca',-.08);
 bloom(74,570,525,319,'#cdf2f5bf',-.2);
 bloom(796,521,435,390,'#efe2fdb0',-.4);
 bloom(650,1092,472,397,'#886ab038');
 bloom(224,1272,735,211,'#86cced45',-.4);
 bloom(350,471,842,103,'#fcffff42',-.81);
 bloom(388,510,884,24,'#fcffff24',-.81);
 // Small-scale haze and channels of different wetness. The grain uses
 // a fixed seed, so reopening the same receipt yields the same print.
 const grain=canvas.ownerDocument.createElement('canvas');
 grain.width=480;grain.height=640;
 const g=grain.getContext('2d'),img=g.createImageData(480,640);
 for(let j=0;j<img.data.length;j+=4){
   const z=Math.floor(rng()*256);
   img.data[j]=img.data[j+1]=img.data[j+2]=z;img.data[j+3]=255
 }
 g.putImageData(img,0,0);
 fog.save();fog.globalCompositeOperation='soft-light';
 for(const [sz,opacity] of [[104,.24],[41,.15],[11,.103],[3,.116],[2,.18]]){
   fog.globalAlpha=opacity;fog.drawImage(grain,0,0,480*sz,640*sz)
 }
 fog.restore();
 for(const ch of label+stamp)seed=Math.imul(seed^ch.codePointAt(0),16777619);
 const beads=[];
 function run(x,y,r,h,lean){
   const path=new Path2D();
   path.moveTo(x+lean,-h+y);
   path.bezierCurveTo(x+lean-r*.8,y-h*.75,x+lean*.6+r*.7,y-h*.58,x-r*.13,y-h*.36);
   path.quadraticCurveTo(x-r*.41,y-h*.25,x,y);
   const fade=fog.createLinearGradient(0,y-h,0,y);
   fade.addColorStop(0,'#ffffff00');fade.addColorStop(.48,'#ffffff50');fade.addColorStop(1,'#ffffffb8');
   fog.save();fog.lineCap='round';fog.strokeStyle=fade;
   for(const [width,a,offset,mode] of [[1.19,.46,0,'destination-out'],[.55,.38,0,'destination-out'],[.1,.85,-.54,'source-over'],[.092,.8,.54,'source-over']]){
     fog.save();fog.translate(r*offset,0);fog.globalCompositeOperation=mode;
     fog.globalAlpha=a;fog.lineWidth=r*width;fog.stroke(path);fog.restore()
   }
   fog.restore();beads.push([x,y,r,.96,1.31]);
 }
 for(const args of [[83,764,11,384,9],[174,290,8,140,5],[356,391,6,84,-4],
   [848,341,14,259,-9],[938,694,6,173,-5],[742,933,11,194,6],
   [175,1110,16,315,-4],[319,989,6,167,6],[882,1235,9,214,7],[573,210,4,97,5]])run(...args);
 // The writing reveals the deeper blue beyond the translucent surface.
 // A second, thin meniscus holds the light along the edge of each stroke.
 const letters=canvas.ownerDocument.createElement('canvas');
 letters.width=W;letters.height=H;
 const brush=letters.getContext('2d');
 function dew(x,y,r,alpha,tall=1){
   c.save();c.translate(x,y);c.globalAlpha=alpha;c.scale(1,tall);
   disc(.08*r,.26*r,r,'#22335542');
   const lens=c.createRadialGradient(.12*r,.64*r,0,0,0,r);
   lens.addColorStop(0,'#ffffff');lens.addColorStop(.33,'#c6faffee');
   lens.addColorStop(.63,'#799bb89a');lens.addColorStop(.87,'#233868b3');
   lens.addColorStop(1,'#56648eac');
   disc(0,0,r,lens);
   c.lineWidth=Math.max(.6,r*.079);c.strokeStyle='#effcffbd';c.stroke();
   disc(-.36*r,-.42*r,.22*r,'#ffffff');
   if(r>4){
     disc(-.04*r,-.63*r,.074*r,'#f2fbff');
     c.beginPath();c.ellipse(.1*r,.55*r,.55*r,.24*r,-.22,0,tau);c.fillStyle='#ecfcffaf';c.fill()
   }
   c.restore()
 }
 function finishGlass(){
   fog.save();fog.globalCompositeOperation='destination-out';
   fog.globalAlpha=.94;fog.drawImage(letters,0,0);fog.restore();
   c.drawImage(pane,0,0);
   c.save();c.globalAlpha=.58;c.drawImage(letters,0,0);c.restore();
   pool(473,1170,542,236,'#101d4a73');
   for(let i=0;i<1440;i++){
     const x=rng()*W,y=rng()*H,r=.42+4.34*rng()**7;
     if((y<166&&x<410)||(y>1076&&Math.abs(x-480)<261))continue;
     const writing=Math.abs(y-590)<185&&Math.abs(x-480)<382;
     if(writing&&r>1.56)continue;
     dew(x,y,r,(writing?.22:.38)+.43*rng(),1+rng()*.12)
   }
   for(const row of beads)dew(...row);
   for(const [x,y,r] of [[198,270,4],[882,274,7],[129,955,10],[152,961,4],[569,862,6],
     [74,788,5],[873,367,5],[213,826,7],[674,354,6],[392,229,4],[785,805,6],[110,555,5],[887,1056,10]])dew(x,y,r,.91,1.07);
   for(const [x,y,r] of [[848,353,18],[831,380,5],[174,1127,14],[129,961,6],[356,397,6],[741,942,9]])glint(x,y,r);
 }

 function writeName(c){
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
     c.strokeStyle=pen;c.lineWidth=w+1;c.stroke()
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
     const tr=c.getTransform();
     for(const [x,y,r] of flecks){
       const pt=tr.transformPoint({x,y});
       beads.push([pt.x,pt.y,r,.85,1])
     }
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
     c.textAlign='center';const lines=[label];c.font='100px '+font;
     if(units.length>8&&c.measureText(label).width>790){
       let cut=1,best=Infinity;
       for(let i=1;i<units.length;i++){
         const diff=Math.abs(c.measureText(units.slice(0,i).join('')).width-c.measureText(units.slice(i).join('')).width);
         if(diff<best){cut=i;best=diff}
       }
       lines.splice(0,1,units.slice(0,cut).join(''),units.slice(cut).join(''))
     }
     const size=Math.min(lines.length===1?224:146,71600/Math.max(1,...lines.map(l=>c.measureText(l).width)));
     c.rotate(-.025);c.font=size+'px '+font;c.textBaseline='alphabetic';
     for(const [i,line] of lines.entries()){
       const m=c.measureText(line);
       const Y=(i-(lines.length-1)/2)*size*1.32+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
       c.fillStyle=pen;c.fillText(line,0,Y,716);
       c.strokeStyle='#273b6b';c.lineWidth=size*.006;c.strokeText(line,0,Y,716)
     }
   }
   c.restore();
 }
 writeName(brush);

 // Bright rim displaced slightly downward like the public signature.
 fog.save();fog.shadowColor='#1c335891';fog.shadowBlur=9;fog.shadowOffsetY=-3;
 fog.drawImage(letters,0,0);fog.restore();
 // Tint a copy of the mask, preserving multicolour emoji on the original.
 const rim=canvas.ownerDocument.createElement('canvas');
 rim.width=W;rim.height=H;
 const edge=rim.getContext('2d');edge.drawImage(letters,0,0);
 edge.globalCompositeOperation='source-in';edge.fillStyle='#f4fcff';edge.fillRect(0,0,W,H);
 fog.drawImage(rim,-1,3);fog.drawImage(rim,2,1);
 finishGlass();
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
 c.fillStyle='#f5fcff';c.fillText('Shower Club',480,stamp?1125:1166);
 if(stamp){
   c.font='500 28px -apple-system, Arial, sans-serif';c.fillStyle='#f0f8ff';
   c.save();
   if('letterSpacing' in c)c.letterSpacing='3px';
   c.fillText(stamp,480,1197);
   c.restore()
 }
 return canvas
}
