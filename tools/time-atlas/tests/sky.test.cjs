const test=require("node:test"),assert=require("node:assert/strict");
require("../sky.js");
test("contrast and continuity around solar anchors and transit",()=>{
 for(const dark of [false,true])for(const motion of [-1,-.05,0,.05,1]){
  for(let i=-130;i<=70;i++){
   const {bg,ink}=AtlasSky.palette(i/10,motion,dark);
   assert.ok(AtlasSky.contrast(bg,ink)>=4.5);
  }
  for(const h of [-12,-6,0,6]){
   const tone=x=>AtlasSky.palette(x,motion,dark).bg;
   assert.deepEqual(tone(h-.00001),tone(h+.00001));
  }
 }
});
test("moon disk has stable extrema and eight bilingual sectors",()=>{
 const {disk,phaseLabel}=AtlasSky;
 assert.equal(disk(0),"");
 assert.equal(disk(.5),"M0 -10A10 10 0 0 1 0 10L0 -10Z");
 assert.equal(disk(1),"M0 -10A10 10 0 0 1 0 10A10 10 0 0 1 0 -10Z");
 for(let i=0;i<=1000;i++)assert.doesNotMatch(disk(i/1000),/NaN|Infinity|A0 /);
 for(const zh of [true,false]){
  const labels=Array.from({length:8},(_,i)=>phaseLabel(i*45,zh));
  assert.equal(new Set(labels).size,8);
  for(let i=0;i<8;i++){
   assert.equal(phaseLabel(45*i+22.499,zh),labels[i]);
   assert.equal(phaseLabel(45*i+22.5,zh),labels[(i+1)%8]);
  }
 }
});
