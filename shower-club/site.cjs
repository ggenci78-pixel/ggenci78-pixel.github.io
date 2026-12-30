// Deploy only this project. Static files are relative to the Pages subdirectory.
'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./build.cjs').build();
const out=path.join(__dirname,'site');
fs.mkdirSync(out,{recursive:true});
let html=fs.readFileSync('dist/index.html','utf8').replace('<body>','<body data-studio>');
for(const [name,mime] of [['singer.png','png'],['portrait.webp','webp'],['daylight.webp','webp'],['prism.png','png'],['voice.svg','svg+xml']]){
 const encoded='data:image/'+mime+';base64,'+fs.readFileSync('art/'+name,'base64');
 if(!html.includes(encoded))throw Error('Missing '+name);
 html=html.replaceAll(encoded,'./art/'+name)
}
fs.writeFileSync(path.join(out,'index.html'),html);
for(const name of ['art','vision'])fs.cpSync(name,path.join(out,name),{recursive:true});
if(fs.existsSync('study.html'))fs.copyFileSync('study.html',path.join(out,'study.html'));
