// Run from the repository with Node 18+. No build step is needed on Pages.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'../tools/time-atlas');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const version=process.argv[2]||read('index.html').match(/time-atlas-version" content="([^"]+)/)[1];
if(!/^\d{8}-\d+$/.test(version))throw Error('Expected YYYYMMDD-N');
function emit(name,s){
 if(process.argv[2])fs.writeFileSync(path.join(dir,name),s);
 else if(s!==read(name))throw Error('Stale '+name);
}
const files=new Set(['./index.html']);
for(const name of ['index.html','manifest.webmanifest','style.css']){
 const source=read(name).replace(/\d{8}-\d+/g,version).replace(/(\.\/icons\/doc-weave-kit.svg)"/,'$1?v='+version+'"')
 .replace(/\?v=[\w-]+/g,'?v='+version);
 for(const [,url] of source.matchAll(/"((?:\.\/|\/assets\/)[^"]+\?v=[\w-]+)"/g))files.add(url);
 emit(name,source);
}
for(const file of fs.readdirSync(path.join(dir,'art')).sort())files.add('./art/'+file+'?v='+version);
for(const file of ['astronomy.js','sky.js','vendor/astronomy.browser.min.js']){
 if(fs.existsSync(path.join(dir,file)))files.add('./'+file+'?v='+version);
}
const hashes={};
for(const url of files){
 const file=url.split('?')[0];
 const data=fs.readFileSync(path.join(dir,file.startsWith('/')?'../..':'',file));
 hashes[url]=crypto.createHash('sha256').update(data).digest('hex');
}
emit('sw.js',read('sw.js').replace(/VERSION="[^"]*"/,'VERSION="'+version+'"')
 .replace(/const manifest=[\s\S]*?;\n/,'const manifest='+JSON.stringify(hashes,null,1)+';\n'));
console.log(version,files.size,'resources');
