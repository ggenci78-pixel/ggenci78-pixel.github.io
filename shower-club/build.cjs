const fs=require('node:fs'),path=require('node:path');process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8'),data=f=>fs.readFileSync(f).toString('base64');
const modules=['water','spectre','glimmer','gift','chorus','encore','flourish','surprise','echo','sound','glass','film','cursive','keepsake44','ink-fallback','mirror','response','round','receipt','duet','tide','resonance','ensemble'];
const src=modules.map(x=>read(x+'.js')).join('\n;\n');
const engine=()=>new Function(src+';return {giftReceipt,LiveGift,steamState,grabList,photoPose,labelParts,balanceName,hostName,batchSize,contrastWash,stepFilm,echoPCM,steamFit,condensation,catchFilm,looseFilm,guideFilm,restFilm}')();
function build(){
 const icons=JSON.parse(read('art/icons.json'));
 const html=read('stage.html').replace('%COMPARE%',()=>read('compare.html')).replace(/~([A-Za-z0-9]+)~/g,(_,name)=>{if(!icons[name])throw Error(name);return icons[name]})
 .replace('%CSS%',()=>read('stage.css')+'\n'+read('compare.css')).replace('%SOURCE%',()=>[src,read('input.js'),read('stage.js').replace('/*COMPARE*/',()=>read('compare.js'))].join('\n;\n'))
 .replace('%WARM%',()=>read('warm.css')).replace('%LOOK%',()=>read('look.css'))
 .replace('%SINGER%',data('art/singer.png')).replace('%VOICE%',data('art/voice.svg'))
 .replaceAll('%ICON%',data('art/prism.png')).replace('%PHOTO%',data('art/portrait.webp'))
 .replace('%DAYLIGHT%',data('art/daylight.webp'));
 new Function(html.split('<script>')[1].split('</script>')[0]);
 fs.mkdirSync('dist',{recursive:true});
 fs.writeFileSync('dist/index.html',html);
 fs.copyFileSync('study.html','dist/study.html');
 fs.copyFileSync('art/LUCIDE-LICENSE.txt','dist/LUCIDE-LICENSE.txt');
 fs.cpSync('vision','dist/vision',{recursive:true});
}
module.exports={engine,src,build};if(require.main===module)build();
