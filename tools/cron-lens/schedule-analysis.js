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
const E=root.CronLensEngine;
const cache=new Map();
function parse(j){
 const key=j.mode+'\n'+j.expr;
 if(cache.has(key))return cache.get(key);
 const cron=E.parse(j.expr,j.mode);
 if(cache.size>=16)cache.clear();
 cache.set(key,cron);
 return cron;
}
function stream(cron,a,b,zone,shift,id,delta,budget){
 const chunks=[];
 let count=0;
 for(const block of E.blocks(cron,a,b,zone)){
  budget.tick();
  const {lo,hi,base,values}=block,n=hi-lo,first=base+values[lo]*1000+shift;
  const last=base+values[hi-1]*1000+shift,prev=chunks.at(-1);
  if(cron.period&&prev&&prev.last+cron.period===first)prev.last=last;
  else{
   budget.allocate();
   chunks.push({first,last,base:base+shift,lo,values});
  }
  count+=n;
 }
 let k=0,index=0;
 return {id,delta,count,chunks,step:cron.period,time:chunks[0]?.first??Infinity,
  get last(){return chunks[k]?.last},
  get nextBlock(){return chunks[k+1]?.first??Infinity},
  advance(skip=1){
   const c=chunks[k];
   if(this.step)this.time+=skip*this.step;
   else this.time=c.base+c.values[c.lo+(++index)]*1000;
   if(!(this.time<=c.last)){
    this.time=chunks[++k]?.first??Infinity;
    index=0;
   }
  }};
}
function gcd(a,b){while(b)[a,b]=[b,a%b];return a}
// All streams contributing to the bucket must cover complete cycles,
// including the shifted end streams. Non-zero net change forbids skipping.
function pattern(streams,a,b){
 let period=1;
 const balance=new Map();
 for(const s of streams){
  if(s.time>=b)continue;
  if(!s.step||s.nextBlock<b||s.time>=a+s.step||s.last<b-s.step)return 0;
  period=period/gcd(period,s.step)*s.step;
  if(period*4>b-a)return 0;
  if(s.delta)balance.set(s.id,(balance.get(s.id)||0)+s.delta/s.step);
 }
 if(period===1||[...balance.values()].some(Boolean))return 0;
 return period;
}
function snapshot(state){
 return state.rules.map(({summary:s})=>[s.episodes,s.segments,s.points]);
}
// The second cycle starts with the same participants as every subsequent
// cycle. Skip only rows outside the requested pages, preserving open ends.
function repeat(state,before,times){
 const changes=state.rules.map(({summary:s,open},i)=>{
  const [a,b,c]=before[i];
  if(s.segments!==b&&open)times=0;
  return [s.episodes-a,s.segments-b,s.points-c];
 });
 const totals=[0,0];
 changes.forEach(([,s,p],i)=>totals[i?1:0]+=s+p);
 state.pages.forEach((p,i)=>{
  if(totals[i]&&p.total<p.offset+p.size)
   times=Math.min(times,Math.max(0,Math.floor((p.offset-p.total)/totals[i])));
 });
 if(!times)return 0;
 state.pages.forEach((p,i)=>p.total+=times*totals[i]);
 state.rules.forEach(({summary:s},i)=>{
  const [a,b,c]=changes[i];
  s.episodes+=a*times;s.segments+=b*times;s.points+=c*times;
 });
 return times;
}
function analyze(q){
 const {from,to,zone,revision=0}=q,base={version:1,from,to,zone,revision};
 const started=performance.now(),invalid=[],streams=[],perJob=[],jobs=[],initial=new Map();
 let operations=0,chunks=0,triggerCount=0,carryInCount=0;
 const diagnostics=()=>({operations,chunks,elapsedMs:performance.now()-started,invalid});
 function stop(reason,status='incomplete'){throw Object.assign(Error(reason),{status})}
 const budget={
  tick(n=1){
   operations+=n;
   if(operations>Math.min(q.budget?.operations??40000000,40000000))stop('operations');
   if((operations&1023)<n||operations===1){
    if(q.cancelled?.())stop('cancelled','cancelled');
    if(performance.now()-started>Math.min(q.budget?.ms??8000,8000))stop('time');
   }
  },
  allocate(){if(++chunks>200000)stop('memory')}
 };
 try{
  const n=q.bins??512,size=q.pageSize??50,limit=q.renderLimit??2500;
  if(![from,to,n,size,limit,q.offsets?.global??0,q.offsets?.constraints??0].every(Number.isSafeInteger)||
    from<Date.UTC(1970,0,1)||to>Date.UTC(2400,0,1)||to<=from||to-from>1464*E.DAY||
    n<1||n>2048||size<0||size>100||limit<0||limit>2500||
    q.jobs.length>50||(q.mutexGroups||[]).length>50||Object.values(q.offsets||{}).some(v=>v<0))stop('request','error');
  if(typeof zone!=="string"||!zone||zone.length>128||!Array.isArray(q.jobs)||
    !Array.isArray(q.mutexGroups||[])||!Number.isSafeInteger(revision)||revision<0)stop("request","error");
  const groups=new Set();
  for(const g of q.mutexGroups||[]){
   if(typeof g.id!=="string"||g.id.length>101||groups.has(g.id)||
    !Array.isArray(g.members)||g.members.length>50)stop("group","error");
   groups.add(g.id);
  }
  E.parts(from,zone);
  const seen=new Set();
  for(const j of q.jobs){
   if(j.enabled===false)continue;
   if(typeof j.id!=='string'||j.id.length>101||seen.has(j.id))stop('id','error');
   seen.add(j.id);
   let cron;
   try{
    if(typeof j.expr!=='string'||j.expr.length>512||!Number.isFinite(j.duration)||j.duration<0||j.duration>365*E.DAY)throw Error('job');
    cron=parse(j);
   }catch{invalid.push(j.id);continue}
   const d=Math.round(j.duration);
   jobs.push(j);
   const starts=stream(cron,from,to,zone,0,j.id,d?1:0,budget);
   let carry=0;
   if(d){
    for(const block of E.blocks(cron,from-d+1,from,zone)){budget.tick();carry+=block.hi-block.lo}
    if(carry)initial.set(j.id,carry);
    const ends=stream(cron,from-d,to-d,zone,d,j.id,-1,budget);
    if(ends.time===from)initial.set(j.id,carry+1); // move() removes this boundary run before observation
    if(ends.count)streams.push(ends);
   }
   if(starts.count)streams.push(starts);
   triggerCount+=starts.count;carryInCount+=carry;
   perJob.push({id:j.id,triggerCount:starts.count,carryInCount:carry,duration:d});
  }
  const state=sweep(jobs,q.mutexGroups||[],q.offsets,size);
  const bins={active:new Uint32Array(n),points:new Uint32Array(n),violations:new Uint8Array(n)};
  const tracks=perJob.map(j=>({id:j.id,bins:new Uint8Array(n)}));
  let current={active:0,point:0,violation:false};
  function interval(a,b,i){
   let t=a;
   while(t<b){
    const delta=t===from?initial:new Map(),points=[];
    let next=b;
    for(const s of streams){
     if(s.time===t){
      if(s.delta)delta.set(s.id,(delta.get(s.id)||0)+s.delta);
      else points.push(s.id);
      s.advance();
     }
     next=Math.min(next,s.time);
    }
    budget.tick(1+streams.length);
    if(delta.size||points.length)current=state.move(t,delta,points);
    bins.active[i]=Math.max(bins.active[i],current.active);
    bins.points[i]=Math.max(bins.points[i],current.point);
    if(current.violation)bins.violations[i]=1;
    if(current.point)current={active:current.active,point:0,violation:state.rules.slice(1).some(r=>r.active>=2)};
    t=next;
   }
  }
  for(let i=0;i<n;i++){
   const a=from+Math.ceil((to-from)*i/n),b=from+Math.ceil((to-from)*(i+1)/n);
   if(a>=b){
    // A sub-ms bucket cannot contain a new integer instant. The positive
    // occupancy persists from the previous bucket, but points do not.
    bins.active[i]=current.active;
    bins.violations[i]=current.violation?1:0;
    continue;
   }
   // Fractional bucket boundaries may straddle the last millisecond
   // of a positive run before a transition at ceil(boundary).
   if((to-from)*i%n){
    bins.active[i]=current.active;
    if(current.violation)bins.violations[i]=1;
   }
   const period=q.sparse?0:pattern(streams,a,b);
   let t=a;
   if(period){
    interval(t,t+period,i);t+=period;
    while(t+period<=b){
      const before=snapshot(state);
      interval(t,t+period,i);t+=period;
      const cycles=repeat(state,before,Math.floor((b-t)/period));
      if(cycles){
       for(const s of streams)if(s.time<b)s.advance(cycles*period/s.step);
       t+=cycles*period;
      }
    }
   }
   if(t<b)interval(t,b,i);
  }
  const executionCount=triggerCount+carryInCount,events=[];
  const mode=executionCount<=limit?'individual':'aggregated';
  for(const [i,j] of perJob.entries()){
   const cron=parse(jobs[i]),d=j.duration;
   if(mode==='individual'){
    const result=E.getOccurrences(cron,d?from-d+1:from,to,zone,limit);
    for(const start of result.times)events.push({id:j.id,start,end:start+d});
   }else{
    // Presence, not concurrency: at least one execution intersects this bin.
    const iter=E.blocks(cron,d?from-d+1:from,to,zone);
    let block=iter.next().value;
    for(let k=0;k<n;k++){
     const a=from+Math.ceil((to-from)*k/n),b=from+Math.ceil((to-from)*(k+1)/n);
     const lo=d?from+Math.floor((to-from)*k/n)-d+1:a;
     while(block&&block.base+block.values[block.hi-1]*1000<lo)block=iter.next().value;
     if(!block)break;
     let l=block.lo,r=block.hi;
     while(l<r){const mid=(l+r)>>>1;if(block.base+block.values[mid]*1000<lo)l=mid+1;else r=mid}
     if((d||a<b)&&l<block.hi&&block.base+block.values[l]*1000<b)tracks[i].bins[k]=1;
    }
   }
  }
  if(q.cancelled?.())stop("cancelled","cancelled");
  if(performance.now()-started>Math.min(q.budget?.ms??8000,8000))stop("time");
  return {...base,status:'exact',triggerCount,carryInCount,executionCount,perJob,...state.finish(to),
   render:{mode,limit,bins,events,tracks:mode==='aggregated'?tracks:[]},
   diagnostics:{...diagnostics(),exact:true,omittedEvents:executionCount-events.length}};
 }catch(e){
  return {...base,status:e.status||'error',reason:e.message,diagnostics:{...diagnostics(),exact:false}};
 }
}
root.CronLensAnalysis={sweep,analyze};
})(globalThis);
