const {worker,job,request}=require('./harness');
const {cpus}=require('node:os');
const day=86400000,repeats=Number(process.env.RUNS||5);
const cases={dense:()=>job(''),sparse:i=>job('',i%2?'0 0 2 * * MON':'0 0 9 * * *',7200000),
 minute:i=>job('',i%60+' * * * * *',90000),mixed:i=>job('',['0 0 2 * * *','0 */5 * * * *','0 0 * * * MON','0 0 */2 * * *'][i%4],(i+1)*3600000),
 phase:i=>job('',i%5+'/5 * * * * *',3600123+i*17)};
function fixture(name,n,span){
 const jobs=Array.from({length:n},(_,i)=>({...cases[name](i),id:'j'+i}));
 return {...request(jobs,span),renderLimit:2500,bins:1024,mutexGroups:jobs.map((j,i)=>({id:'g'+i,members:[...new Set([j.id,jobs[(i+1)%n].id])]}))};
}
if(require.main===module){
 console.log('#',cpus()[0].model,process.version,process.platform,repeats,'runs, ms, MiB');
 console.log('case,jobs,seconds,cold,warmP95,rssHigh,payloadKiB,status,triggers,peak');
 for(const name of Object.keys(cases))for(const n of [1,10,50])for(const span of [1000,day,30*day,365*day]){
  if(process.env.BASELINE&&!(n===1&&name==='dense'||n===50&&name==='mixed'&&span===30*day))continue;
  const q=fixture(name,n,span),times=[];let r;
  for(let i=0;i<repeats;i++){const t=performance.now();r=worker(q);times.push(performance.now()-t)}
  const first=times.shift(),p95=times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1];
  console.log([name,n,span/1000,first.toFixed(2),p95?.toFixed(2),Math.ceil(process.resourceUsage().maxRSS/1024),Math.ceil(JSON.stringify(r).length/1024),r.status||'legacy',r.triggerCount,r.peakConcurrency??r.overlap?.max].join(','));
 }
}
module.exports=fixture;
