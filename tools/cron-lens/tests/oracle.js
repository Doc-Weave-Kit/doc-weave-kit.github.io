// Independent small-window oracle. Predicates are supplied by fixtures, never parsed.
module.exports=function oracle({from,to,jobs,mutexGroups},predicate,n=10){
 const executions=[];
 for(const j of jobs){
  if(j.enabled===false||j.invalid)continue;
  const duration=Math.round(j.duration);
  for(let s=Math.floor((from-duration)/1000)*1000;s<to;s+=1000)
   if((duration?s+duration>from:s>=from)&&predicate(j,s))executions.push({id:j.id,start:s,end:s+duration});
 }
 const cuts=[...new Set([from,to,...executions.flatMap(e=>[e.start,e.end]).filter(t=>t>from&&t<to)])].sort((a,b)=>a-b);
 const bins={active:Array(n).fill(0),points:Array(n).fill(0)};
 function rule(ids,global=false){
  const rows=[];let peak=0,activePeak=0,episodes=0,last;
  for(let k=0;k<cuts.length-1;k++){
   const start=cuts[k],end=cuts[k+1];
   const active=executions.filter(e=>ids.has(e.id)&&e.start<=start&&start<e.end);
   const dots=executions.filter(e=>ids.has(e.id)&&e.start===start&&e.end===start);
   const all=active.concat(dots);
   peak=Math.max(peak,all.length);activePeak=Math.max(activePeak,active.length);
   if(global)for(let i=0;i<n;i++){
    const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n;
    if(a<end&&b>start)bins.active[i]=Math.max(bins.active[i],active.length);
    if(dots.length&&a<=start&&start<b)bins.points[i]=Math.max(bins.points[i],all.length);
   }
   function detail(events,point){
    const counts=new Map();
    for(const e of events)counts.set(e.id,(counts.get(e.id)||0)+1);
    return {start,end:point?start:end,count:events.length,point,participants:[...counts].sort()};
   }
   if(active.length>=2){
    const row=detail(active,false);
    if(last?.end!==start)episodes++;
    if(last?.end===start&&JSON.stringify(last.participants)===JSON.stringify(row.participants))last.end=end;
    else rows.push(last=row);
   }
   if(dots.length&&all.length>=2)rows.push(detail(all,true));
  }
  return {peak,activePeak,episodes,rows};
 }
 const ids=new Set(jobs.map(j=>j.id));
 return {global:rule(ids,true),bins,carryInCount:executions.filter(e=>e.start<from).length,
 triggerCount:executions.filter(e=>e.start>=from).length,
 rules:Object.fromEntries([...mutexGroups,...jobs.filter(j=>j.enabled!==false&&!j.invalid&&!j.reentrant).map(j=>({id:j.id,members:[j.id]}))].map(g=>[g.id,rule(new Set(g.members))]))};
};
