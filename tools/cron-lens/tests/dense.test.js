const test=require('node:test'),assert=require('node:assert/strict');
const {job,request,from}=require('./harness'),fixture=require('./benchmark');
require('../schedule-analysis');
const {analyze}=CronLensAnalysis;
for(const n of [1,10,50])test(n+' dense jobs, year',()=>{
 const r=analyze(fixture('dense',n,365*86400000));
 assert.equal(r.status,'exact');
 assert.equal(r.peakConcurrency,n*3600);
 assert.equal(r.triggerCount,n*31536000);
 assert.equal(r.carryInCount,n*3599);
 assert.equal(r.global.episodes,1);
 assert.equal(r.global.segments,1);
 assert.ok(r.render.bins.active.every(x=>x===n*3600));
 assert.ok(r.rules.every(g=>g.episodes===1));
});
test('day, points and runs, dense and sparse',()=>{
 for(const sparse of [false,true])for(const duration of [0,3600000]){
  const r=analyze({...request([job('a','* * * * * *',duration)],86400000),sparse});
  assert.equal(r.triggerCount,86400);
  assert.equal(r.carryInCount,duration?3599:0);
  assert.equal(r.peakConcurrency,duration?3600:1);
  assert.equal(r.rules[0].episodes,duration?1:0);
 }
});
test('period skipping preserves page interiors, boundaries, and partial buckets',()=>{
 for(const duration of [0,1500.49,2000.7])for(const offset of [0,974,2000,3510]){
  const q={...request([job('a','* * * * * *',duration),job('b','* * * * * *',0)],3600123),bins:7,offsets:{global:offset,constraints:offset}};
  q.mutexGroups=[{id:'g',members:['a','b']}];
  const {diagnostics,...actual}=analyze(q),{diagnostics:d,...expected}=analyze({...q,sparse:true});
  assert.equal(actual.status,'exact');
  assert.deepEqual(actual,expected);
 }
});
test('budget, cancellation and invalid input never synthesize a zero peak',()=>{
 const q=request([job('a')]);
 for(const [extra,status] of [[{budget:{operations:0}},'incomplete'],[{cancelled:()=>true},'cancelled'],[{to:NaN},'error']]){
  const r=analyze({...q,...extra});assert.equal(r.status,status);assert.equal(r.peakConcurrency,undefined);
 }
});
test('366 days, year-long carry-in, and a single wide display bucket',()=>{
 const d=86400000;
 for(const span of [1000,366*d]){
  const r=analyze({...request([job('a','* * * * * *',365*d)],span),bins:1});
  assert.equal(r.status,'exact');
  assert.equal(r.carryInCount,31535999);
  assert.equal(r.triggerCount,span/1000);
  assert.equal(r.peakConcurrency,31536000);
 }
});
test('calendar discontinuities inside a single bucket agree with uncompressed traversal',()=>{
 for(const [zone,start] of [['Australia/Lord_Howe','2026-04-04'],['America/New_York','2026-03-08'],['Pacific/Apia','2011-12-29']]){
  const from=Date.parse(start);
  const q={jobs:[job('a','0 */5 * * * *',3600125),job('b','0 */15 * * * *',0)],zone,from,to:from+3*86400000,bins:1};
  const {diagnostics,...r}=analyze(q),{diagnostics:d,...other}=analyze({...q,sparse:true});
  assert.equal(r.status,'exact');
  assert.deepEqual(r,other);
 }
});
