// Local contrast changes around the head and shoulders, never an absolute
// brightness threshold. Compare adjacent frames and a slower reference:
// a subtle shrug often shifts the edge of a plain shirt <1 px per frame.
// A slanted shirt seam appears to go up on one side when the entire
// portrait pans sideways. Register the reference with the head first.
// Estimate only *horizontal* motion here, preserving a real vertical lift.
function alignPan(curr,ref,out,w,h,nose,r){
  const cx=Math.round(w*nose[0]),cy=Math.round(h*nose[1]);
  const left=Math.max(5,Math.floor(cx-r)),right=Math.min(w-6,Math.ceil(cx+r));
  const top=Math.max(1,Math.floor(cy-r)),bottom=Math.min(h-2,Math.ceil(cy+r));
  if(right-left<7||bottom-top<7)return false;
  let best=Infinity,still=0,shift=0;
  for(let delta=-4;delta<=4;delta++){
    let cost=0;
    for(let y=top;y<=bottom;y+=2)for(let i=y*w+left;i<=y*w+right;i++){
      const d=curr[i]-ref[i-delta];
      cost+=Math.min(2500,d*d)
    }
    if(!delta)still=cost;
    if(cost<best){best=cost;shift=delta}
  }
  if(!still)return false;
  // Fit the fractional remainder about the nearest whole-pixel shift.
  let numerator=0,denominator=0;
  for(let y=top;y<=bottom;y+=2)for(let i=y*w+left;i<=y*w+right;i++){
    const j=i-shift;
    const slope=(ref[j-1]-ref[j+1]+curr[i-1]-curr[i+1])*.25;
    numerator+=slope*(curr[i]-ref[j]);denominator+=slope*slope
  }
  if(denominator<500)return false;
  const pan=shift+Math.max(-.6,Math.min(.6,numerator/denominator));
  if(Math.abs(pan)<.085||still-best+numerator*numerator/denominator<.25*still)return false;
  const whole=Math.floor(pan),part=pan-whole;
  for(let i=0;i<curr.length;i++){
    const x=i%w-whole,j=i-whole;
    // New material entering at a crop edge has no motion history.
    out[i]=x<1||x>=w?curr[i]:ref[j]+part*(ref[j-1]-ref[j])
  }
  return true
}
export class MotionGate {
  constructor(w=54,h=96){
    this.width=w;this.height=h;
    this.curr=new Uint8Array(w*h);this.prev=new Uint8Array(w*h);
    this.raw=new Uint8Array(w*h);this.rawPrev=new Uint8Array(w*h);this.rawAnchor=new Uint8Array(w*h);
    this.near=new Uint8Array(w*h);this.far=new Uint8Array(w*h);
    this.anchor=new Uint8Array(w*h);this.anchorAt=-Infinity;
    this.expiry=[-Infinity,-Infinity,-Infinity];this.last=-Infinity;this.unchanged=false;
    this.riseUntil=[-Infinity,-Infinity];this.rising=[false,false];
  }
  read(rgba,points,ms){
    const {curr,prev,anchor,raw,rawPrev,rawAnchor,width:w,height:h}=this;
    let changed=0;
    for(let i=0,j=0;i<curr.length;i++,j+=4){
      raw[i]=(rgba[j]+2*rgba[j+1]+rgba[j+2])>>2;
      if(Math.abs(raw[i]-rawPrev[i])>=9)changed++;
    }
    // A horizontal low-pass eliminates the alternating bright/dark edges
    // introduced by subpixel panning without blurring vertical seam travel.
    for(let y=0;y<h;y++){
      const base=w*y;
      let a=raw[base],b=a,c=a;
      for(let x=0;x<w;x++){
        const d=raw[base+Math.min(w-1,x+1)],e=raw[base+Math.min(w-1,x+2)];
        curr[base+x]=(a+4*b+6*c+4*d+e+8)>>4;
        a=b;b=c;c=d
      }
    }
    // Only the first miss after a valid, nearly identical image can
    // qualify. Blank frames and genuine head movement fail this test.
    this.unchanged=ms-this.last<140&&changed<curr.length*.01;
    const valid=points.length>=13&&ms-this.last<400;
    if(!valid){this.expiry.fill(-Infinity);this.riseUntil.fill(-Infinity)}
    if(valid){
      const r=Math.max(4,Math.min(19,Math.abs(points[7][0]-points[8][0])*w*.72));
      const sides=[points[11],points[12]].sort((a,b)=>a[0]-b[0]);
      const lag=ms-this.anchorAt;
      const moved=(i,ref,curr)=>{
        const d=curr[i]-ref[i];
        if(Math.abs(d)<9)return false;
        return Math.abs(d-curr[i-1]+ref[i-1])+Math.abs(d-curr[i-w]+ref[i-w])>=18
      };
      // An upward-moving seam replaces a pixel with the colour below it.
      // Test both shirt polarities. Subtract common brightness changes in
      // neighbouring rows so exposure changes cannot masquerade as a lift.
      const upward=(i,ref,curr,minimum)=>{
        const d=curr[i]-ref[i],gradient=ref[i+w]-ref[i-w];
        if(Math.abs(d)<minimum||Math.abs(gradient)<14||d*gradient<=0)return false;
        const local=2*d-(curr[i-w]-ref[i-w])-(curr[i+w]-ref[i+w]);
        return Math.abs(local)>=7&&local*gradient>0
      };
      const compareAnchor=lag>=117&&lag<=390;
      // The filtered pair is necessary for subpixel interpolation. In a
      // stationary shot use unfiltered columns so an isolated bright speck
      // cannot spread out to match the width of a genuine sleeve.
      const pan=alignPan(curr,prev,this.near,w,h,points[0],r);
      const panFar=compareAnchor&&alignPan(curr,anchor,this.far,w,h,points[0],r);
      const near=pan?this.near:rawPrev,now=pan?curr:raw;
      const far=panFar?this.far:rawAnchor,latest=panFar?curr:raw;
      for(const [k,pt] of [points[0],...sides].entries()){
        // Stay close to the sleeve seam; a large head turn must not arm
        // both shoulders. A narrow edge should span several columns.
        const x=pt[0]*w,y=pt[1]*h-(k===0?.08:.45)*r;
        const rx=k===0?r:.66*r,ry=k===0?r:.63*r;
        let count=0,diff=0,columns=0,risingCols=0;
        for(let col=Math.max(1,Math.floor(x-rx));col<=Math.min(w-2,x+rx);col++){
          let found=false,rises=false;
          for(let row=Math.max(1,Math.floor(y-ry));row<=Math.min(h-2,y+ry);row++){
            const i=row*w+col;
            if(moved(i,near,now)||(compareAnchor&&moved(i,far,latest))){
              diff++;found=true
            }
            if(k>0&&!rises&&(upward(i,near,now,11)||(compareAnchor&&upward(i,far,latest,4))))rises=true;
            count++
          }
          if(found)columns++
          if(rises)risingCols++
        }
        if(k>0&&count>18&&risingCols>=5)this.riseUntil[k-1]=ms+350;
        if(count>18&&columns>=(k===0?4:3)&&diff>=Math.max(k===0?8:5,count*.012))this.expiry[k]=ms+390
      }
    }
    if(!valid||ms-this.anchorAt>=205){anchor.set(curr);rawAnchor.set(raw);this.anchorAt=ms}
    this.rawPrev=raw;this.raw=rawPrev;
    this.prev=curr;this.curr=prev;this.last=points.length>=13?ms:-Infinity;
    this.rising=this.riseUntil.map(t=>ms<=t);
    return this.expiry.map((t,k)=>ms<=t||(k>0&&this.rising[k-1]))
  }
}
