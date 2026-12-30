// Local contrast changes around the head and shoulders, never an absolute
// brightness threshold. Compare adjacent frames and a slower reference:
// a subtle shrug often shifts the edge of a plain shirt <1 px per frame.
export class MotionGate {
  constructor(w=54,h=96){
    this.width=w;this.height=h;
    this.curr=new Uint8Array(w*h);this.prev=new Uint8Array(w*h);
    this.anchor=new Uint8Array(w*h);this.anchorAt=-Infinity;
    this.expiry=[-Infinity,-Infinity,-Infinity];this.last=-Infinity;this.unchanged=false;
  }
  read(rgba,points,ms){
    const {curr,prev,anchor,width:w,height:h}=this;
    let changed=0;
    for(let i=0,j=0;i<curr.length;i++,j+=4){
      curr[i]=(rgba[j]+2*rgba[j+1]+rgba[j+2])>>2;
      if(Math.abs(curr[i]-prev[i])>=9)changed++
    }
    // Only the first miss after a valid, nearly identical image can
    // qualify. Blank frames and genuine head movement fail this test.
    this.unchanged=ms-this.last<140&&changed<curr.length*.01;
    const valid=points.length>=13&&ms-this.last<400;
    if(!valid)this.expiry.fill(-Infinity);
    if(valid){
      const r=Math.max(4,Math.min(19,Math.abs(points[7][0]-points[8][0])*w*.72));
      const sides=[points[11],points[12]].sort((a,b)=>a[0]-b[0]);
      const lag=ms-this.anchorAt;
      const moved=(i,ref)=>{
        const d=curr[i]-ref[i];
        if(Math.abs(d)<9)return false;
        return Math.abs(d-curr[i-1]+ref[i-1])+Math.abs(d-curr[i-w]+ref[i-w])>=18
      };
      for(const [k,pt] of [points[0],...sides].entries()){
        // Stay close to the sleeve seam; a large head turn must not arm
        // both shoulders. A narrow edge should span several columns.
        const x=pt[0]*w,y=pt[1]*h-(k===0?.08:.45)*r;
        const rx=k===0?r:.66*r,ry=k===0?r:.63*r;
        let count=0,diff=0,columns=0;
        for(let col=Math.max(1,Math.floor(x-rx));col<=Math.min(w-2,x+rx);col++){
          let found=false;
          for(let row=Math.max(1,Math.floor(y-ry));row<=Math.min(h-2,y+ry);row++){
            const i=row*w+col;
            if(moved(i,prev)||(lag>=117&&lag<=390&&moved(i,anchor))){
              diff++;found=true
            }
            count++
          }
          if(found)columns++
        }
        if(count>18&&columns>=(k===0?4:3)&&diff>=Math.max(k===0?8:5,count*.012))this.expiry[k]=ms+390
      }
    }
    if(!valid||ms-this.anchorAt>=205){anchor.set(curr);this.anchorAt=ms}
    this.prev=curr;this.curr=prev;this.last=points.length>=13?ms:-Infinity;
    return this.expiry.map(t=>ms<=t)
  }
}
