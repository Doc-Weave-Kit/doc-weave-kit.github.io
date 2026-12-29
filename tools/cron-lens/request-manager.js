(function(root){
"use strict";
// One in-flight request per lane. Termination interrupts synchronous work.
// Settling before replacing also handles runtimes that queue a late message.
root.CronLensRequests=function(create){
 const lanes=new Map();
 let seq=0;
 function cancel(name){
  const lane=lanes.get(name);
  if(!lane?.pending)return;
  lanes.delete(name);
  lane.worker.terminate();
  lane.pending.reject(Object.assign(Error('Superseded'),{name:'AbortError'}));
  lane.pending=null;
 }
 function send(name,type,payload){
  cancel(name);
  return new Promise((resolve,reject)=>{
   let lane=lanes.get(name);
   if(!lane){
    const worker=create();
    lane={worker};
    lanes.set(name,lane);
    worker.onmessage=({data:m})=>{
     const p=lane.pending;
     if(p?.id!==m.id)return;
     lane.pending=null;
     if(m.error)p.reject(Object.assign(Error(m.error),{zh:m.zh}));
     else p.resolve(m);
    };
    worker.onerror=worker.onmessageerror=e=>{
     if(lanes.get(name)!==lane)return;
     lanes.delete(name);
     worker.terminate();
     lane.pending?.reject(Error(e.message||'Worker failed'));
     lane.pending=null;
    };
   }
   const id=++seq;
   lane.pending={id,resolve,reject};
   try{lane.worker.postMessage({...payload,id,type,revision:id})}
   catch(e){lane.pending=null;reject(e)}
  });
 }
 return {cancel,send};
};
})(globalThis);
