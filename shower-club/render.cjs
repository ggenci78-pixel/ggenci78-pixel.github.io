const fs=require('node:fs'),{createCanvas,loadImage}=require('@napi-rs/canvas'),{engine}=require('./build.cjs');
fs.mkdirSync('qa',{recursive:true});
const {giftReceipt,LiveGift,steamState,grabList,photoPose,echoPCM}=engine();
const check=process.argv[2]!=='movie';
(async()=>{
 const ph=await loadImage('art/singer.png'),prism=await loadImage('art/prism.png');
 const p=photoPose(),a=createCanvas(720,1280),c=a.getContext('2d'),s=createCanvas(1215,900),d=s.getContext('2d');
 for(const [k,n] of (check?[1,3,10,10,10]:[10]).entries()){
   const live=new LiveGift(()=>.4);
   const name=check?['Luna','Luna','Luna','星月','SophieDreams2026'][k]:'Luna';
   const draws=new Set([24,67,92,135,166,253]);
   for(let i=-54;i<312;i++){
    if(!i)live.offer(n,name,{practice:true,rare:n===10});

    live.step(1/30,p);
    if(check&&!draws.has(i))continue;
    c.save();c.scale(720/405,720/405);c.translate(-37.5,0);c.drawImage(ph,p.tx,p.ty,480*p.z,720*p.z);live.paint(c,p);giftReceipt(c,prism,live);c.restore();
    if(!check){if(!process.stdout.write(a.data()))await new Promise(go=>process.stdout.once('drain',go));continue}
    if(k===2&&[24,67,92,135,166,253].includes(i)){
       const idx=[24,67,92,135,166,253].indexOf(i);d.drawImage(a,idx*202.5,0,202.5,360)
    }
    if((i===166&&k===1)||(i===67&&k===0)||(i===253&&k>=2)){
      d.drawImage(a,243*k,360,243,432);d.fillStyle='#eee';d.fillRect(k*243,792,243,108);d.fillStyle='#284398';d.font='16px Arial';d.fillText('x'+n+'  '+live.signal+' '+live.phase,243*k+25,847);
    }
   }
   if(check)console.log(n,live.events)
 }
 if(check)fs.writeFileSync('qa/flow.jpg',s.toBuffer("image/jpeg",95));
 else{
  const raw=new Int16Array(366*1600);
  for(const [t,key,gain] of [[.2,'send',1],[1.88,'land',1.25],[2.36,'drift',.8],[3.13,'burst',1.14],[4.25,'drift',.48],[6.21,'land',.58],[7.15,'catch',.75]]){
   const fx=echoPCM(key,2,10,48000),start=Math.round((t+1.8)*48000);
   for(let j=0;j<fx.length;j++)raw[start+j]=fx[j]*32767*gain
  }
  fs.writeFileSync('qa/sfx.raw',Buffer.from(raw.buffer))
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1})