// A single, local reflection on the glass. The gift clock drives every mark,
// including a change of viewer in the middle of the stroke.
const autographShapes=new WeakMap(),autographPositions=new WeakMap();
function autographShape(c,name){
 const shape=steamFit(c,name);
 if(autographShapes.has(shape))return autographShapes.get(shape);
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const line of shape.strokes)for(const [x,y] of line){
   left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y)
 }
 if(shape.label){left=90;right=390;top=59;bottom=113}
 const k=min(301/(right-left+shape.width),71/(bottom-top+shape.width));
 const cx=(left+right)/2,cy=(top+bottom)/2;
 const strokes=shape.strokes.map(line=>line.map(([x,y,t])=>[(x-cx)*k,(y-cy)*k,t]));
 const w=clamp(shape.width*k*(shape.latin?.57:.68),1.4,4.75);
 const span=(right-left)*k;
 // Tiny beads cling below the lowest turns. These positions are stable
 // across paints, so the water cannot sparkle randomly between frames.
 const beads=[];
 for(const line of strokes)for(let i=1;i<line.length-1;i++){
   const [x,y,t]=line[i];
   if(y>8&&line[i-1][1]<y&&line[i+1][1]<=y&&beads.every(b=>abs(x-b.x)>33))
     beads.push({x,y,t:t/shape.total})
 }
 const ink={strokes,total:shape.total,w,span,beads,label:shape.label};
 autographShapes.set(shape,ink);return ink
}
function glassAutograph(c,p,q,age,name){
 if(!name||age<=0||age>=5.42)return;
 const ink=autographShape(c,name);
 const top=(p?.cy??300)-(p?.ry??135),chin=(p?.cy??300)+(p?.ry??135);
 // Keep the mark on the glass rather than tracking small head movements.
 const previous=autographPositions.get(q);
 const below=top<(previous?154:146)&&chin<526;
 if(q)autographPositions.set(q,below);
 const size=below?clamp((571-chin)/95,.45,.71):clamp((top-52)/91,.58,1);
 const cy=below?max(527,chin+39*size):clamp(top-53*size,54,91);
 const a=clamp((age-.12)/1.73),u=.32*a+.68*smooth(0,1,a);
 const opacity=smooth(0,.38,age)*(1-smooth(4.6,5.42,age));
 const span=ink.span,half=clamp(span*.56,66,145),w=ink.w;
 c.save();c.translate(240,cy);c.scale(size,size);c.globalAlpha*=opacity;
 const alpha=c.globalAlpha;
 // Several feathered reflections form an irregular breath print. No
 // full-frame fog or clearing pass is needed, even on the live surface.
 const radius=min(173,half+68);
 lightPool(c,-11,1,radius,'#d3eaff',.23,61/radius);
 lightPool(c,half*.51,-5,radius*.62,'#f3dbff',.14,81/radius);
 lightPool(c,-half*.65,5,radius*.55,'#c7fffa',.13,67/radius);
 for(let j=0;j<39;j++){
   const theta=j*2.4,r=.75+.24*sin(j*1.83);
   const x=(half+28)*r*cos(theta),y=48*r*sin(theta);
   mirrorDrop(c,x,y,.3+.67*(.5+.5*sin(j*8.03))**3,.31+.16*sin(j+age))
 }
 const draws=u===1?ink.strokes:steamTrace(ink,u);
 c.lineCap=c.lineJoin='round';
 const stroke=(width,color,strength=1)=>{
   c.lineWidth=width;c.strokeStyle=color;c.globalAlpha=alpha*strength;c.stroke()
 };
 const pearl=c.createLinearGradient(-half,-21,half,15);
 for(const [i,col] of ['#b0efff','#faffff','#fff8df','#fff9ff','#ffebff','#d2f8ff'].entries())
   pearl.addColorStop(i/5,col);
 if(ink.label){
   c.save();c.font='600 59px sans-serif';c.textAlign='center';c.textBaseline='middle';
   c.globalAlpha*=u;c.fillStyle=pearl;c.fillText(ink.label,0,0,294);c.restore()
 }else if(draws.length){
   c.beginPath();
   for(const line of draws){
     c.moveTo(line[0][0],line[0][1]);
     for(let j=1;j<line.length;j++)c.lineTo(line[j][0],line[j][1])
   }
   // The fine dark bevel also keeps the stroke legible on a bright wall.
   stroke(w+8,'#d6ecff',.034);stroke(w+4,'#ebfaff',.064);
   stroke(w+1.65,'#23387b',.47);stroke(w+1,prismArc(c,-half,-10,half,11,0),.65);
   stroke(w-.22,pearl,.91);stroke(w*.4,'#fffefa',.85);
   // Reflect a narrow sweep of light into the raised glass, not the face.
   const xRay=half*mix(-1.25,1.25,smooth(1.95,4.25,age));
   const ray=c.createLinearGradient(xRay-31,-7,xRay+31,7);
   ray.addColorStop(0,'#f2fbff00');ray.addColorStop(.5,'#ffffffca');ray.addColorStop(1,'#fff1fc00');
   stroke(w+1.7,ray);
   c.globalAlpha=alpha;
   for(const b of ink.beads){
     if(u<=b.t)continue;
     const run=4*smooth(2.17,4.52,age+sin(b.x)*.48);
     mirrorDrop(c,b.x,b.y+w*.45+run,1.25,.84,run)
   }
   const [x,y]=draws.at(-1).at(-1);
   veilStar(c,x,y,5.9,.94*(1-smooth(.94,1,a)),-.21)
 }
 // A final rising sweep leaves a narrow spectral edge and a single droplet.
 const sweep=smooth(1.73,2.16,age);
 if(sweep>0){
   const pen=t=>[half*(2*t-1),49-14*t-3.1*sin(t*PI*1.95)];
   c.beginPath();c.moveTo(...pen(0));
   for(let i=1;i<=60;i++)c.lineTo(...pen(i*sweep/60));
   stroke(2.9,'#48629a',.37);stroke(1.92,prismArc(c,-half,48,half,37,0),.82);
   stroke(.88,'#fffeef');c.globalAlpha=alpha;
   const [x,y]=pen(sweep);
   mirrorDrop(c,x,y,2.09,.99);
   const flash=1-smooth(2.13,2.71,age);
   veilStar(c,x,y,7.7+3.4*flash+1.4*sin(age*4.1),.98,-.17)
 }
 c.restore()
}
