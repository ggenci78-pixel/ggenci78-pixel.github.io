// Follow only the foreground connected to the face. A stripe in the hair
// or a dark eyebrow has no effect on this boundary. Extract it synchronously
// while MediaPipe owns the mask. The profile is in stage units, not pixels.
export function upperEdge(mask,points){
  if(!mask||!points[2]||!points[5])return null;
  const {width:w,height:h}=mask,prob=mask.getAsFloat32Array();
  const eyes=(points[2][1]+points[5][1])/2;
  if(!Number.isFinite(eyes)||prob.length!==w*h)return null;
  const start=Math.min(h-1,Math.round(h*eyes)),edge=new Float32Array(w).fill(-1);
  for(let x=0;x<w;x++){
    let top=-1,inside=0;
    for(let y=start;y>=0;y--){
      const confidence=prob[y*w+x];
      if(confidence>=.45){
        top=y;inside++
      }else if((top<0?start:top)-y>3)break;
    }
    if(inside>=6)edge[x]=top*720/h
  }
  return edge
}
