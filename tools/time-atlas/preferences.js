/* TimeAtlas portable preferences and locale-independent calendar labels. */
(function(root){
"use strict";
const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],zhDays=["日","一","二","三","四","五","六"];
const monthName=m=>months[m-1];
function dateText(p,zh=false,short=false){
 const d=new Date(0);d.setUTCFullYear(p.year,p.month-1,p.day);d.setUTCHours(0,0,0,0);
 const weekday=d.getUTCDay(),year=short?String(p.year).slice(-2):String(p.year);
 return zh?year+"年"+p.month+"月"+p.day+"日 周"+zhDays[weekday]:days[weekday]+", "+p.day+" "+monthName(p.month)+" "+(short?"'":"")+year;
}
function exportSettings(s){
 const {home,others,step,format,dst,offsetMode,compact,dockCollapsed}=s;
 return {app:"TimeAtlas",schemaVersion:1,settings:{home,others:[...others],step,format,dst,offsetMode,compact,dockCollapsed}};
}
function validateBackup(data,hasCity){
 if(!data||data.app!=="TimeAtlas"||data.schemaVersion!==1)throw Error("schema");
 const s=data.settings;
 if(!s||typeof s!=="object"||Array.isArray(s)||typeof s.home!=="string"||!hasCity(s.home)||!Array.isArray(s.others)||s.others.length>500||s.others.some(id=>typeof id!=="string"||!hasCity(id)||id===s.home)||new Set(s.others).size!==s.others.length)throw Error("cities");
 if(![1,5,10,15,30,60].includes(s.step)||![12,24].includes(s.format)||!["home","utc"].includes(s.offsetMode)||["dst","compact","dockCollapsed"].some(k=>typeof s[k]!=="boolean"))throw Error("settings");
 return {home:s.home,others:[...s.others],step:s.step,format:s.format,dst:s.dst,offsetMode:s.offsetMode,compact:s.compact,dockCollapsed:s.dockCollapsed};
}
root.TimeAtlasPreferences={dateText,monthName,exportSettings,validateBackup};
})(globalThis);
