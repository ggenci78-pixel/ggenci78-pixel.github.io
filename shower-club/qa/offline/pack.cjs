'use strict';
// node qa/offline/pack.cjs [single-file-name.html]
// Pack only the dependencies used by dist/vision/pose.worker.js. No rebuild.
const fs=require('node:fs'),path=require('node:path'),{gzipSync}=require('node:zlib');
const dist=path.resolve(__dirname,'../../dist');
const out=path.join(__dirname,path.basename(process.argv[2]||'Shower-Club-Offline.html'));
if(!/\.html$/i.test(out))throw Error('Output must be an HTML file');
function read(name){return fs.readFileSync(path.join(dist,name))}
function sub(text,pattern,replacement){
 const hits=text.match(pattern);
 if(!hits||hits.length!==1)throw Error('Expected one match: '+pattern);
 return text.replace(pattern,()=>replacement)
}
const assets={};
function include(name,type){
 const buf=read('vision/'+name);
 assets[name]=[type,gzipSync(buf,{level:9}).toString('base64')]
}
let worker=read('vision/pose.worker.js').toString();
worker=worker.replace(/import\s*(\{[^}]*\})\s*from\s*['"]\.\/([a-zA-Z0-9_.-]+\.mjs)(?:\?v=\d+)?['"];?/g,(_,list,name)=>{
 include(name,'text/javascript');return 'const '+list+'=await import(localAsset['+JSON.stringify(name)+']);'
});
const loader='wasm/vision_wasm_module_internal.js',wasm='wasm/vision_wasm_module_internal.wasm',task='pose_landmarker_lite.task';
include(loader,'text/javascript');include(wasm,'application/wasm');include(task,'application/octet-stream');
worker=sub(worker,/await FilesetResolver\.forVisionTasks\(new URL\(['"]wasm['"],\s*import\.meta\.url\)\.href,\s*true\)/g,
 '{wasmBinaryPath:localAsset["'+wasm+'"]}');
worker=sub(worker,/new URL\(['"]pose_landmarker_lite\.task['"],\s*import\.meta\.url\)\.href/g,'localAsset["'+task+'"]');
if(worker.includes('import.meta.url')||!worker.includes('upperEdge('))throw Error('Check updated worker assets and roof API');
// All work is lazy. The studio renders without instantiating MediaPipe. Only
// the worker expands the local compressed binaries, then releases its URLs.
async function unpackPose(files){
 const urls=Object.create(null);
 for(const [key,[type,b64]] of Object.entries(files)){
   const data=Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
   const bytes=await new Response(stream).arrayBuffer();
   urls[key]=URL.createObjectURL(new Blob([bytes],{type}))
 }
 return urls
}
const boot='(async()=>{\n'+unpackPose.toString()+'\nconst localAsset=await unpackPose('+JSON.stringify(assets)+');\n'+'await import(localAsset["'+loader+'"]);\n'+worker+"\n})().catch(e=>self.postMessage({type:'error',reason:String(e)+' '+e.stack}))";
if(/<\/script/i.test(boot))throw Error('Unexpected closing tag inside loader');
const licenses=['LUCIDE-LICENSE.txt','vision/NOTICE.md','vision/LICENSE-mediapipe.txt'].map(file=>file+'\n'+read(file).toString()).join('\n\n');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const tag='<pre id="thirdPartyLicenses" hidden>'+escape(licenses)+'</pre>\n<script type="text/plain" id="poseOffline">'+boot+'</script>\n';
let html=read('index.html').toString();
html=sub(html,/<\/body>/g,tag+'</body>');
html=sub(html,/new URL\(['"]\.\/vision\/pose\.worker\.js(?:\?v=\d+)?['"],\s*document\.baseURI\)/g,'offlinePoseURL()');
html=sub(html,/new window\.Worker\(offlinePoseURL\(\),\{type:'module'/g,"new window.Worker(offlinePoseURL(),{type:'classic'");
html=sub(html,/class PoseSession\s*\{/g,`let embeddedPoseURL;
function offlinePoseURL(){
 return embeddedPoseURL??=URL.createObjectURL(new Blob([document.getElementById('poseOffline').textContent],{type:'text/javascript'}))
}
class PoseSession{`);
html=sub(html,/if\(!\/\^https\?:\$\/\.test\(window\.location\?\.protocol\|\|''\)\)/g,"if(!/^(?:https?|file):$/.test(window.location?.protocol||''))");
fs.writeFileSync(out,html);
console.log(JSON.stringify({out,bytes:Buffer.byteLength(html),assets:Object.keys(assets)}))
