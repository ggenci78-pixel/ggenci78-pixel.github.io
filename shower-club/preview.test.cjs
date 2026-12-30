'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {previewServer}=require('./start.cjs');
test('offline preview is self-contained and serves only the intended document',()=>{
 const srv=previewServer();
 function request(url,method='GET'){
   const r={writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body}};
   srv.emit('request',{url,method},r);return r
 }
 const home=request('/');
 assert.equal(home.status,200);assert.equal(home.body.length,home.headers['Content-Length']);
 const page=home.body.toString();
 assert.equal(page,fs.readFileSync('dist/index.html','utf8'));
 assert.match(page,/data:image\/webp;base64,/);
 assert.doesNotMatch(page,/%SOURCE%|%PHOTO%|%ICON%|%CSS%|<script src=|https?:\/\//);
 assert.equal(request('/study.html').status,200);assert.equal(request('/?debug=1').status,200);assert.equal(request('/index.html','HEAD').body,undefined);
 for(const url of ['/input.js','/../','/secret','/qa/smoke.html'])assert.equal(request(url).status,404);
 assert.equal(request('/','POST').status,404)
});
