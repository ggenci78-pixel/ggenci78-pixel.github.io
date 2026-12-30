// Infer a sequence of marker strokes from the actual local glyphs, including
// mixed scripts and punctuation. The result is in 96-em units. Cache per name.
function mirrorFallback(c,name){
 const text=String(name||'').trim();
 if(!text)return [];
 const h=160,pad=22;
 const surface=typeof document==='undefined'?new c.canvas.constructor(2,h):document.createElement('canvas');
 const font='96px "Bradley Hand","Kaiti SC","KaiTi","STKaiti","Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
 const pen=surface.getContext("2d",{willReadFrequently:true});
 pen.font=font;
 const w=Math.ceil(pen.measureText(text).width)+2*pad;
 surface.width=w;surface.height=h;
 pen.font=font;pen.textBaseline='alphabetic';pen.textAlign='left';
 pen.fillText(text,pad,112);
 const pixels=pen.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
 let ink=[];
 for(let y=2;y<h-2;y++)for(let j=y*w+2;j<(y+1)*w-2;j++){
   if(pixels[j*4+3]<92)continue;
   // A filled emoji would collapse to a dot. Trace a narrow inside contour
   // of colour glyphs rather than the centre of the entire silhouette.
   if(pixels[j*4]+pixels[j*4+1]+pixels[j*4+2]>0&&
      [j-2,j+2,j-2*w,j+2*w].every(k=>pixels[k*4+3]>=92))continue;
   ink.push(j);mask[j]=1
 }
 // Zhang-Suen thinning preserves the loops and junctions of a glyph.
 const off=[-w,-w+1,1,w+1,w,w-1,-1,-w-1];
 for(let pass=0;pass<48;pass++){
   let change=0;
   for(let half=0;half<2;half++){
     const remove=[];
     for(const i of ink){
       if(!mask[i])continue;
       const n=mask[i-w],e=mask[i+1],s=mask[i+w],o=mask[i-1];
       if(half?n*o*(e+s):e*s*(n+o))continue;
       const ne=mask[i-w+1],se=mask[i+w+1],so=mask[i+w-1],no=mask[i-w-1];
       const degree=n+e+s+o+ne+se+so+no;
       if(degree<2||degree>6)continue;
       const islands=degree-n*(ne+no)-e*(ne+se)-s*(se+so)-o*(so+no);
       if(islands===1)remove.push(i)
     }
     for(const i of remove)mask[i]=0;
     change+=remove.length
   }
   if(!change)break;
   ink=ink.filter(i=>mask[i])
 }
 const X=i=>i%w,Y=i=>Math.floor(i/w),links=new Map(),strokes=[];
 for(const i of ink){
   const ns=[];
   for(let k=0;k<8;k++)if(mask[i+off[k]]){
     // A diagonal through a corner would leave a second stroke at each bend.
     if((k&1)&&(mask[i+off[k-1]]||mask[i+off[(k+1)%8]]))continue;
     ns.push(i+off[k])
   }
   links.set(i,ns);
   if(!ns.length)strokes.push([i])
 }
 // Favour continuity through crossing strokes by looking ahead along each
 // candidate branch. A small blur later takes out the pixel stair-steps.
 function onward(i,from){
   let p=i;
   for(let n=0;n<6;n++){
     const ns=links.get(p);
     if(ns.length!==2)break;
     const next=ns[0]===from?ns[1]:ns[0];from=p;p=next
   }
   return p
 }
 function follow(start){
   const path=[start];
   let i=start;
   while(links.get(i).length){
     const ns=links.get(i);
     let j=ns[0];
     if(ns.length>1){
       const prev=path[Math.max(0,path.length-7)];
       const ax=prev===i?1:X(i)-X(prev),ay=prev===i?.34:Y(i)-Y(prev);
       let best=-Infinity;
       for(const k of ns){
         const p=onward(k,i),dx=X(p)-X(i),dy=Y(p)-Y(i);
         const score=(ax*dx+ay*dy)/Math.max(1,Math.hypot(dx,dy));
         if(score>best){best=score;j=k}
       }
     }
     ns.splice(ns.indexOf(j),1);
     const mirrored=links.get(j);
     mirrored.splice(mirrored.indexOf(i),1);
     i=j;path.push(i);
     if(i===start)break
   }
   if(path.length>=3||path.length===2&&links.get(start).length===0)strokes.push(path)
 }
 for(const i of ink)if(links.get(i).length===1)follow(i);
 for(const i of ink)while(links.get(i).length)follow(i);
 // Assign a left-to-right writing order with vertical order per character.
 function rank(path){
   let l=w,r=0,top=h;
   for(const i of path){l=Math.min(l,X(i));r=Math.max(r,X(i));top=Math.min(top,Y(i))}
   return Math.floor(((l+r)*.5-pad+5)/96)*200+top+l*.18
 }
 return strokes.map(path=>[rank(path),path]).sort((a,b)=>a[0]-b[0]).map(([,path])=>{
   const line=[];
   for(let j=0;j<path.length;j++){
     let x=0,y=0;
     for(let k=-4;k<=4;k++){
       const i=path[Math.min(path.length-1,Math.max(0,j+k))];
       x+=X(i)*(5-Math.abs(k));y+=Y(i)*(5-Math.abs(k))
     }
     x/=25;y/=25;
     line.push([x-pad+(77-y)*.105+.57*Math.sin(y*.096+x*.039),
       y-112+.91*Math.sin(.057*x+.019*y)+1.16*Math.sin(.017*x)])
   }
   if(line.length===1)line.push([line[0][0]+.85,line[0][1]+.5]);
   return line
 })
}


