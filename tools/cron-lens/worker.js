importScripts("./engine.js?v=20261229-31","./schedule-analysis.js?v=20261229-31");
const E=CronLensEngine, cache=new Map();
function parse(j){const key=j.mode+"\n"+j.expr;let c=cache.get(key);if(!c){c=E.parse(j.expr,j.mode);if(cache.size>=16)cache.clear();cache.set(key,c);}return c;}
self.onmessage=({data:m})=>{
 try{
  if(m.type==="next"){const c=parse(m.job);self.postMessage({id:m.id,type:m.type,times:E.next(c,m.after,m.zone,10)});return;}
  if(m.type==="fit"){
   let first=Infinity,last=-Infinity;const now=m.now;
   for(const j of m.jobs){const a=E.next(parse(j),now-1000,m.zone,3);if(a.length){first=Math.min(first,a[0]);last=Math.max(last,a[a.length-1]+j.duration);}}
   let start=now,span=86400000;
   if(Number.isFinite(first)){if(first-now>7*86400000)start=first-Math.min(3600000,Math.max(60000,(last-first)*.05));span=Math.max(60000,(last-start)*1.14+60000);}
   self.postMessage({id:m.id,type:m.type,start,span});return;
  }
  if(m.type==="range"){
   self.postMessage({id:m.id,type:m.type,...CronLensAnalysis.analyze(m)});
   return;
  }
  throw Error("Unknown worker request");
 }catch(e){self.postMessage({id:m.id,type:m.type,error:e.message,zh:e.zh});}
};
