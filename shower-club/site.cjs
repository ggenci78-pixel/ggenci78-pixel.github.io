// Deploy only this project. Keep the standalone HTML and its original artwork
// independent of the reduced web previews. All inputs are checked in.
'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./build.cjs').build();
const out=path.join(__dirname,'site');
fs.mkdirSync(out,{recursive:true});
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const inline=(name,type)=>'data:image/'+type+';base64,'+fs.readFileSync(path.join(__dirname,'art',name),'base64');
let html=read('dist/index.html').replace('<body>','<body data-studio>');
function swap(old,value){
 const i=html.indexOf(old);
 if(i<0||html.indexOf(old,i+old.length)>=0)throw Error('Expected one web entry: '+old.slice(0,50));
 html=html.slice(0,i)+value+html.slice(i+old.length)
}
// Keep the original day metering and all scene/animation code. Only its
// scheduling changes: meter on first selection, after decoding that room.
const boot=read('stage.js');
const init=boot.slice(boot.indexOf('function startStudio(){'),boot.indexOf(' chooseSparkle(new URLSearchParams'));
const loader=boot.slice(boot.indexOf("photos[0].src="),boot.lastIndexOf('})();'))
 .replace('%SINGER%',fs.readFileSync('art/singer.png','base64'))
 .replace('%DAYLIGHT%',fs.readFileSync('art/daylight.webp','base64'))
 .replace('%PHOTO%',fs.readFileSync('art/portrait.webp','base64'));
if(!init.includes('media.sampleSurface')||!loader.includes('photos.map'))throw Error('Check studio bootstrap');
swap(init,init.replace('function startStudio(){','function prepareDaylight(){')+'}\nfunction startStudio(){\n');
swap(loader,read('web-start.js').replace('%WARM_PREVIEW%',inline('fast-warm.webp','webp')));
swap('function flipLook(key=roomStyles[(roomIndex+1)%roomStyles.length].key){','function applyLoadedLook(key){');
swap('function chooseSample(day){','function chooseSample(day){\n if(ready)++changeId;');
swap("roomLight=day?'day':originalRoom?'original':null;\n flipLook(warmRoom?roomStyles[roomIndex].key:'fusion')",
     "flipLook(warmRoom?roomStyles[roomIndex].key:'fusion',day?'day':originalRoom?'original':null)");
swap('async function source(k,file){','async function source(k,file){\n if(!ready)return; ++changeId;');
swap("$('microphone').onclick=async()=>{","$('microphone').onclick=async()=>{\n if(!ready)return;");
// The small in-room icon is inline. The download must remain the full PNG.
html=html.replaceAll(inline('prism.png','png'),inline('fast-prism.webp','webp'));
swap("$('asset').href=$('icon').src;", "$('asset').href='./art/prism.png';");
swap("$('hostIcon').src=$('icon').src=$('asset').href=looks[style.glass?1:0];",
     "$('hostIcon').src=$('icon').src=looks[style.glass?1:0];\n $('asset').href=style.glass?'./art/prism.png':looks[0];");
for(const a of ['fast-day.webp','fast-mist.webp'])fs.accessSync('art/'+a);
if(html.includes('%WARM_PREVIEW%')||html.length>800000)throw Error('Web asset unexpectedly inlined');
new Function(html.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync(path.join(out,'index.html'),html);
for(const name of ['art','vision'])fs.cpSync(name,path.join(out,name),{recursive:true});
if(fs.existsSync('study.html'))fs.copyFileSync('study.html',path.join(out,'study.html'));
