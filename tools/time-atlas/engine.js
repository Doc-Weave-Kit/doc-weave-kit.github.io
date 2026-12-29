/* TimeAtlas: all selected times are UTC instants; city-local times are projections. */
(function(root){
"use strict";
const MIN=60000, DAY=86400000, formatters=new Map();
function parts(ms,zone){
 if(zone==="UTC"){
  const d=new Date(ms);
  return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:d.getUTCHours(),minute:d.getUTCMinutes(),second:d.getUTCSeconds()};
 }
 let f=formatters.get(zone);
 if(!f){f=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});formatters.set(zone,f);}
 const p={};for(const x of f.formatToParts(ms))if(x.type!=="literal")p[x.type]=+x.value;
 return {year:p.year,month:p.month,day:p.day,hour:p.hour,minute:p.minute,second:p.second};
}
function utc(p){const d=new Date(0);d.setUTCFullYear(p.year,p.month-1,p.day);d.setUTCHours(p.hour||0,p.minute||0,p.second||0,0);return d.getTime();}
function offset(ms,zone){return Math.round((utc(parts(ms,zone))-Math.floor(ms/1000)*1000)/MIN);}
function standard(ms,city){
 if(Number.isFinite(city.standard))return city.standard;
 // Unknown browser zone: infer the conventional lower annual offset.
 const y=parts(ms,city.zone).year;
 return Math.min(...Array.from({length:12},(_,i)=>offset(utc({year:y,month:i+1,day:15,hour:12}),city.zone)));
}
function effective(ms,city,dst){return Number.isInteger(city.fixedOffset)?city.fixedOffset:dst?offset(ms,city.zone):standard(ms,city);}
function local(ms,city,dst){return parts(ms+effective(ms,city,dst)*MIN,"UTC");}
function same(a,b){return ["year","month","day","hour","minute"].every(k=>a[k]===b[k]);}
function fromWall(p,city,dst){
 const t=utc(p);if(!same(parts(t,"UTC"),p))return [];
 if(Number.isInteger(city.fixedOffset))return [t-city.fixedOffset*MIN];
 if(!dst)return [t-standard(t,city)*MIN];
 const offsets=new Set();
 for(let d=-2;d<=2;d++)offsets.add(offset(t+d*DAY,city.zone));
 const choices=[...offsets].map(o=>t-o*MIN).filter(ms=>same(local(ms,city,true),p));
 return [...new Set(choices)].sort((a,b)=>a-b);
}
function parseInput(s){const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s);if(!m)return null;const [year,month,day,hour,minute]=m.slice(1).map(Number);if(year<1900||year>2100)return null;const p={year,month,day,hour,minute};return same(parts(utc(p),"UTC"),p)?p:null;}
const pad=n=>String(n).padStart(2,"0");
function inputValue(p){return p.year+"-"+pad(p.month)+"-"+pad(p.day)+"T"+pad(p.hour)+":"+pad(p.minute);}
function offsetLabel(minutes){return (minutes<0?"−":"+")+pad(Math.floor(Math.abs(minutes)/60))+":"+pad(Math.abs(minutes)%60);}
function snap(ms,city,dst,step){const off=effective(ms,city,dst)*MIN;return Math.round((ms+off)/(step*MIN))*step*MIN-off;}
function shiftDay(ms,city,dst,delta){const p=local(ms,city,dst);const d=parts(utc(p)+delta*DAY,"UTC");const choices=fromWall(d,city,dst);if(choices.length)return choices[0]; // A skipped local time: advance to the first valid minute.
 for(let i=1;i<=180;i++){const c=fromWall(parts(utc(d)+i*MIN,"UTC"),city,dst);if(c.length)return c[0];}return ms+delta*DAY;}
function canonical(zone){try{return new Intl.DateTimeFormat("en",{timeZone:zone}).resolvedOptions().timeZone}catch{return null}}
root.TimeAtlasEngine={MIN,DAY,parts,utc,offset,standard,effective,local,fromWall,parseInput,inputValue,offsetLabel,snap,shiftDay,canonical};
})(globalThis);
