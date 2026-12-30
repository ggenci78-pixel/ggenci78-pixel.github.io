'use strict';
// Build the self-contained demo from the same worker and model as the server.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
require('../build.cjs').build();
const name='Shower-Club-Dew48.html';
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'offline/pack.cjs'),name],{stdio:'inherit'});
fs.copyFileSync(path.join(__dirname,'offline',name),path.resolve(root,'..',name));
