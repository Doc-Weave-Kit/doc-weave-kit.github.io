/* Stable clock IDs. Regional names use representative IANA rules, not geographic boundaries. */
(function(root){
"use strict";
const E=root.TimeAtlasEngine;
const rows=[
 ["pt","Pacific Time","太平洋时间","America/Los_Angeles",-480,"PT","PST","PDT","North America","北美"],
 ["mt","Mountain Time","山地时间","America/Denver",-420,"MT","MST","MDT","North America","北美"],
 ["ct","Central Time","中部时间","America/Chicago",-360,"CT","CST","CDT","North America","北美"],
 ["et","Eastern Time","东部时间","America/New_York",-300,"ET","EST","EDT","North America","北美"],
 ["at","Atlantic Time","大西洋时间","America/Halifax",-240,"AT","AST","ADT","North America","北美"],
 ["akt","Alaska Time","阿拉斯加时间","America/Anchorage",-540,"AKT","AKST","AKDT","North America","北美"],
 ["hst","Hawaii Standard Time","夏威夷标准时间","Pacific/Honolulu",-600,"HST","HST","","North America","北美"],
 ["az","Arizona Time","亚利桑那时间","America/Phoenix",-420,"AZ","MST","","Phoenix","凤凰城"],
 ["nt","Newfoundland Time","纽芬兰时间","America/St_Johns",-210,"NT","NST","NDT","Canada","加拿大"],
 ["uk","United Kingdom Time","英国时间","Europe/London",0,"UK","GMT","BST","Europe","欧洲"],
 ["wet","Western European Time","欧洲西部时间","Europe/Lisbon",0,"WET","WET","WEST","Europe","欧洲"],
 ["cet","Central European Time","欧洲中部时间","Europe/Paris",60,"CET","CET","CEST","Europe","欧洲"],
 ["eet","Eastern European Time","欧洲东部时间","Europe/Helsinki",120,"EET","EET","EEST","Europe","欧洲"],
 ["cst-cn","China Standard Time","中国标准时间","Asia/Shanghai",480,"CST","CST","","East Asia","东亚"],
 ["hkt","Hong Kong Time","香港时间","Asia/Hong_Kong",480,"HKT","HKT","","East Asia","东亚"],
 ["jst","Japan Standard Time","日本标准时间","Asia/Tokyo",540,"JST","JST","","East Asia","东亚"],
 ["kst","Korea Standard Time","韩国标准时间","Asia/Seoul",540,"KST","KST","","East Asia","东亚"],
 ["sgt","Singapore Time","新加坡时间","Asia/Singapore",480,"SGT","SGT","","Southeast Asia","东南亚"],
 ["ist-in","India Standard Time","印度标准时间","Asia/Kolkata",330,"IST","IST","","South Asia","南亚"],
 ["awst","Australian Western Time","澳大利亚西部时间","Australia/Perth",480,"AWST","AWST","","Australia","澳大利亚"],
 ["acst","Australian Central Time","澳大利亚中部时间","Australia/Adelaide",570,"ACT","ACST","ACDT","Adelaide","阿德莱德"],
 ["aest","Australian Eastern Time","澳大利亚东部时间","Australia/Sydney",600,"AET","AEST","AEDT","Sydney","悉尼"],
 ["darwin","Darwin Time","达尔文时间","Australia/Darwin",570,"ACST","ACST","","Darwin","达尔文"],
 ["brisbane","Brisbane Time","布里斯班时间","Australia/Brisbane",600,"AEST","AEST","","Brisbane","布里斯班"],
 ["nzst","New Zealand Time","新西兰时间","Pacific/Auckland",720,"NZT","NZST","NZDT","Oceania","大洋洲"]
];
const regional=rows.filter(row=>E.canonical(row[3])).map(([id,en,zh,zone,standard,alias,normal,daylight,region,regionZh])=>({id:"zone-"+id,type:"zone",en,zh,zone,standard,alias,normal,daylight,landmark:alias+" · "+region,landmarkZh:alias+" · "+regionZh,region,regionZh}));
const fixed=[];
for(let minutes=-720;minutes<=840;minutes+=15){
 const label=minutes===0?"UTC":"UTC"+E.offsetLabel(minutes);
 fixed.push({id:"fixed-utc-"+(minutes<0?"m":"p")+Math.abs(minutes),type:"fixed",en:label,zh:label,zone:"UTC",standard:minutes,fixedOffset:minutes,landmark:"Fixed UTC Offset",landmarkZh:"固定 UTC 偏移",alias:label});
}
function abbreviation(clock,ms,dst){
 if(clock.type!=="zone")return "";
 const actual=E.effective(ms,clock,dst);
 if(actual===clock.standard)return clock.normal;
 if(clock.daylight&&actual===clock.standard+60)return clock.daylight;
 return "";
}
function matches(clock,query){
 const normalize=s=>String(s||"").toLowerCase().replace(/−/g,"-").replace(/\s+/g,"");
 const q=normalize(query);
 return [clock.en,clock.zh,clock.zone,clock.landmark,clock.landmarkZh,clock.alias,clock.normal,clock.daylight,clock.region,clock.regionZh,clock.type==="fixed"?"UTC"+E.offsetLabel(clock.fixedOffset):""].some(s=>normalize(s).includes(q));
}
root.TimeAtlasZones={regional,fixed,abbreviation,matches};
})(globalThis);
