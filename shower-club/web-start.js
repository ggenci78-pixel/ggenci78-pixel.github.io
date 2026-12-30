// Only included by site.cjs. The initial room and gift preview are part
// of the HTML response. No camera, microphone or model is needed to start.
const previewURL=['%WARM_PREVIEW%','./art/fast-mist.webp','./art/fast-day.webp'];
const originals=['./art/singer.png','./art/portrait.webp','./art/daylight.webp'];
const decodedRooms=[];
let changeId=0;
function roomPhoto(key,light){
 return key==='mist'?1:light==='day'?2:0
}
function loadRoom(i){
 if(!decodedRooms[i]){
   const picture=photos[i];
   picture.src=previewURL[i];
   decodedRooms[i]=picture.decode().catch(async()=>{
     // A stale edge cache may still be serving a previous asset set.
     picture.src=originals[i];
     await picture.decode()
   }).catch(err=>{decodedRooms[i]=null;throw err})
 }
 return decodedRooms[i]
}
async function flipLook(key=roomStyles[(roomIndex+1)%roomStyles.length].key,light=roomLight){
 if(!ready||working())return;
 const ticket=++changeId,mode=media.mode,round=comparing;
 const i=roomPhoto(key,light);
 try{await loadRoom(i)}
 catch{
   if(ticket===changeId)blink('样片暂时无法加载，请稍后再试');
   return
 }
 // Keep the previous room and clock live while a different room loads.
 if(ticket!==changeId||working()||mode!==media.mode||round!==comparing)return;
 if(i===2&&!dayPose){
   if(real())return;
   prepareDaylight()
 }
 roomLight=light;
 applyLoadedLook(key)
}
async function openWebStudio(){
 const key=sampleParams.get('look'),first=roomPhoto(key,roomLight);
 const icon=$('icon');
 const iconReady=icon.decode().catch(()=>{
   // Preserve a usable receipt even if an embedded preview cannot decode.
   looks[1]=looks[0];icon.src=looks[0]
 });
 try{
   await Promise.all([loadRoom(first),iconReady]);
   if(first===2)prepareDaylight();
 }catch{
   error('样片读取失败，请打开完整的离线文件。');return
 }
 startStudio()
}
openWebStudio();
