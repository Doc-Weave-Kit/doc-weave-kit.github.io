/* TimeAtlas: atomic, versioned offline app shell. Bump VERSION and asset URLs with every release. */
"use strict";
const VERSION="20261229-57", PREFIX="dwk-time-atlas-", CACHE=PREFIX+VERSION;
const ROOT=new URL("./",self.location.href), INDEX=new URL("./index.html",ROOT).href;
const ASSETS=[
 "./fonts/inter.woff2",
 "./fonts/manrope.woff2",
 "./fonts/geist.woff2",
 "./manifest.webmanifest?v=2",
 "./icons/time-atlas-180.png?v=2",
 "./icons/doc-weave-kit.svg",
 "/assets/site.css?v=20261229-57",
 "./style.css?v=20261229-57",
 "/assets/site.js?v=20261229-57",
 "./engine.js?v=20261229-57",
 "./zones.js?v=20261229-57",
 "./zone-art.js?v=20261229-57",
 "./cities.js?v=20261228-art107b",
 "./preferences.js?v=20261229-57",
 "./planner.js?v=20261229-57",
 "./meeting.js?v=20261229-57",
 "./clock-change.js?v=20261229-57",
 "./app.js?v=20261229-57",
 "./pwa.js?v=20261229-57",
 "./icons/time-atlas-192.png?v=2",
 "./icons/time-atlas-512.png?v=2"
].map(path=>new URL(path,ROOT).href);
const allowed=new Set(ASSETS);
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  try{
   const cache=await caches.open(CACHE);
   // Fetch and validate the shell before accepting this release. No automatic skipWaiting.
   const response=await fetch(new Request(INDEX,{cache:"reload"}));
   if(!response.ok||!(await response.clone().text()).includes('name="time-atlas-version" content="'+VERSION+'"'))throw Error("Incomplete or mismatched release");
   await cache.addAll(ASSETS.map(url=>new Request(url,{cache:"reload"})));
   await cache.put(INDEX,response);
  }catch(error){await caches.delete(CACHE);throw error;}
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  // Installation succeeded before activation; do not evict any other tool's cache.
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
 })());
});
self.addEventListener("message",event=>{
 if(event.data?.type==="TIME_ATLAS_APPLY_UPDATE")event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==ROOT.origin)return;
 const navigation=event.request.mode==="navigate"&&(url.pathname===ROOT.pathname||url.pathname===new URL(INDEX).pathname);
 if(!navigation&&!allowed.has(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const cached=await cache.match(navigation?INDEX:url.href);
  return cached||fetch(event.request);
 })());
});
