const path=require('node:path');
const root=path.resolve(process.env.CRON_ROOT||__dirname+'/..');
global.self=global;
global.importScripts=(...urls)=>urls.forEach(url=>require(path.resolve(root,url.split('?')[0])));
require(root+'/worker.js');
function worker(data){
 let result;
 self.postMessage=r=>result=r;
 self.onmessage({data:{type:'range',...data}});
 if(result.error)throw Error(result.error);
 return result;
}
const from=Date.UTC(2026,11,29);
const job=(id,expr='* * * * * *',duration=3600000)=>({id,mode:'spring',expr,duration,reentrant:false});
const request=(jobs,span=1000)=>({jobs,from,to:from+span,zone:'UTC',mutexGroups:[]});
module.exports={worker,from,job,request};
