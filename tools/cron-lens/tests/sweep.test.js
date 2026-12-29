const test=require('node:test'),assert=require('node:assert/strict');
require('../schedule-analysis');
test('participant changes split global and group segments but not episodes',()=>{
 const s=CronLensAnalysis.sweep(['A','B','C'].map(id=>({id,reentrant:false})),[{id:'G',members:['A','B','C']}]);
 s.move(0,[['A',1],['B',1]],[]);
 s.move(5,[['B',-1],['C',1]],[]);
 s.move(10,[['A',1],['C',-1]],['B']);
 const r=s.finish(15);
 for(const rows of [r.global.rows,r.constraints.rows.filter(q=>q.id==='G')]){
  assert.deepEqual(rows.map(q=>[q.start,q.end,q.participants]),[
   [0,5,[['A',1],['B',1]]],[5,10,[['A',1],['C',1]]],[10,15,[['A',2]]],[10,10,[['A',2],['B',1]]]]);
 }
 assert.equal(r.global.episodes,1);
 assert.equal(r.global.segments,3);
 assert.equal(r.rules[1].episodes,1);
 assert.equal(r.peakConcurrency,3);
});
