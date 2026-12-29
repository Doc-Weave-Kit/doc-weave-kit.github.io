(function(root){
"use strict";
// Display projection only. Keep bucket boundaries fixed to the analyzed
// window even when a resize changes the number of physical pixels.
function bins(result){
 const b=result?.render.bins;
 if(!b)return {active:[0],points:[0],max:0};
 return {...b,max:result.peakConcurrency};
}
root.CronLensTimeline={bins};
})(globalThis);
