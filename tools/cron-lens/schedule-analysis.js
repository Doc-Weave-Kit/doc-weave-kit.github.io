/* v1: {revision,from,to,zone,jobs,mutexGroups,bins,renderLimit,offsets,pageSize}.
 * Durations and instants in ms. Only status=exact has numerical results.
 * Global and combined constraint pages are independent, in start-time order.
 * Participants are sorted [jobId, multiplicity] pairs. Points never break a run.
 */
(function(root){
"use strict";
function page(offset,size){
 return {offset,size,total:0,rows:[]};
}
function rule(id,kind,target){
 return {id,kind,target,counts:new Map(),active:0,open:null,
  summary:{id,kind,peak:0,activePeak:0,episodes:0,segments:0,points:0}};
}
function record(r,time,point,count,instant){
 const p=r.target;
 const index=p.total++;
 if(index<p.offset||index>=p.offset+p.size)return null;
 const participants=new Map(r.counts);
 if(point)for(const id of instant)participants.set(id,(participants.get(id)||0)+1);
 const row={start:time,end:time,count,point,participants:[...participants].sort(([a],[b])=>a<b?-1:a>b?1:0)};
 if(r.kind!=='global')Object.assign(row,{id:r.id,kind:r.kind});
 p.rows.push(row);
 return row;
}
// Apply all net changes at once. A replacement run of the same job at a
// boundary is invisible to participants. A point sees the post-change state.
function sweep(jobs,groups,offsets={},size=50){
 const globalPage=page(offsets.global||0,size),constraints=page(offsets.constraints||0,size);
 const global=rule(null,'global',globalPage);
 const members=new Map(jobs.map(j=>[j.id,[global]])),rules=[global];
 function add(id,kind,ids){
  const r=rule(id,kind,constraints);
  rules.push(r);
  for(const key of new Set(ids))members.get(key)?.push(r);
 }
 for(const g of groups)add(g.id,'group',g.members);
 for(const j of jobs)if(j.reentrant===false)add(j.id,'reentry',[j.id]);
 let violated=0;
 function move(time,deltas,points){
  const dirty=new Set(),dots=new Map();
  for(const [id,delta] of deltas){
   if(!delta)continue;
   for(const r of members.get(id)){
    if(!dirty.has(r)){
     if(r.open)r.open.end=time;
     r.open=null;
     r.was=r.active>=2;
     dirty.add(r);
    }
    const n=(r.counts.get(id)||0)+delta;
    if(n)r.counts.set(id,n);else r.counts.delete(id);
    r.active+=delta;
   }
  }
  for(const id of points)for(const r of members.get(id)){
   if(!dots.has(r))dots.set(r,[]);
   dots.get(r).push(id);
  }
  for(const r of dirty){
   const s=r.summary;
   s.activePeak=Math.max(s.activePeak,r.active);
   s.peak=Math.max(s.peak,r.active);
   if(r.active>=2){
    if(!r.was){s.episodes++;if(r!==global)violated++}
    s.segments++;
    r.open=record(r,time,false,r.active);
   }else if(r.was&&r!==global)violated--;
  }
  let pointViolation=false;
  for(const [r,ids] of dots){
   const n=r.active+ids.length;
   r.summary.peak=Math.max(r.summary.peak,n);
   if(n>=2){
    r.summary.points++;
    record(r,time,true,n,ids);
    if(r!==global)pointViolation=true;
   }
  }
  return {active:global.active,point:points.length?global.active+points.length:0,violation:violated>0||pointViolation};
 }
 function finish(to){
  for(const r of rules)if(r.open)r.open.end=to;
  return {global:{...global.summary,...globalPage},rules:rules.slice(1).map(r=>r.summary),
   constraints,peakConcurrency:global.summary.peak,activePeak:global.summary.activePeak};
 }
 return {move,finish,rules,pages:[globalPage,constraints]};
}
root.CronLensAnalysis={sweep};
})(globalThis);
