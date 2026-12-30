// Return landmarks, movement and a one-dimensional top contour only.
// The preview frame and the model stay on this origin and in this session.
import { FilesetResolver, PoseLandmarker } from './vision_bundle.mjs';

import { upperEdge } from './silhouette.mjs';
import { MotionGate } from './motion.mjs?v=49';
const gate=new MotionGate();
const buffer=new OffscreenCanvas(gate.width,gate.height);
const diff=buffer.getContext('2d',{willReadFrequently:true,alpha:false});
// Average the 288x512 input before estimating motion. Point sampling
// makes fine fabric shimmer even when its only movement is sideways.
diff.imageSmoothingQuality='high';
let model;
async function init(){
  try {
    const resources=await FilesetResolver.forVisionTasks(new URL('wasm', import.meta.url).href,true);
    model=await PoseLandmarker.createFromOptions(resources,{
      baseOptions:{modelAssetPath:new URL('pose_landmarker_lite.task', import.meta.url).href,delegate:'CPU'},
      runningMode:'VIDEO',numPoses:1,outputSegmentationMasks:true,
      minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55
    });
    self.postMessage({type:'ready'});
  } catch (e) {
    self.postMessage({type:'error',reason:e.message});
  }
}
self.onmessage=({data:{bitmap,id,stamp}})=>{
  const start=performance.now();
  try {
    diff.drawImage(bitmap,0,0,gate.width,gate.height);
    const pixels=diff.getImageData(0,0,gate.width,gate.height).data;
    model.detectForVideo(bitmap,stamp,result=>{
      const points=result.landmarks[0]?.slice(0,13).map(({x,y,visibility})=>[x,y,visibility])??[];
      const moving=gate.read(pixels,points,stamp);
      const roof=upperEdge(result.segmentationMasks?.[0],points);
      self.postMessage({type:'pose',id,points,moving,rising:gate.rising,roof,unchanged:gate.unchanged,ms:performance.now()-start},roof?[roof.buffer]:[])
    });
  } catch (e) {
    self.postMessage({type:'error',reason:e.message});
  } finally {
    bitmap.close();
  }
};
init();
