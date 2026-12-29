/* Geographic inputs are WGS84 degrees, times are UTC milliseconds. No device zone or DOM. */
(function(root,A){
"use strict";
const model="AE-2.1.19",day=86400000,rad=Math.PI/180;
const utcDate=ms=>new Date(ms);
function valid(ms){return Number.isFinite(ms)&&ms>=Date.UTC(1899,11,30)&&ms<Date.UTC(2101,0,3);}
function check(ms){if(!valid(ms))throw RangeError("Outside 1900–2100");}
function hasPoint(c){return Number.isFinite(c?.lat)&&Math.abs(c.lat)<=90&&Number.isFinite(c?.lon)&&Math.abs(c.lon)<=180;}
function observer(c){
 if(!hasPoint(c))throw RangeError("Invalid observer");
 return new A.Observer(c.lat,c.lon,0);
}
const caches=[];
function cache(limit){
 const m=new Map();caches.push(m);
 return (key,compute)=>{
  const value=m.has(key)?m.get(key):compute();
  m.delete(key);m.set(key,value);
  if(m.size>limit)m.delete(m.keys().next().value);
  return value;
 };
}
const dates=cache(128),events=cache(256),lunarEvents=cache(256),phases=cache(180),positions=cache(512),altitudeDays=cache(16);
function dateKey(ms,zone){
 const fmt=dates(zone,()=>new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}));
 const parts={};
 for(const {type,value} of fmt.formatToParts(ms))parts[type]=value;
 return [parts.year,parts.month,parts.day].join("-");
}
function bounds(date,zone){
 const t=Date.parse(date+"T00:00:00Z");
 if(!Number.isFinite(t)||utcDate(t).toISOString().slice(0,10)!==date||date<"1900-01-01"||date>"2100-12-31")throw RangeError("Invalid date");
 // Locate local date boundaries even when midnight itself is skipped.
 function first(target){
  let lo=t-2*day,hi=t+3*day;
  while(hi-lo>1){
   const mid=Math.floor((hi+lo)/2);
   if(dateKey(mid,zone)<target)lo=mid;else hi=mid;
  }
  return hi;
 }
 const start=first(date),end=first(utcDate(t+day).toISOString().slice(0,10));
 if(start>=end)throw RangeError("Skipped local date");
 return {start,end};
}
function horizontal(body,time,o){
 const eq=A.Equator(body,time,o,true,true);
 const h=A.Horizon(time,o,eq.ra,eq.dec);
 return {alt:h.altitude,az:h.azimuth,apparent:h.altitude+A.Refraction("normal",h.altitude)};
}
function phase(ms){
 check(ms);
 return phases(ms,()=>{
  const time=A.MakeTime(utcDate(ms)),angle=A.MoonPhase(time),light=A.Illumination("Moon",time).phase_fraction;
  return {angle,light,index:Math.floor((angle+22.5)/45)%8};
 });
}
function position(ms,c){
 check(ms);
 return positions([model,ms,c.lat,c.lon].join("/"),()=>{
  const o=observer(c),time=A.MakeTime(utcDate(ms));
  const sun=horizontal("Sun",time,o),moon=horizontal("Moon",time,o);
  const d=(sun.az-moon.az)*rad,s=sun.alt*rad,m=moon.alt*rad;
  // Project the solar direction on the Moon's local tangent plane, SVG y points down.
  const right=Math.cos(s)*Math.sin(d),up=Math.sin(s)*Math.cos(m)-Math.cos(s)*Math.sin(m)*Math.cos(d);
  const limb=Math.atan2(-up,right)/rad;
  // Positive before upper transit. Vanishes continuously at both transits.
  const motion=Math.sin(sun.az*rad)*Math.cos(c.lat*rad);
  return {sun,moon,limb,motion};
 });
}
function solar(date,c){
 const key=[model,c.zone,c.lat,c.lon,date].join("/");
 return events(key,()=>{
  const {start,end}=bounds(date,c.zone),o=observer(c);
  function crossings(alt){
   const list=[];
   for(const dir of [1,-1]){
    let from=start-1000;
    while(from<end){
     const hit=A.SearchAltitude("Sun",o,dir,utcDate(from),(end-from)/day,alt);
     if(!hit||+hit.date>=end)break;
     if(+hit.date>=start)list.push({at:+hit.date,dir});
     from=+hit.date+1000;
    }
   }
   list.sort((a,b)=>a.at-b.at);
   const above=horizontal("Sun",utcDate(start),o).alt>=alt;
   const state=list.length?"crossing":above?"always-above":"always-below";
   let lit=above,last=start,duration=0;
   for(const {at,dir} of list){if(lit)duration+=at-last;last=at;lit=dir>0;}
   if(lit)duration+=end-last;
   return {state,duration,rise:list.find(e=>e.dir>0)?.at??null,set:list.find(e=>e.dir<0)?.at??null};
  }
  const horizon=crossings(-.833),civil=crossings(-6);
  const transit=+A.SearchHourAngle("Sun",o,0,utcDate(start)).time.date;
  return {start,end,...horizon,dawn:civil.rise,dusk:civil.set,civil:civil.state,noon:transit<end?transit:null};
 });
}
function lunar(date,c){
 const key=[model,c.zone,c.lat,c.lon,date].join("/");
 return lunarEvents(key,()=>{
  const {start,end}=bounds(date,c.zone),o=observer(c);
  const result={rise:null,set:null};
  // SearchRiseSet accounts for refraction, the apparent lunar radius
  // and topocentric position. Restrict results to this local civil day.
  for(const [dir,name] of [[1,"rise"],[-1,"set"]]){
   const hit=A.SearchRiseSet("Moon",o,dir,utcDate(start),(end-start)/day);
   if(hit&&+hit.date>=start&&+hit.date<end)result[name]=+hit.date;
  }
  return result;
 });
}
// Sample the real civil day independently of the live-position cache.
// UTC spacing is uniform, including skipped/repeated local hours.
function altitudeSeries(date,c){
 const key=[model,c.zone,c.lat,c.lon,date].join("/");
 return altitudeDays(key,()=>{
  const {start,end}=bounds(date,c.zone),o=observer(c),samples=[];
  function sample(at){
   const time=A.MakeTime(utcDate(at));
   return {at,sun:horizontal("Sun",time,o).alt,moon:horizontal("Moon",time,o).alt};
  }
  for(let at=start;at<end;at+=300000)samples.push(sample(at));
  samples.push(sample(end));
  return {start,end,samples};
 });
}
root.AtlasAstro={model,hasPoint,dateKey,bounds,position,phase,solar,lunar,altitudeSeries,valid,clear:()=>caches.forEach(c=>c.clear())};
})(globalThis,globalThis.Astronomy);
