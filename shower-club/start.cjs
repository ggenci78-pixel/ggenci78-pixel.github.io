'use strict';
const {build}=require('./build.cjs');
const http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const types={'.wasm':'application/wasm','.task':'application/octet-stream','.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.txt':'text/plain','.md':'text/plain'};
function previewServer(){
 build();
 return http.createServer((request,response)=>{
    const uri=request.url.split('?')[0];
    const file=uri==='/'?'index.html':uri.slice(1);
    if(!['GET','HEAD'].includes(request.method)||! /^(study\.html|index\.html|LUCIDE-LICENSE\.txt|vision\/(wasm\/)?[A-Za-z0-9_][\w.\-]+)$/.test(file)||!fs.existsSync('dist/'+file)||!fs.statSync('dist/'+file).isFile()){
      response.writeHead(404);response.end();return
    }
    const body=fs.readFileSync('dist/'+file);
    response.writeHead(200,{'Content-Type':types[path.extname(file)]||types['.task'],'Content-Length':body.length,'Cache-Control':file==='index.html'?'no-store':'no-cache','X-Content-Type-Options':'nosniff','Permissions-Policy':'camera=(self), microphone=(self)','Referrer-Policy':'no-referrer'});
    response.end(request.method==='HEAD'?undefined:body)
 })
}
function serve(port=5173){return previewServer().listen(port,'127.0.0.1')}
module.exports={serve,previewServer};
if(require.main===module){
 const server=serve(Number(process.env.PORT)||5173);
 server.on('listening',()=>console.log('Shower Club · http://127.0.0.1:'+server.address().port+'   按 Ctrl+C 退出'));
 server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'端口已占用，请更换 PORT。':e.message);process.exitCode=1})
}
