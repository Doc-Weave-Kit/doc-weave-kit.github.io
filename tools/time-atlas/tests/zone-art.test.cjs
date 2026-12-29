/* Run with Node 18+ and full ICU. No packages or browser globals required. */
"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs");
const path=require("node:path");
for(const name of ["engine","zones","zone-art","cities","preferences","planner","meeting","clock-change"])require("../"+name+".js");
const E=TimeAtlasEngine,G=TimeAtlasPlanner,Q=TimeAtlasMeeting;
const {regional,fixed}=TimeAtlasZones;
const clocks=new Map([...TimeAtlasCities,...regional,...fixed].map(c=>[c.id,c]));
function append(node){this.children.push(node);}
const svg=(tag,attrs={})=>({tag,attrs,children:[],append});
const render=c=>TimeAtlasZoneArt.render(c,svg);
const walk=node=>[node,...node.children.flatMap(walk)];

test("every catalog entry produces distinct, deterministic, local geometry",()=>{
 assert.equal(regional.length,25);
 assert.equal(new Set(regional.map(c=>c.artFamily)).size,7);
 assert.equal(fixed.length,105);
 const fallback=render({type:"zone",artFamily:"unknown"});
 assert.deepEqual(render({...regional[0],artVariant:"unknown"}),fallback);
 const seen=new Set();
 for(const clock of [...regional,...fixed]){
  const a=render(clock);
  assert.deepEqual(a,render(clock),clock.id);
  assert.notDeepEqual(a,fallback,clock.id);
  assert.equal(a.attrs["aria-hidden"],"true");
  const nodes=walk(a);
  for(const {tag,attrs} of nodes){
   assert.ok(["svg","g","path","circle","ellipse"].includes(tag));
   assert.ok(!("id" in attrs||"href" in attrs));
   for(const v of Object.values(attrs))assert.doesNotMatch(String(v),/NaN|Infinity|undefined|url\(|https?:/);
   if(tag==="path")assert.match(attrs.d,/^M[\d-]/);
  }
  const geometry=JSON.stringify(nodes.map(({attrs:a})=>[a.d,a.transform,a.cx,a.cy,a.r]));
  assert.ok(!seen.has(geometry),clock.id);
  seen.add(geometry);
 }
});

test("quarter-hour steps keep their sign and magnitude across both endpoints",()=>{
 fixed.forEach((c,i)=>{
  const minutes=-720+i*15;
  assert.equal(c.fixedOffset,minutes);
  const hand=walk(render(c)).find(n=>n.attrs.transform?.startsWith("rotate("));
  assert.equal(hand.attrs.transform,"rotate("+minutes/6+")");
  for(const dst of [false,true]){
   const ms=Date.UTC(2026,2,8,9,45);
   assert.equal(E.effective(ms,c,dst),minutes);
   assert.deepEqual(E.fromWall(E.local(ms,c,dst),c,dst),[ms]);
   assert.equal(TimeAtlasClockChange.nextChange(ms,c),null);
  }
 });
});

test("DST gaps, folds, meetings, group preferences and shares keep clock IDs",()=>{
 const pt=clocks.get("zone-pt"),fixedClock=clocks.get("fixed-utc-p345");
 assert.equal(E.fromWall(E.parseInput("2026-03-08T02:30"),pt,true).length,0);
 assert.equal(E.fromWall(E.parseInput("2026-11-01T01:30"),pt,true).length,2);
 assert.equal(E.fromWall(E.parseInput("2026-11-01T01:30"),pt,false).length,1);
 const start=Date.UTC(2026,6,1,16),bounds={start,end:start+60*E.MIN};
 const tracks=[pt,fixedClock].map(c=>Q.timeline(bounds,c,G.defaultProfile(),true));
 assert.equal(Q.scoreSlot(bounds,tracks,start,15).total,15);
 const cfg={home:pt.id,others:[fixedClock.id,"london"],dst:true,format:24,step:30,offsetMode:"home",compact:true};
 const state=G.migrate(cfg),has=id=>clocks.has(id);
 state.groups.push({id:"other",name:"Other",config:G.snapshot({...cfg,home:"zone-et"})});
 const restored=G.validateGroups(JSON.parse(JSON.stringify(state)),has);
 G.applyGroup(restored,"other");
 assert.equal(restored.home,"zone-et");
 G.applyGroup(restored,"default");
 assert.deepEqual(G.snapshot(restored),G.snapshot(cfg));
 const payload=Q.sharePayload(restored,start,null,"time",undefined,15);
 assert.deepEqual(payload,{home:cfg.home,others:cfg.others,dst:true,format:24,instant:start,duration:15});
 assert.deepEqual(Q.validateShare(payload,has).others,cfg.others);
});

test("the release shell loads and precaches the renderer before the app",()=>{
 const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
 const html=read("index.html"),sw=read("sw.js");
 const version=html.match(/name="time-atlas-version" content="([^"]+)"/)[1];
 assert.ok(sw.includes('VERSION="'+version+'"'));
 const sources=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
 const index=name=>sources.indexOf("./"+name+".js?v="+version);
 assert.ok(index("zones")>=0&&index("zones")<index("zone-art")&&index("zone-art")<index("app"));
 for(const src of sources)assert.ok(sw.includes('"'+src+'"'),src);
});

test("all catalog entries have locally decodable artwork and synchronized assets",()=>{
 const all=new Set();
 for(const city of TimeAtlasCities){
  assert.ok(!all.has(city.id));all.add(city.id);
  const item=require("../art/"+city.bundle+".json")[city.id];
  assert.ok(item.outline&&item.path&&item.detailPath&&item.sky.stars.length);
 }
 require("node:child_process").execFileSync(process.execPath,[path.join(__dirname,"../../../scripts/timeatlas-release.cjs")]);
});
