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
