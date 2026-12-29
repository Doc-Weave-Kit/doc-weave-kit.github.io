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
const files=new Set(['./index.html']),sources=new Map();
for(const name of ['index.html','manifest.webmanifest','style.css']){
 const source=read(name).replace(/\d{8}-\d+/g,version).replace(/(\.\/icons\/doc-weave-kit.svg)"/,'$1?v='+version+'"')
 .replace(/\?v=[\w-]+/g,'?v='+version);
 for(const [,url] of source.matchAll(/"((?:\.\/|\/assets\/)[^"]+\?v=[\w-]+)"/g))files.add(url);
 sources.set(name,source);
}
for(const file of fs.readdirSync(path.join(dir,'art')).sort())files.add('./art/'+file+'?v='+version);
for(const file of ['astronomy.js','sky.js','vendor/astronomy.browser.min.js']){
 if(fs.existsSync(path.join(dir,file)))files.add('./'+file+'?v='+version);
}
// The fixed-width decimal metadata makes the index's own size stable.
const sizeMeta=/time-atlas-package-bytes" content="\d{10}"/;
if(!sizeMeta.test(sources.get('index.html')))throw Error('Missing package size metadata');
const fileBytes=url=>{
 const file=url.split('?')[0];
 const name=file.replace(/^\.\//,'');
 return sources.has(name)?Buffer.from(sources.get(name)):fs.readFileSync(path.join(dir,file.startsWith('/')?'../..':'',file));
};
const bytes=[...files].reduce((sum,url)=>sum+fileBytes(url).length,0);
if(bytes>=1e10)throw Error('Package too large');
sources.set('index.html',sources.get('index.html').replace(sizeMeta,'time-atlas-package-bytes" content="'+String(bytes).padStart(10,'0')+'"'));
for(const [name,source] of sources)emit(name,source);
const hashes={};
for(const url of files){
 const file=url.split('?')[0];
 const data=fs.readFileSync(path.join(dir,file.startsWith('/')?'../..':'',file));
 hashes[url]=crypto.createHash('sha256').update(data).digest('hex');
}
emit('sw.js',read('sw.js').replace(/VERSION="[^"]*"/,'VERSION="'+version+'"')
 .replace(/const manifest=[\s\S]*?;\n/,'const manifest='+JSON.stringify(hashes,null,1)+';\n'));
console.log(version,files.size,'resources');
