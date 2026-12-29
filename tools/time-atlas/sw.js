"use strict";
const VERSION="20261230-89", PREFIX="dwk-time-atlas-", CACHE=PREFIX+VERSION;
const ROOT=new URL("./",self.location.href), INDEX=new URL("index.html",ROOT).href;
const MARKER='<meta name="time-atlas-version" content="'+VERSION+'">';
async function loadNotice(){
 const response=await fetch(INDEX,{cache:"reload"});
 if(!response.ok||response.redirected||!(await response.clone().text()).includes(MARKER))throw Error("Migration notice not deployed yet");
 return response;
}
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  try{
   const response=await loadNotice();
   await (await caches.open(CACHE)).put(INDEX,response);
   await self.skipWaiting();
  }catch(error){
   await caches.delete(CACHE);
   throw error;
  }
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  await self.clients.claim();
  for(const name of await caches.keys())
   if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
 })());
});
// Compatibility with the previous application's explicit update button.
self.addEventListener("message",event=>{
 if(event.data?.type==="TIME_ATLAS_APPLY_UPDATE")event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||event.request.mode!=="navigate"||url.origin!==ROOT.origin)return;
 if(url.pathname!==ROOT.pathname&&url.pathname!==new URL(INDEX).pathname)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const saved=await cache.match(INDEX);
  if(saved)return saved;
  const response=await loadNotice();
  await cache.put(INDEX,response.clone());
  return response;
 })());
});
