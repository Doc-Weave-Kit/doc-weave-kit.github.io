const test=require('node:test'),assert=require('node:assert/strict');
require('../request-manager');
test('rapid edits terminate obsolete work and settle promises independently',async()=>{
 const workers=[];
 const manager=CronLensRequests(()=>{
  const w={postMessage(m){this.request=m},terminate(){this.dead=true}};
  workers.push(w);return w;
 });
 const a=manager.send('main','range',{zone:'UTC'});
 const b=manager.send('overview','range',{});
 const c=manager.send('main','range',{zone:'Asia/Shanghai'});
 await assert.rejects(a,{name:'AbortError'});
 assert.equal(workers[0].dead,true);
 workers[0].onmessage({data:workers[0].request});
 workers[2].onmessage({data:workers[2].request});
 assert.equal((await c).zone,'Asia/Shanghai');
 manager.cancel('overview');
 await assert.rejects(b,{name:'AbortError'});
 const d=manager.send('main','range',{});
 workers[2].onerror({message:'failure'});
 await assert.rejects(d,/failure/);
});
