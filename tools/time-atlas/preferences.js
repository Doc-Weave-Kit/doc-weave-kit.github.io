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
function compactDateText(p,currentYear,zh=false){
 const d=new Date(0);d.setUTCFullYear(p.year,p.month-1,p.day);d.setUTCHours(0,0,0);
 const weekday=d.getUTCDay(),sameYear=p.year===currentYear;
 return zh?(sameYear?"":String(p.year).slice(-2)+"年")+p.month+"月"+p.day+"日"+" 周"+zhDays[weekday]:days[weekday]+", "+p.day+" "+monthName(p.month)+(sameYear?"":" '"+String(p.year).slice(-2));
}
function clockLabel(time,period,zh=false){
 return !period?time:zh?period+" "+time:time+" "+period;
}
const typographyModes=Object.freeze(["system","classic","modern","minimal"]);
const typography=value=>typographyModes.includes(value)?value:"modern";
root.TimeAtlasPreferences={dateText,compactDateText,monthName,clockLabel,typographyModes,typography};
})(globalThis);
