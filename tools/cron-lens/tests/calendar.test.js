const test=require('node:test'),assert=require('node:assert/strict');
const {worker,job,request}=require('./harness');
require('../bulk-model');require('../cron-builder-model');
const E=CronLensEngine,ms=Date.parse;
function next(expr,after,mode='spring',zone='UTC',count=1){
 return E.next(E.parse(expr,mode),ms(after),zone,count).map(v=>new Date(v).toISOString().slice(0,19));
}
test('reference examples, special days, numeric weekdays and macro scope',()=>{
 const cases=[
  ['0 0 0 ? * 5#2','2020-01-01','2020-01-10T00:00:00'],
  ['0 0 0 ? * FRI#2','2020-01-10','2020-02-14T00:00:00'],
  ['0 15 10 L-1W * ? 2010','2010-10-01','2010-10-29T10:15:00','quartz'],
  ['0 0 0 LW * *','2026-02-01','2026-02-27T00:00:00'],
  ['0 0 0 1W * *','2026-07-31','2026-08-03T00:00:00'],
  ['0 0 0 ? * 6L','2026-02-01','2026-02-27T00:00:00','quartz'],
  ['0 0 0 29 FEB *','2025-01-01','2028-02-29T00:00:00'],
  ['0 0 0 31 12 ? 2099','2099-01-01','2099-12-31T00:00:00','quartz'],
  ['0 0 0 ? * 1','2026-12-26','2026-12-28T00:00:00'],
  ['0 0 0 ? * 1','2026-12-26','2026-12-27T00:00:00','quartz'],
  ['0 0 0 * * MON-SUN','2026-12-26','2026-12-27T00:00:00'],
  ['0 0 0 * * */2','2026-12-28','2026-12-30T00:00:00'],
  ['0 0 1 * MON','2026-12-29','2027-01-01T00:00:00','linux'],
  ['0 0 */2 * MON','2026-12-29','2027-01-11T00:00:00','linux'],
  ['0 0 0 1 * MON','2026-12-29','2027-02-01T00:00:00'],
  ['@weekly','2026-12-26','2026-12-27T00:00:00','linux'],
  ['@hourly','2026-12-26','2026-12-26T01:00:00'],
  ['0,15,30 9-17/2 * JAN,MAR MON-FRI','2027-01-01T09:16Z','2027-01-01T09:30:00','linux']
 ];
 for(const [expr,after,want,mode] of cases)assert.deepEqual(next(expr,after,mode),[want],expr);
 for(const [expr,mode] of [['@reboot','linux'],['@daily','quartz'],['* * * ? * *','linux'],['0 0 0 * * *','quartz'],['0 0 0 ? * ?','quartz'],['0 0 0 ? * 0','quartz'],['0 0 0 ? * MON 2100','quartz'],['0 0 0 ? * MON 2099-2000','quartz'],['0 0 0 ? * 7#6','spring'],['*/0 * * * *','linux'],['0 0 * * *','auto']])assert.throws(()=>E.parse(expr,mode),expr);
});
test('bounded no match, year clipping and high timeline dates',()=>{
 assert.deepEqual(next('0 0 0 31 FEB *','2026-01-01','spring','Europe/Warsaw'),[]);
 assert.deepEqual(next('0 0 0 * * ?','2099-12-31','quartz'),[]);
 assert.deepEqual(next('0 0 0 * * ?','1969-12-26','quartz'),['1970-01-01T00:00:00']);
 assert.deepEqual(next('@daily','2399-12-30'),['2399-12-31T00:00:00']);
 const now=Date.UTC(2026,0,1);
 const r=worker({type:'fit',jobs:[job('a','0 0 0 30 FEB *')],zone:'America/New_York',now});
 assert.equal(r.start,now);assert.equal(r.span,E.DAY);
});
test('gap, fold, half-hour fold, skipped date and fixed quarter offset',()=>{
 const ny='America/New_York';
 assert.deepEqual(next('0 30 2 * * *','2026-03-08','spring',ny),['2026-03-09T06:30:00']);
 assert.deepEqual(next('0 30 1 * * *','2026-11-01','spring',ny,2),['2026-11-01T05:30:00','2026-11-01T06:30:00']);
 assert.deepEqual(E.wallInstants(ms('2026-11-01T01:30Z'),ny),[ms('2026-11-01T05:30Z'),ms('2026-11-01T06:30Z')]);
 assert.deepEqual(E.wallInstants(ms('2026-03-08T02:30Z'),ny),[]);
 assert.deepEqual(next('0 45 1 * * *','2026-04-04','spring','Australia/Lord_Howe',2),['2026-04-04T14:45:00','2026-04-04T15:15:00']);
 assert.deepEqual(next('@daily','2011-12-29T09:59Z','spring','Pacific/Apia',2),['2011-12-29T10:00:00','2011-12-30T10:00:00']);
 assert.deepEqual(E.wallInstants(ms('2011-12-30'), 'Pacific/Apia'),[]);
 assert.deepEqual(next('@daily','2026-06-01','spring','UTC+05:45'),['2026-06-01T18:15:00']);
 const r=worker({...request([job('a','0 30 1 * * *',7200000)]),zone:ny,from:ms('2026-11-01T06:00Z'),to:ms('2026-11-01T07:00Z')});
 assert.deepEqual([r.triggerCount,r.carryInCount,r.peakConcurrency],[1,1,2]);
});
test('bulk exchange and builder preserve explicit dialect, groups and year',()=>{
 const input='"A | B" | 0 0 0 ? * MON#2 2099 | quartz | 1h30m | false | [East] [West]';
 const a=CronLensBulk.parse(input);assert.ok(a.valid);
 assert.deepEqual(CronLensBulk.parse(CronLensBulk.serialize(a.jobs)).jobs,a.jobs);
 assert.equal(CronLensBulk.parse('missing | * * * * *').valid,false);
 assert.equal(CronLensBulk.parse(input,0).valid,false);
 const b=CronLensBuilderModel;
 for(const [mode,expr] of [['spring','@daily'],['quartz',a.jobs[0].expr],['linux','0 0 * * MON']]){
  const draft=b.fromExpression(expr,mode);assert.equal(b.generate(draft),expr);assert.equal(b.validate(draft).parsed.mode,mode);
 }
});
