const test=require('node:test'),assert=require('node:assert/strict');
const {worker,job,request,from}=require('./harness');
const oracle=require('./oracle');
function verify(q,predicate){
 const expected=oracle(q,predicate,q.bins);
 for(const sparse of [false,true]){
  const r=worker({...q,sparse,pageSize:100});
  assert.equal(r.status,'exact');
  for(const k of ['triggerCount','carryInCount'])assert.equal(r[k],expected[k],k);
  for(const k of ['active','points'])assert.deepEqual([...r.render.bins[k]],expected.bins[k],k);
  for(const s of [r.global,...r.rules]){
   const e=s.id?expected.rules[s.id]:expected.global;
   for(const k of ['peak','activePeak','episodes'])assert.equal(s[k],e[k],k);
   assert.equal(s.points,e.rows.filter(q=>q.point).length);
   assert.equal(s.segments,e.rows.filter(q=>!q.point).length);
   const rows=s.id?r.constraints.rows.filter(q=>q.id===s.id).map(({id,kind,...rest})=>rest):s.rows;
   assert.deepEqual(rows,e.rows);
  }
  for(const rows of [r.global.rows,r.constraints.rows])assert.ok(rows.every((q,i)=>!i||q.start>=rows[i-1].start));
 }
}
test('half-open edges, omitted invalid and disabled jobs, fractional durations',()=>{
 const jobs=[job('a','0 * * * * *',5000.3),job('b','5 * * * * *',4999.6),job('c','0,5,10 * * * * *',0),
  job('d','0 * * * * *',0),{...job('x'),enabled:false},{...job('y','bad'),invalid:true}];
 const q={...request(jobs,10000),bins:13,mutexGroups:[{id:'g',members:['a','b','c']},{id:'h',members:['c','d']}]};
 const pred=(j,t)=>({a:[0],b:[5000],c:[0,5000,10000],d:[0]})[j.id].includes(t-from);
 verify(q,pred);verify({...q,from:from+5000},pred);
 assert.equal(worker({...q,from:from+5000}).carryInCount,0);
 assert.deepEqual(worker(q).diagnostics.invalid,['y']);
 for(const d of [NaN,-1,Infinity,365*86400000+1])assert.deepEqual(worker(request([job('bad','* * * * * *',d)])).diagnostics.invalid,['bad']);
});
test('independent wall-clock predicate and brute-force participant oracle, 96 seeds',()=>{
 for(let seed=1;seed<=96;seed++){
  let x=seed;
  const random=n=>(x=(Math.imul(x,1664525)+1013904223)>>>0)%n;
  const zone=['UTC','UTC+05:45','America/New_York','Australia/Lord_Howe'][seed%4];
  const start=[from,from,Date.parse('2026-11-01T06:00Z'),Date.parse('2026-04-04T15:00Z')][seed%4]-4000+random(1000);
  const jobs=Array.from({length:4},(_,i)=>{
   const mode=['linux','spring','quartz'][random(3)],step=[1,2,3,5,10][random(5)];
   const expr=mode==='linux'?'* * * * *':'*/'+step+' * * '+(mode==='spring'?'* * *':'? * *');
   return {...job('j'+i,expr,[0,0,0.4,0.5,999.6,1001,2050.75,6000][random(8)]),mode,step,enabled:i!==3||seed%3!==0,reentrant:i%2===0};
  });
  const q={jobs,zone,from:start,to:start+8000+random(2000),bins:7+random(9),mutexGroups:[
   {id:'g',members:['j0','j1','j2']},{id:'h',members:['j1','j3']}]};
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone==='UTC+05:45'?'Asia/Kathmandu':zone,second:'2-digit'});
  try{
   verify(q,(j,t)=>j.mode==='linux'?Number(clock.format(t))===0:Number(clock.format(t))%j.step===0);
   const cut=start+4000,full=worker(q),a=worker({...q,to:cut}),b=worker({...q,from:cut});
   assert.equal(full.triggerCount,a.triggerCount+b.triggerCount);
   assert.equal(full.peakConcurrency,Math.max(a.peakConcurrency,b.peakConcurrency));
   const stitched=a.global.rows.some(r=>!r.point&&r.end===cut)&&b.global.rows.some(r=>!r.point&&r.start===cut);
   assert.equal(full.global.episodes,a.global.episodes+b.global.episodes-Number(stitched));
   const normalized=({render,diagnostics,id,...metrics})=>metrics;
   for(const renderLimit of [0,1,17,2500])assert.deepEqual(normalized(worker({...q,renderLimit})),normalized(full));
  }catch(e){e.message='seed '+seed+': '+e.message;throw e}
 }
});
