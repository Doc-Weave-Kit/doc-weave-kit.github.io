importScripts("./engine.js?v=20261229-14");
const E=CronLensEngine, cache=new Map(), MAX_PER_JOB=2500;
function parse(j){const key=j.mode+"\n"+j.expr;let c=cache.get(key);if(!c){c=E.parse(j.expr,j.mode);if(cache.size>120)cache.clear();cache.set(key,c);}return c;}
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
   const events=[],truncated=[],from=m.from,to=m.to;
   for(const j of m.jobs){
    const c=parse(j),duration=j.duration;
    // Separate carry-in from current window so a dense earlier history cannot hide current triggers.
    const carry=duration?E.getOccurrences(c,from-duration,from,m.zone,MAX_PER_JOB):{times:[],truncated:false};
    const main=E.getOccurrences(c,from,to,m.zone,MAX_PER_JOB);
    if(carry.truncated||main.truncated)truncated.push(j.id);
    for(const start of [...carry.times,...main.times]){const end=start+duration;if(duration&&end<=from)continue;events.push({id:j.id,start,end});}
   }
   const clipped=events.map(e=>e.end>e.start?{id:e.id,start:Math.max(from,e.start),end:Math.min(to,e.end)}:e);
   const mutexConflicts=[];
   for(const g of m.mutexGroups||[]){const ids=new Set(g.members),matched=clipped.filter(e=>ids.has(e.id)),o=E.overlap(matched);if(o.regions.length||o.points.length)mutexConflicts.push({id:g.id,regions:o.regions,points:o.points,max:o.max});}
   for(const j of m.jobs){if(j.reentrant!==false)continue;const o=E.overlap(clipped.filter(e=>e.id===j.id));if(o.regions.length||o.points.length)mutexConflicts.push({id:j.id,kind:"reentry",regions:o.regions,points:o.points,max:o.max});}
   self.postMessage({id:m.id,type:m.type,from,to,events,truncated,overlap:E.overlap(clipped),mutexConflicts});return;
  }
 }catch(e){self.postMessage({id:m.id,type:m.type,error:e.message,zh:e.zh});}
};
