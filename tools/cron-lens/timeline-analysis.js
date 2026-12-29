(function(root){"use strict";
function series(events,from,to){
 const changes=new Map(),at=t=>{if(!changes.has(t))changes.set(t,{delta:0,point:0});return changes.get(t)};
 for(const e of events){if(e.end>e.start){const a=Math.max(e.start,from),b=Math.min(e.end,to);if(b>a){at(a).delta++;at(b).delta--;}}else if(e.start>=from&&e.start<to)at(e.start).point++;}
 at(from);at(to);const times=[...changes.keys()].sort((a,b)=>a-b),steps=[],points=[];let active=0,max=0;
 for(let i=0;i<times.length;i++){const t=times[i],c=changes.get(t);active+=c.delta;if(c.point){points.push({time:t,count:active+c.point});max=Math.max(max,active+c.point);}if(i+1<times.length){steps.push({start:t,end:times[i+1],count:active});max=Math.max(max,active);}}
 return {from,to,steps,points,max};
}
function bins(s,from,to,n){
 n=Math.max(1,Math.floor(n));const active=new Uint32Array(n),points=new Uint32Array(n);if(!s||to<=from)return {active,points,max:0};
 const scale=n/(to-from);let max=0;
 for(const q of s.steps){if(q.end<=from||q.start>=to||!q.count)continue;const a=Math.max(0,Math.floor((q.start-from)*scale)),b=Math.min(n-1,Math.ceil((q.end-from)*scale)-1);for(let i=a;i<=b;i++)active[i]=Math.max(active[i],q.count);max=Math.max(max,q.count);}
 for(const q of s.points){if(q.time<from||q.time>=to)continue;const i=Math.min(n-1,Math.floor((q.time-from)*scale));points[i]=Math.max(points[i],q.count);max=Math.max(max,q.count);}
 return {active,points,max};
}
root.CronLensTimeline={series,bins};
})(globalThis);
