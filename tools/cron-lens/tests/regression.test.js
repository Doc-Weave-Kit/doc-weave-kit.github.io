const test=require('node:test'),assert=require('node:assert/strict');
require('../engine');require('../schedule-analysis');
const worker=CronLensAnalysis.analyze;
const {job,request,from}=require('./harness');
const oracle=require('./oracle');
test('steady state includes 3599 prior runs and one new trigger',()=>{
 const q=request([job('A')]),r=worker(q);
 assert.equal(r.peakConcurrency??r.overlap.max,3600);
 assert.equal(r.carryInCount,3599);
 assert.equal(r.triggerCount,1);
 assert.equal(r.rules[0].episodes,1);
});
test('constant concurrency with different global and group participants',()=>{
 const q=request([job('A','0 * * * * *',10000),job('B','0 * * * * *',5000),job('C','5 * * * * *',5000)],10000);
 q.mutexGroups=[{id:'G',members:['A','B','C']}];
 const expected=oracle(q,(j,s)=>s===from+(j.id==='C'?5000:0)),r=worker(q);
 assert.deepEqual(r.global?.rows??r.overlap.regions,expected.global.rows);
 assert.deepEqual(r.constraints.rows.filter(x=>x.id==='G').map(({id,kind,...row})=>row),expected.rules.G.rows);
});
test('late overlap and details survive every render cap',()=>{
 const q=request([job('A','* * * * * *',0),job('B','0 59 0 * * *',0)],3600000);
 for(const renderLimit of [0,1,2500,17]){
  const r=worker({...q,renderLimit});
  assert.equal(r.triggerCount,3601);
  assert.equal(r.global.rows[0].start,from+3540000);
  assert.equal(r.global.points,1);
 }
});
