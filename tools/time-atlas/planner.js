/* Independent group configuration, validated local backups, and work status. */
(function(root){
"use strict";
const E=root.TimeAtlasEngine, typography=value=>root.TimeAtlasPreferences.typography(value), groupKeys=["home","homeMode","others","step","format","dst","offsetMode","compact","dockCollapsed","showWork","showDst","showSolar","showPhase","animateSky","profiles","typography"];
const defaultProfile=()=>({note:"",contacts:[],start:540,end:1020,contactStart:420,contactEnd:1320,days:[1,2,3,4,5],restDates:[]});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=o=>o&&typeof o==="object"&&!Array.isArray(o);
const clone=o=>JSON.parse(JSON.stringify(o));
const textOk=(s,n)=>typeof s==="string"&&s.length<=n;
const minute=n=>Number.isInteger(n)&&n>=0&&n<1440;
function validateProfile(p){
 if(!plain(p)||!textOk(p.note,120)||!Array.isArray(p.contacts)||p.contacts.length>20||p.contacts.some(s=>!textOk(s,120))||![p.start,p.end,p.contactStart,p.contactEnd].every(minute)||p.start===p.end||p.contactStart===p.contactEnd||!Array.isArray(p.days)||p.days.length>7||p.days.some(d=>!Number.isInteger(d)||d<0||d>6)||new Set(p.days).size!==p.days.length||!Array.isArray(p.restDates)||p.restDates.length>366||p.restDates.some(s=>typeof s!=="string"||!E.parseInput(s+"T00:00"))||new Set(p.restDates).size!==p.restDates.length)throw Error("profile");
 return {note:p.note,contacts:[...p.contacts],start:p.start,end:p.end,contactStart:p.contactStart,contactEnd:p.contactEnd,days:[...p.days],restDates:[...p.restDates]};
}
function snapshot(s){
 const result={};for(const k of groupKeys)result[k]=k==="typography"?typography(s[k]):s[k]===undefined?(k==="profiles"?{}:k==="homeMode"?"manual":k==="showSolar"):clone(s[k]);
 return result;
}
function validateConfig(s,hasCity){
 if(!plain(s)||typeof s.home!=="string"||!hasCity(s.home)||!Array.isArray(s.others)||s.others.length>500||s.others.some(id=>typeof id!=="string"||!hasCity(id)||id===s.home)||new Set(s.others).size!==s.others.length||![1,5,10,15,30,60,120,240,360,720,1440].includes(s.step)||![12,24].includes(s.format)||!["home","utc"].includes(s.offsetMode)||["dst","compact","dockCollapsed","showWork","showDst","animateSky"].some(k=>typeof s[k]!=="boolean")||!plain(s.profiles)||Object.keys(s.profiles).length>500)throw Error("group config");
 if(own(s,"homeMode")&&!["browser","location","manual"].includes(s.homeMode))throw Error("homeMode");
 for(const k of ["showSolar","showPhase"])if(own(s,k)&&typeof s[k]!=="boolean")throw Error(k);
 if(s.typography!==undefined&&typography(s.typography)!==s.typography)throw Error("typography");
 const out=snapshot(s);out.profiles=Object.create(null);
 for(const [id,p] of Object.entries(s.profiles)){if(!hasCity(id))throw Error("city profile");out.profiles[id]=validateProfile(p);}
 return out;
}
function validateGroups(data,hasCity){
 if(!plain(data)||!Array.isArray(data.groups)||data.groups.length<1||data.groups.length>30||typeof data.activeGroup!=="string")throw Error("groups");
 const ids=new Set(),groups=data.groups.map(g=>{
  if(!plain(g)||typeof g.id!=="string"||!/^[a-zA-Z0-9_-]{1,60}$/.test(g.id)||ids.has(g.id)||!textOk(g.name,60)||!g.name.trim())throw Error("group");
  ids.add(g.id);return {id:g.id,name:g.name.trim(),config:validateConfig(g.config,hasCity)};
 });
 if(!ids.has(data.activeGroup))throw Error("active group");
 return {groups,activeGroup:data.activeGroup};
}
function migrate(s){return {groups:[{id:"default",name:"Default",config:snapshot(s)}],activeGroup:"default"};}
function syncGroup(s){const g=s.groups.find(g=>g.id===s.activeGroup);if(g)g.config=snapshot(s);}
function applyGroup(s,id){const g=s.groups.find(g=>g.id===id);if(!g)throw Error("unknown group");Object.assign(s,clone(g.config));s.activeGroup=id;}
function applyVisualDefaults(s,version){
 if(version!==1){
  for(const g of s.groups){g.config.showDst=true;g.config.animateSky=true;}
  s.showDst=true;s.animateSky=true;
 }
 s.visualDefaultsVersion=1;
}
function applyCompactDefault(s,version){
 if(version!==1){for(const g of s.groups)g.config.compact=true;s.compact=true;}
 s.compactDefaultVersion=1;
}
function resetItems(s,d,selected,now=Date.now()){
 const copy=keys=>{for(const k of keys)s[k]=clone(d[k]);};
 if(selected.has("clock"))copy(["format","dst","offsetMode"]);
 if(selected.has("ruler"))copy(["step","dockCollapsed"]);
 if(selected.has("appearance"))copy(["compact","showWork","showDst","showSolar","showPhase","animateSky","typography"]);
 if(selected.has("home"))copy(["home","homeMode"]);
 if(selected.has("cities"))copy(["others"]);
 if(selected.has("home")||selected.has("cities"))s.others=[...new Set(s.others)].filter(id=>id!==s.home);
 if(selected.has("notes")||selected.has("schedule")){
  const profiles=Object.create(null);
  for(const [id,old] of Object.entries(s.profiles)){
   const p=selected.has("schedule")?defaultProfile():clone(old);
   if(!selected.has("notes")){p.note=old.note;p.contacts=[...old.contacts];}
   else{p.note="";p.contacts=[];}
   profiles[id]=p;
  }
  s.profiles=profiles;
 }
 if(selected.has("time")){s.live=true;s.instant=now;}
 if(selected.has("groups"))s.groups=s.groups.filter(g=>g.id===s.activeGroup);
}
function profile(s,id){return own(s.profiles,id)?s.profiles[id]:defaultProfile();}
const dateKey=p=>String(p.year).padStart(4,"0")+"-"+String(p.month).padStart(2,"0")+"-"+String(p.day).padStart(2,"0");
function dayAllowed(p,profile){
 const day=new Date(E.utc(p)).getUTCDay();return profile.days.includes(day)&&!profile.restDates.includes(dateKey(p));
}
function inside(m,start,end){return start<end?m>=start&&m<end:m>=start||m<end;}
function status(p,pr){
 const m=p.hour*60+p.minute,workingDay=dayAllowed(p,pr), overnight=pr.start>pr.end&&m<pr.end;
 const owner=overnight?E.parts(E.utc(p)-E.DAY,"UTC"):p;
 if(inside(m,pr.start,pr.end)&&dayAllowed(owner,pr))return "work";
 if(!workingDay)return "off";
 return inside(m,pr.contactStart,pr.contactEnd)?"contact":"rest";
}
root.TimeAtlasPlanner={groupKeys,defaultProfile,validateProfile,snapshot,validateConfig,validateGroups,migrate,syncGroup,applyGroup,applyVisualDefaults,applyCompactDefault,resetItems,profile,dateKey,status,inside};
})(globalThis);
