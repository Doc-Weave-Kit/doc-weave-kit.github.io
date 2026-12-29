(()=>{"use strict";
const supportedZones=new Set(Intl.supportedValuesOf?.("timeZone")||[]);
const E=globalThis.TimeAtlasEngine, Z=globalThis.TimeAtlasZones, cities=globalThis.TimeAtlasCities.filter(c=>supportedZones.has(c.zone)||E.canonical(c.zone)), M=E.MIN, key="dwk-time-atlas-v1";
const $=id=>document.getElementById(id), zh=()=>document.documentElement.lang==="zh-CN", t=(a,b)=>zh()?b:a, byId=new Map([...cities,...Z.regional,...Z.fixed].map(c=>[c.id,c]));

/* Freeze the document even when a short modal has no scrollable content.
   Keep the lock across nested dialogs and restore the original viewport. */
let modalScroll=null;
function lockModalScroll(){
 if(modalScroll)return;
 const body=document.body;
 modalScroll={x:window.scrollX,y:window.scrollY,top:body.style.top,left:body.style.left};
 body.style.top=-modalScroll.y+"px";body.style.left=-modalScroll.x+"px";
 document.documentElement.classList.add("atlas-modal-open");
}
function unlockModalScroll(){
 if(!modalScroll||document.querySelector("dialog[open]"))return;
 const saved=modalScroll;modalScroll=null;
 const body=document.body;
 body.style.top=saved.top;body.style.left=saved.left;
 document.documentElement.classList.remove("atlas-modal-open");
 window.scrollTo({left:saved.x,top:saved.y,behavior:"instant"});
}
for(const dialog of document.querySelectorAll("dialog"))dialog.addEventListener("close",unlockModalScroll);

/* Focus the static heading before any native input can receive modal autofocus. */
function openDialog(id){
 const dialog=$(id);if(dialog.open)return;
 const heading=dialog.querySelector("h2");
 lockModalScroll();
 try{dialog.showModal();}catch(error){unlockModalScroll();throw error;}
 dialog.querySelector(".atlas-dialog-body").scrollTop=0;
 heading.focus({preventScroll:true});
}

for(const b of document.querySelectorAll("[data-dialog-close]")){
 b.addEventListener("click",()=>b.closest("dialog").close());
 const localize=()=>{b.setAttribute("aria-label",t("Close","关闭"));b.title=t("Close","关闭");};
 localize();window.addEventListener("dwk-language",localize);
}

// Preserve the site identity for tabs when returning from the standalone view.
const favicon=$("atlas-icon"),siteIcon=favicon.href;
const appIcon=document.querySelector('link[rel="apple-touch-icon"]').href;
const {titleEn,titleZh}=document.documentElement.dataset;
const standaloneMode=window.matchMedia("(display-mode: standalone)");
function syncWindowLayout(){
 const standalone=new URLSearchParams(location.search).get("view")==="standalone"||
  navigator.standalone===true||standaloneMode.matches;
 const title=standalone?"TimeAtlas":t(titleEn,titleZh);
 const icon=standalone?appIcon:siteIcon;
 if(document.title!==title)document.title=title;
 if(favicon.href!==icon)favicon.href=icon;
 document.body.classList.toggle("atlas-standalone",standalone);
 const target=standalone?$("atlas-preferences"):document.querySelector("header .navlinks");
 if($("lang").parentElement!==target)target.append($("lang"),$("theme"));
}
syncWindowLayout();
standaloneMode.addEventListener("change",syncWindowLayout);
window.addEventListener("popstate",syncWindowLayout);
window.addEventListener("dwk-language",syncWindowLayout);

const Q=globalThis.TimeAtlasMeeting,C=globalThis.TimeAtlasClockChange;
let shareInstant=0,shareIds=[],sharedDuration=null,sharedMetadata={},selectedMeeting=null,shareFixedDuration=false;
function publicURL(kind){
 const url=new URL("?view=standalone",location.href);url.hash="";
 if(lockedShare){url.searchParams.set("atlas",shareParam);return url.href;}
 if(kind!=="tool")url.searchParams.set("atlas",JSON.stringify(Q.sharePayload(state,shareInstant,byId.get("browser-local"),kind,shareIds,Q.shareOptions(kind,sharedDuration,shareFixedDuration).duration,sharedMetadata)));
 return url.href;
}
function syncShareOptions(){
 const config=Q.shareOptions($("share-kind").value,sharedDuration,shareFixedDuration);
 $("share-duration-field").hidden=!config.choose;
 $("share-duration-summary").hidden=!config.summary;
 $("share-duration-summary").textContent=config.summary?t("Meeting Duration: ","会议时长：")+config.duration+t(" Mins"," 分钟"):"";
 $("share-calendar").hidden=!config.calendar;
 return config;
}
function refreshShare(){
 syncShareOptions();const field=$("share-url"),status=$("share-dialog-status");
 try{field.value=publicURL($("share-kind").value);status.textContent="";}catch{field.value="";status.textContent=t("Unable to create link.","无法生成链接。");}
}
function localLabel(ms,id){
 const c=byId.get(id),p=E.local(ms,c,state.dst);
 return dateText(p)+" "+clockLabel(p)+" (UTC"+E.offsetLabel(E.effective(ms,c,state.dst))+")";
}
function selectedCityText(ms,ids,end=null){
 return ids.map(id=>name(byId.get(id))+": "+localLabel(ms,id)+(end===null?"":" – "+localLabel(end,id))).join("\n");
}
function downloadCalendar(start,end,ids,metadata={}){
 const meta=Q.meetingMetadata(metadata);
 const data=Q.calendar({start,end,title:meta.title||"TimeAtlas Meeting",description:[meta.description,selectedCityText(start,ids,end)].filter(Boolean).join("\n\n"),uid:(globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random())+"@timeatlas",now:Date.now()});
 const url=URL.createObjectURL(new Blob([data],{type:"text/calendar;charset=utf-8"})),a=document.createElement("a");
 a.href=url;a.download="TimeAtlas-meeting.ics";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function copyOrShow(value,status){
 try{await navigator.clipboard.writeText(value);status.textContent=t("Copied","已复制");}
 catch{const field=$("share-url");field.value=value;field.focus();field.select();status.textContent=t("Select and copy the text above.","请选择并复制上方文字。");}
}
function openShare(ms,ids,kind="tool",duration=null,metadata={}){
 finishMotion();if(lockedShare){ms=lockedShare.instant;ids=lockedShare.ids;kind="time";duration=lockedShare.duration;metadata=lockedShare;}
 shareInstant=lockedShare?ms:Math.floor(ms/M)*M;shareIds=[...ids];sharedDuration=duration;sharedMetadata=Q.meetingMetadata(metadata);
 shareFixedDuration=!!lockedShare||duration!==null;
 $("share-kind").disabled=!!lockedShare;
 $("share-duration").querySelector('input[value="none"]').checked=true;
 $("share-kind").value=kind;refreshShare();openDialog("share-dialog");
}
$("share").onclick=()=>{
 const current=instant(),selection=selectedMeeting;
 if(selection&&selection.start===current&&selection.home===state.home&&selection.ids.every(id=>id===state.home||state.others.includes(id)))openShare(current,selection.ids,"time",selection.duration,selection.meta);
 else openShare(current,[state.home,...state.others],"tool",null);
};
$("share-kind").onchange=refreshShare;
$("share-duration").onchange=()=>{if(shareFixedDuration)return;const value=$("share-duration").querySelector("input:checked")?.value,d=Number(value);sharedDuration=[15,30,60,120].includes(d)?d:null;refreshShare();};
$("share-send").onclick=async()=>{
 refreshShare();const url=$("share-url").value;if(!url)return;
 if(navigator.share){try{await navigator.share({title:$("share-kind").value==="time"?(sharedMetadata.title||"TimeAtlas"):"TimeAtlas",url});return;}catch(error){if(error.name==="AbortError")return;}}
 await copyOrShow(url,$("share-dialog-status"));
};
$("share-copy-times").onclick=()=>{const d=Q.shareOptions($("share-kind").value,sharedDuration,shareFixedDuration).duration;return copyOrShow(selectedCityText(shareInstant,shareIds,d===null?null:shareInstant+d*M),$("share-dialog-status"));};
$("share-calendar").onclick=()=>{
 const duration=Q.shareOptions($("share-kind").value,sharedDuration,shareFixedDuration).duration;
 if(duration===null)return;
 downloadCalendar(shareInstant,shareInstant+duration*M,shareIds,sharedMetadata);
};
$("share-close").onclick=()=>$("share-dialog").close();
$("shared-calendar").onclick=()=>{if(lockedShare?.duration)downloadCalendar(lockedShare.instant,lockedShare.instant+lockedShare.duration*M,lockedShare.ids,lockedShare);};
$("shared-reshare").onclick=()=>{if(lockedShare)openShare(lockedShare.instant,lockedShare.ids,"time",lockedShare.duration);};

const browserZone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC", canon=E.canonical(browserZone)||"UTC";
const zoneTail=browserZone.split("/").pop().replace(/_/g," ");
const detected=cities.find(c=>c.en.toLowerCase()===zoneTail.toLowerCase()&&E.canonical(c.zone)===canon)
 ||cities.find(c=>c.zone===canon)||cities.find(c=>E.canonical(c.zone)===canon);
const fallback={id:"browser-local",en:zoneTail,zh:zoneTail,zone:canon,landmark:"Local skyline",path:"M90 90V52h40v38M145 90V31h70v59M230 90V62h40v28M155 42h15m15 0h15m-45 15h15m15 0h15"};
byId.set(fallback.id,fallback);
const homeDefault=(detected||fallback).id;
function browserHomeId(id){const c=byId.get(id);return c&&!c.type&&E.canonical(c.zone)===canon?id:homeDefault;}
const G=globalThis.TimeAtlasPlanner;
const defaults={typography:"modern",showWork:false,showDst:true,showSolar:true,showPhase:false,animateSky:true,profiles:{},home:homeDefault,homeMode:"browser",others:["new-york","london","sydney","tokyo","hong-kong"].filter(id=>id!==homeDefault),step:30,format:24,dst:true,offsetMode:"home",compact:true,dockCollapsed:false,live:true,instant:Date.now()};
let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
const validInstant=x=>typeof x==="number"&&Number.isFinite(x)&&x>=Date.UTC(1899,11,30)&&x<=Date.UTC(2101,0,2);
const state={typography:globalThis.TimeAtlasPreferences.typography(saved.typography),home:byId.has(saved.home)?saved.home:defaults.home,others:Array.isArray(saved.others)?saved.others:defaults.others,step:[1,5,10,15,30,60,120,240,360,720,1440].includes(saved.step)?saved.step:30,format:saved.format===12?12:24,dst:saved.dst!==false,offsetMode:saved.offsetMode==="utc"?"utc":"home",compact:saved.compact!==false,dockCollapsed:saved.dockCollapsed===true,live:saved.live!==false,instant:validInstant(saved.instant)?saved.instant:Date.now()};
function clean(){state.others=[...new Set(state.others)].filter(id=>typeof id==="string"&&byId.has(id)&&id!==state.home);}
clean();
Object.assign(state,{homeMode:byId.has(saved.home)?"manual":"browser",showWork:false,showDst:true,showSolar:true,showPhase:false,animateSky:true,profiles:{}});
try{Object.assign(state,G.validateGroups(saved,id=>byId.has(id)));G.applyGroup(state,state.activeGroup);}catch{Object.assign(state,G.migrate(state));}
// The old release defaulted both features to off. Apply the new defaults once,
// then respect any explicit choices made in this release or later.
G.applyVisualDefaults(state,saved.visualDefaultsVersion);
G.applyCompactDefault(state,saved.compactDefaultVersion);
if(state.homeMode==="browser"){state.home=browserHomeId(state.home);clean();}
let sharedView=false,receivedDuration=null,lockedShare=null;
const shareParam=new URLSearchParams(location.search).get("atlas");
if(shareParam!==null){
 try{
  if(shareParam.length>16000)throw Error("size");
  const x=Q.validateShare(JSON.parse(shareParam),id=>byId.has(id));
  if([x.home,...x.others].includes("browser-local")){
   const zone=E.canonical(x.localZone),tail=zone.split("/").pop().replace(/_/g," ");
   byId.set("browser-local",{...fallback,zone,en:tail,zh:tail});
  }
  const cfg={...G.snapshot(defaults),home:x.home,homeMode:"manual",others:x.others,dst:x.dst,format:x.format,profiles:{}};
  Object.assign(state,cfg,{groups:[{id:"shared",name:"Shared",config:G.snapshot(cfg)}],activeGroup:"shared",live:x.instant===undefined,instant:x.instant??Date.now()});sharedView=true;receivedDuration=x.duration??null;
  if(x.instant!==undefined)lockedShare=Object.freeze({instant:x.instant,duration:x.duration??null,ids:Object.freeze([x.home,...x.others]),title:x.title,description:x.description});
 }catch{sharedView=false;}
}
$("shared-notice").hidden=shareParam===null;
document.body.classList.toggle("atlas-locked-share",!!lockedShare);
if(shareParam!==null&&!sharedView){$("shared-notice").querySelector(".en").textContent="Invalid shared link."; $("shared-notice").querySelector(".zh").textContent="无效的分享链接。";}
$("shared-exit").onclick=()=>{const url=new URL(location.href);url.searchParams.delete("atlas");location.replace(url.href);};
let storageFailed=false;
function persist(){G.syncGroup(state);if(sharedView)return;try{localStorage.setItem(key,JSON.stringify(state));storageFailed=false}catch{storageFailed=true}showStorage();}
function showStorage(){$("storage-status").textContent=storageFailed?t("Browser storage is unavailable. Settings may be lost when you close this page.","浏览器存储不可用，关闭页面后设置可能丢失。"):"";}
const home=()=>byId.get(state.home), instant=()=>lockedShare?lockedShare.instant:state.live?Date.now():state.instant, name=c=>zh()?c.zh:c.en;
const locale=()=>zh()?"zh-CN":"en-US";
const pad=n=>String(n).padStart(2,"0");
function clockText(p){return pad(state.format===12?(p.hour%12||12):p.hour)+":"+pad(p.minute);}
function meridiem(p){return p.hour<12?t("AM","上午"):t("PM","下午");}
const P=globalThis.TimeAtlasPreferences;
function clockLabel(p){return P.clockLabel(clockText(p),state.format===12?meridiem(p):"",zh());}
function dateText(p,short=false){return P.dateText(p,zh(),short);}
function dayDelta(p,base){return Math.round((E.utc({year:p.year,month:p.month,day:p.day})-E.utc({year:base.year,month:base.month,day:base.day}))/E.DAY);}
function dayRelation(delta){return delta===-1?t("Yesterday","昨天"):delta===1?t("Tomorrow","明天"):delta>1?"+"+delta+t(" days"," 天"):delta< -1?delta+t(" days"," 天"):"";}
function period(p){return p.hour<6||p.hour>=19?"night":p.hour<8?"dawn":p.hour>=17?"dusk":"day";}
const svgNS="http://www.w3.org/2000/svg";
function svg(tag,attrs={}){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
let skySequence=0;
function outlineSky(c){
 const s=svg("svg",{class:"atlas-sky atlas-outline",viewBox:"0 0 360 105",preserveAspectRatio:"xMidYMax meet","aria-hidden":"true"});
 const {stars}=c.sky;
 const group=(cls,attrs={})=>svg("g",{class:cls,fill:"none",stroke:"currentColor","stroke-width":1.4,"stroke-linecap":"round","stroke-linejoin":"round",...attrs});
 const night=group("atlas-night-art");
 for(const [x,y] of stars)night.append(svg("path",{class:"atlas-star",d:"M0 -3L1 0 0 3 -1 0Z",transform:"translate("+x+" "+y+")"}));
 const buildings=group("atlas-outline-buildings",{"stroke-width":1.65});
 buildings.append(svg("path",{d:c.path}),svg("path",{d:c.detailPath,"stroke-width":1.1}));
 const maskId="atlas-outline-mask-"+(++skySequence);
 const defs=svg("defs"),mask=svg("mask",{id:maskId,maskUnits:"userSpaceOnUse",maskContentUnits:"userSpaceOnUse",x:0,y:-40,width:360,height:145,"mask-type":"luminance"});
 mask.append(svg("rect",{x:0,y:-40,width:360,height:145,fill:"white"}));
 if(c.maskPath)mask.append(svg("path",{d:c.maskPath,fill:"black",stroke:"black","stroke-width":1.65,"stroke-linejoin":"round"}));
 for(const d of [c.path,c.detailPath])if(d)mask.append(svg("path",{d,fill:"none",stroke:"black","stroke-width":2.5,"stroke-linecap":"round","stroke-linejoin":"round"}));
 defs.append(mask);
 const skyLayer=svg("g",{mask:"url(#"+maskId+")"});
 const clouds=group("atlas-clouds atlas-outline-clouds",{"stroke-width":.9});clouds.append(svg("path",{d:"M12 21q7-7 15-2q6-8 17-3q10-1 15 6M271 25q8-7 18-2q6-8 16-3q11 0 16 6"}));
 skyLayer.append(clouds,night);
 s.append(defs,skyLayer,buildings);return s;
}
const genericCityArt={"outline":true,"path":"M8 85H352M15 85V65H34V49H51V85M51 85V62H65V35H89V85M89 85V70H105V52H120V85M120 85V32H137V21H153V32H170V85M170 85V61H186V44H202V85M202 85V57H218V85M218 85V38H232V25H250V38H264V85M264 85V63H280V48H298V85M298 85V66H314V55H332V85M137 21V13H153V21M145 13V5","detailPath":"M70 48H84M70 61H84M126 43H164M126 58H164M126 73H164M145 33V85M225 50H257M225 65H257M240 39V85M10 96Q90 91 170 96T350 96","maskPath":"M15 85V65H34V49H51V62H65V35H89V70H105V52H120V32H137V21H153V32H170V61H186V44H202V57H218V38H232V25H250V38H264V63H280V48H298V66H314V55H332V85Z M137 21V13H153V21Z","sky":{"sun":[190,16],"dawn":[25,31],"dusk":[322,34],"moon":[190,16],"stars":[[18,11],[57,13],[108,10],[275,12],[338,10]]}};
const release=document.querySelector('meta[name="time-atlas-version"]').content;
const bundles=new Map(),requests=new Map(),artQueue=[];
let loading=0,painted=false;
function pump(){
 while(loading<2&&artQueue.length){
  const {key,resolve,reject}=artQueue.shift();
  loading++;
  fetch("./art/"+key+".json?v="+release).then(response=>{
   if(!response.ok)throw Error("Artwork unavailable");
   return response.json();
  }).then(data=>{
   if(bundles.size>=4)bundles.delete(bundles.keys().next().value);
   bundles.set(key,data);resolve(data);
  }).catch(reject).finally(()=>{requests.delete(key);loading--;pump();});
 }
}
function bundle(key){
 if(bundles.has(key))return Promise.resolve(bundles.get(key));
 if(!requests.has(key))requests.set(key,new Promise((resolve,reject)=>artQueue.push({key,resolve,reject})));
 pump();return requests.get(key);
}
async function enhance({c,a}){
 if(!c.bundle||a.dataset.art==="ready")return;
 try{
  const art=(await bundle(c.bundle))[c.id];
  if(!a.isConnected||!art?.outline||a.dataset.art==="ready")return;
  a.querySelector(".atlas-sky").replaceWith(outlineSky(art));
  a.dataset.art="ready";
  a.dispatchEvent(new Event("atlas-art",{bubbles:true}));
 }catch{
  if(a.isConnected&&!a.dataset.art){
   a.querySelector(".atlas-sky").replaceWith(outlineSky(genericCityArt));
   a.dataset.art="fallback";a.dispatchEvent(new Event("atlas-art",{bubbles:true}));
  }
 }
}
function loadSelected(){
 if(painted)return Promise.all(cardRefs.map(enhance));
}
for(const event of ["online","atlas-cached","pageshow"])window.addEventListener(event,loadSelected);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadSelected();});
window.atlasPainted=new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
 painted=true;
 resolve({selected:loadSelected()});
})));
// Keep clocks independent of the ephemeris, including during interrupted preparation.
const scripts=new Map();
function deferredScript(path){
 if(!scripts.has(path))scripts.set(path,new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="./"+path+"?v="+release;
  script.onload=resolve;
  script.onerror=()=>{scripts.delete(path);script.remove();reject(Error(path));};
  document.head.append(script);
 }));
 return scripts.get(path);
}
async function initAstronomy(){
 try{
  await Promise.all([deferredScript("vendor/astronomy.browser.min.js"),deferredScript("sky.js")]);
  await deferredScript("astronomy.js");
  window.dispatchEvent(new Event("atlas-astronomy"));
 }catch{/* Retry with the same release after recovery. */}
}
window.atlasPainted.then(initAstronomy);
for(const event of ["online","atlas-cached"])window.addEventListener(event,initAstronomy);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!window.AtlasAstro)initAstronomy();});
function sky(c){
 if(c.bundle){
  const art=bundles.get(c.bundle)?.[c.id];
  if(art)return outlineSky(art);
  // First paint only needs the two outline strokes. Avoid building then discarding
  // masks, animated stars and 8 solar rays on every unhydrated card.
  const slot=svg("svg",{class:"atlas-sky atlas-outline",viewBox:"0 0 360 105",preserveAspectRatio:"xMidYMax meet","aria-hidden":"true",fill:"none",stroke:"currentColor","stroke-linejoin":"round"});
  slot.append(svg("path",{d:genericCityArt.path,"stroke-width":1.65}),svg("path",{d:genericCityArt.detailPath,"stroke-width":1.1}));
  return slot;
 }
 if(c.type==="zone"||c.type==="fixed")return globalThis.TimeAtlasZoneArt.render(c,svg);
 return outlineSky(genericCityArt);
}
let cardRefs=[],cardDrag=null,sortMode=false;
const cardGrid=$("cards");
const clockChanges=new Map();
function upcomingChange(city,now){
 if(Number.isInteger(city.fixedOffset))return null;
 const cached=clockChanges.get(city.zone);
 if(cached&&now<cached.until&&(!cached.change||cached.change.at>now))return cached.change;
 const change=C.nextChange(now,city);clockChanges.set(city.zone,{change,until:now+60*M});return change;
}
function clockChangeLabel(change,now){
 const count=C.countdown(change,now);if(!count)return "";
 const unit=({day:t(count.value===1?"day":"days","天"),hour:t(count.value===1?"hour":"hours","小时"),minute:t(count.value===1?"min":"mins","分钟")})[count.unit];
 const magnitude=Math.abs(change.delta),h=Math.floor(magnitude/60),m=magnitude%60;
 const delta=(change.delta>0?"+":"−")+(h?h+"h":"")+(m?m+"m":"");
 return zh()?("时钟变更 · "+count.value+unit+"后 · "+delta):("Clock change in "+count.value+" "+unit+" · "+delta);
}
function syncSky(){cardGrid.classList.toggle("atlas-show-solar",state.showSolar);cardGrid.classList.toggle("atlas-show-phase",state.showPhase);cardGrid.classList.toggle("atlas-animate-sky",state.animateSky);cardGrid.classList.toggle("atlas-sky-paused",document.hidden);}
function updateClockChanges(now=Date.now()){
 for(const {c,changeLabel} of cardRefs){
  if(!state.showDst||!state.dst){changeLabel.hidden=true;continue;}
  const change=upcomingChange(c,now),label=clockChangeLabel(change,now);
  changeLabel.hidden=!label;changeLabel.textContent=label;
  if(label){const p=E.local(change.at,c,true);changeLabel.title=dateText(p)+" "+clockLabel(p)+" · UTC"+E.offsetLabel(change.from)+" → UTC"+E.offsetLabel(change.to);}
 }
}

let pendingRemoval=null;
const reflowAnimations=new Set();
function cancelCardReflow(){
 for(const animation of reflowAnimations)animation.cancel();
 reflowAnimations.clear();
}
function reflowCards(before,duration=260){
 if(!before||reducedMotion())return;
 for(const [card,from] of before){
  if(!card.isConnected||typeof card.animate!=="function")continue;
  const to=card.getBoundingClientRect(),dx=from.left-to.left,dy=from.top-to.top;
  if(Math.abs(dx)<.5&&Math.abs(dy)<.5)continue;
  const animation=card.animate([{transform:"translate3d("+dx+"px,"+dy+"px,0)"},{transform:"none"}],{duration,easing:"cubic-bezier(.32,.1,.2,1)"});
  reflowAnimations.add(animation);
  animation.finished.then(()=>reflowAnimations.delete(animation),()=>reflowAnimations.delete(animation));
 }
}
function captureCards(exclude=null){return new Map(Array.from(cardGrid.children).filter(card=>card!==exclude).map(card=>[card,card.getBoundingClientRect()]));}
function completeCardRemoval(entry,animate=false){
 if(pendingRemoval!==entry)return;
 pendingRemoval=null;
 clearTimeout(entry.timer);
 entry.animation?.cancel();
 const a=entry.card;
 const remaining=Array.from(cardGrid.children).filter(card=>card!==a);
 const before=animate?new Map(remaining.map(card=>[card,card.getBoundingClientRect()])):null;
 a.remove();
 if(!before)return;
 reflowCards(before);
}
function finishCardRemovals(){
 if(pendingRemoval)completeCardRemoval(pendingRemoval);
 cancelCardReflow();
}
function removeCityCard(id,card){
 if(lockedShare||sortMode||id===state.home||!state.others.includes(id))return;
 finishCardRemovals();
 // Persist immediately; animation is only presentation, never the deletion itself.
 state.others=state.others.filter(v=>v!==id);
 cardRefs=cardRefs.filter(ref=>ref.a!==card);
 persist();
 if(card.contains(document.activeElement)){
  const next=card.nextElementSibling||card.previousElementSibling;
  (next?.querySelector(".edit")||$("add")).focus({preventScroll:true});
 }
 if(reducedMotion()||typeof card.animate!=="function"){card.remove();update();return;}
 card.classList.add("atlas-removing");card.inert=true;card.setAttribute("aria-hidden","true");
 const entry={card,animation:null,timer:0};pendingRemoval=entry;
 const finish=()=>completeCardRemoval(entry,!reducedMotion());
 try{
  entry.animation=card.animate([
   {opacity:1,transform:"scale(1) translateY(0)"},
   {opacity:0,transform:"scale(.86) translateY(-10px)"}
  ],{duration:170,easing:"cubic-bezier(.32,.1,.2,1)",fill:"forwards"});
  entry.animation.finished.then(finish,()=>{});
  entry.timer=setTimeout(finish,220);
 }catch{completeCardRemoval(entry,false);}
 update();
}

function syncCompactView(){
 cardGrid.classList.toggle("atlas-compact",state.compact);
 $("compact").setAttribute("aria-pressed",String(!state.compact));
 $("compact").title=state.compact?t("Expand Cards","展开卡片"):t("Compress Cards","压缩卡片");
}
$("compact").onclick=()=>{
 finishCardRemovals();if(!playTimer)finishMotion();
 state.compact=!state.compact;
 syncCompactView();
 persist();update();
};
function setSortMode(on){
 if(lockedShare)on=false;
 finishCardRemovals();stopCardDrag(true);sortMode=on;
 cardGrid.classList.toggle("atlas-sort-mode",on);
 $("sort-label").textContent=on?t("Done","完成"):t("Sort","排序");
 $("sort").classList.toggle("primary",on);$("sort").setAttribute("aria-pressed",String(on));
 for(const id of ["settings","compact","share","add","groups-toggle","group-select","group-manage","profiles-open","meeting-open"])$(id).disabled=on;
 for(const b of $("group-tabs").querySelectorAll("button"))b.disabled=on;
 for(const card of cardGrid.children){
  const movable=card.dataset.cityId!==state.home;
  card.classList.toggle("atlas-movable",on&&movable);
  card.tabIndex=on&&movable?0:-1;
  for(const b of card.querySelectorAll("button"))b.disabled=on||!!lockedShare&&!b.matches(".atlas-phase-slot,.atlas-sky-details");
 }
}
function stopCardDrag(commit=false){
 if(!cardDrag)return;
 const d=cardDrag;cardDrag=null;
 const before=d.active&&!reducedMotion()&&!document.hidden?captureCards():null;
 cancelCardReflow();
 if(d.frame)cancelAnimationFrame(d.frame);
 if(cardGrid.hasPointerCapture(d.pointer))cardGrid.releasePointerCapture(d.pointer);
 d.card.classList.remove("atlas-dragging");
 d.card.style.transform="";d.card.style.zIndex="";
 if(!commit){for(const card of d.originalNodes)cardGrid.append(card);reflowCards(before);return;}
 const order=Array.from(cardGrid.children).map(el=>el.dataset.cityId).filter(id=>id!==state.home);
 if(order.length===state.others.length&&order.every(id=>state.others.includes(id))){state.others=order;persist();}
 reflowCards(before);
}
function positionCard(d){
 d.card.style.transform="";
 const rect=d.card.getBoundingClientRect();
 d.card.style.transform="translate3d("+(d.x-d.offsetX-rect.left)+"px,"+(d.y-d.offsetY-rect.top)+"px,0)";
}
function moveCardFrame(){
 const d=cardDrag;if(!d||!d.active)return;
 const dockTop=$("ruler").closest(".atlas-dock").getBoundingClientRect().top;
 if(d.y<70)window.scrollBy(0,-Math.min(18,(70-d.y)/3));
 else if(d.y>dockTop-60)window.scrollBy(0,Math.min(18,(d.y-dockTop+60)/3));
 // Hit-test the stable grid layout, not the moving visual animation.
 const grid=cardGrid.getBoundingClientRect();
 const target=Array.from(cardGrid.children).find(card=>card!==d.card&&d.x>=grid.left+card.offsetLeft&&d.x<grid.left+card.offsetLeft+card.offsetWidth&&d.y>=grid.top+card.offsetTop&&d.y<grid.top+card.offsetTop+card.offsetHeight);
 if(target&&target!==d.card&&target.parentElement===cardGrid&&target.dataset.cityId!==state.home&&target!==d.lastTarget){
  const nodes=Array.from(cardGrid.children),from=nodes.indexOf(d.card),to=nodes.indexOf(target);
  const before=captureCards(d.card);cancelCardReflow();
  if(from<to)target.after(d.card);else target.before(d.card);
  reflowCards(before,220);d.lastTarget=target;
 }else if(!target||target===d.card)d.lastTarget=null;
 positionCard(d);d.frame=requestAnimationFrame(moveCardFrame);
}
cardGrid.addEventListener("pointerdown",e=>{
 const card=e.target.closest(".atlas-card");
 if(!sortMode||!card||card.dataset.cityId===state.home||e.button!==0||e.isPrimary===false||cardDrag)return;
 e.preventDefault();cancelCardReflow();const rect=card.getBoundingClientRect();
 cardDrag={card,pointer:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,offsetX:e.clientX-rect.left,offsetY:e.clientY-rect.top,originalNodes:Array.from(cardGrid.children),active:false,frame:0,lastTarget:null};
 cardGrid.setPointerCapture(e.pointerId);
});
cardGrid.addEventListener("pointermove",e=>{
 const d=cardDrag;if(!d||d.pointer!==e.pointerId)return;
 d.x=e.clientX;d.y=e.clientY;
 if(!d.active&&Math.hypot(d.x-d.startX,d.y-d.startY)<5)return;
 if(!d.active){d.active=true;d.card.classList.add("atlas-dragging");d.card.style.zIndex="5";positionCard(d);d.frame=requestAnimationFrame(moveCardFrame);}
});
cardGrid.addEventListener("pointerup",e=>{if(cardDrag?.pointer===e.pointerId)stopCardDrag(true);});
for(const event of ["pointercancel","lostpointercapture"])cardGrid.addEventListener(event,e=>{if(cardDrag?.pointer===e.pointerId)stopCardDrag();});
cardGrid.addEventListener("keydown",e=>{
 if(!sortMode)return;
 if(e.key==="Escape"){setSortMode(false);return;}
 const card=e.target.closest(".atlas-movable");if(!card||!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key))return;
 e.preventDefault();const i=state.others.indexOf(card.dataset.cityId),next=i+(e.key==="ArrowUp"||e.key==="ArrowLeft"?-1:1);
 if(i<0||next<0||next>=state.others.length)return;
 const target=Array.from(cardGrid.children).find(el=>el.dataset.cityId===state.others[next]);
 const before=captureCards();cancelCardReflow();
 if(next<i)target.before(card);else target.after(card);
 reflowCards(before,220);
 [state.others[i],state.others[next]]=[state.others[next],state.others[i]];persist();card.focus({preventScroll:true});
});
$("sort").onclick=()=>setSortMode(!sortMode);
const cardIcons={
 calendar:"M8 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v3M7 2v4m9-4v4M3 9h12M22 16.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0M16.5 14v2.8l1.9 1.1",
 pencil:"M4 15.5 16 3.5a2.1 2.1 0 0 1 3 0L20.5 5a2.1 2.1 0 0 1 0 3l-12 12L3 21zM14 5.5l4.5 4.5",
 remove:"M6 6l12 12M18 6 6 18"
};
function setCardIcon(button,icon,label){
 const graphic=svg("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":1.8,
  "stroke-linejoin":"round","stroke-linecap":"round","aria-hidden":"true"});
 graphic.append(svg("path",{d:cardIcons[icon]}));
 button.append(graphic);
 button.title=label;
 button.setAttribute("aria-label",label);
}
let skyFrame=0,localPoint=null;
const darkSky=matchMedia("(prefers-color-scheme: dark)");
function point(c){return localPoint?.id===c.id&&state.home===c.id?localPoint:c;}
function queueSky(){
 if(!window.AtlasAstro||!window.AtlasSky||skyFrame||document.hidden)return;
 skyFrame=requestAnimationFrame(()=>{
  skyFrame=0;
  const ms=instant(),theme=document.documentElement.dataset.theme;
  const dark=theme?theme==="dark":darkSky.matches;
  for(const ref of cardRefs)if(ref.visible!==false)paintSky(ref,ms,dark);
 });
}
const visibleSky=window.IntersectionObserver&&new IntersectionObserver(entries=>{
 for(const entry of entries){
  const ref=cardRefs.find(r=>r.a===entry.target);
  if(ref)ref.visible=entry.isIntersecting;
 }
 queueSky();
},{rootMargin:"100px"});
function observeCards(){
 visibleSky?.disconnect();
 for(const ref of cardRefs){
  ref.visible=!visibleSky;
  visibleSky?.observe(ref.a);
 }
 queueSky();
}
function diskIcon(){
 const icon=svg("svg",{class:"atlas-phase",viewBox:"-12 -12 24 24","aria-hidden":"true"});
 icon.append(svg("circle",{r:10,fill:"currentColor","fill-opacity":.12,stroke:"currentColor","stroke-width":1.3}),svg("path",{fill:"currentColor"}));
 return icon;
}
function drawDisk(icon,phase,angle){
 const path=icon.lastChild;
 const d=AtlasSky.disk(phase.light);
 if(d)path.setAttribute("d",d);else path.removeAttribute("d");
 path.setAttribute("transform","rotate("+angle+")");
}
function phaseText(phase){
 return AtlasSky.phaseLabel(phase.angle,zh())+" · "+(phase.light*100).toFixed(1)+"%";
}
function drawPhase(ref,ms,site){
 const phase=AtlasAstro.phase(ms),pos=AtlasAstro.hasPoint(site)?AtlasAstro.position(ms,site):null;
 const angle=pos?pos.limb:phase.angle>180?180:0;
 if(ref.phase){
  drawDisk(ref.phase.firstChild,phase,angle);
  const phaseName=AtlasSky.phaseLabel(phase.angle,zh());if(ref.phase.lastChild.data!==phaseName)ref.phase.lastChild.data=phaseName;
  ref.phase.title=phaseText(phase);
  ref.phase.setAttribute("aria-label",name(ref.c)+t(" · Sun & Moon · "," · 日月详情 · ")+ref.phase.title);
  ref.solar.dataset.phaseReady="true";
 }
 return {phase,pos};
}
function drawObjects(ref,pos,phase){
 const {a}=ref;
 const layer=a.querySelector(".atlas-outline > g[mask]");
 if(!layer)return;
 if(layer!==ref.layer){
  ref.layer=layer;
  const sun=svg("g",{class:"atlas-day-art",fill:"none",stroke:"currentColor","stroke-width":1.4,"stroke-linecap":"round","stroke-linejoin":"round"});
  sun.style.opacity="0";
  sun.append(svg("circle",{r:7}));
  for(let i=0;i<8;i++){const a=i*Math.PI/4;sun.append(svg("line",{x1:Math.cos(a)*10,y1:Math.sin(a)*10,x2:Math.cos(a)*12,y2:Math.sin(a)*12}));}
  const stars=layer.querySelector(".atlas-night-art");
  // Separate the animated mode offset from the astronomical position.
  // Use ordinary groups instead of transforming a nested SVG viewport
  // (which can be positioned inconsistently in WebKit).
  const solarOffset=svg("g",{class:"atlas-celestial-offset"});
  layer.append(solarOffset);solarOffset.append(sun);
  const moon=svg("g",{class:"atlas-sky-moon"});
  const disk=svg("g",{transform:"scale(.75)"});
  const icon=diskIcon();
  disk.append(...icon.childNodes);disk.firstChild.setAttribute("stroke","none");moon.append(disk);
  const lunarLayer=svg("g",{class:"atlas-lunar-layer atlas-celestial-offset"});
  lunarLayer.append(moon);layer.append(lunarLayer);
  ref.objects={sun,moon,disk,stars};
 }
 const {sun,moon,disk,stars}=ref.objects;
 function place(node,body,weight,kind="sun"){
  const v=AtlasSky.project(body,kind);
  node.setAttribute("transform","translate("+v.x+" "+v.y+")");
  node.style.opacity=String(weight*v.opacity);
 }
 place(sun,pos.sun,.96);
 place(moon,pos.moon,(.55+.45*AtlasSky.smooth(-pos.sun.alt/8))*AtlasSky.smooth(phase.light/.035),"moon");
 drawDisk(disk,phase,pos.limb);
 stars.style.opacity=String(.92*AtlasSky.smooth((-pos.sun.alt-3)/9));
}
function solarTime(at,c){
 return clockLabel(E.local(Math.round(at/M)*M,c,true));
}
function civilTimeNote(){
 return t("These times use local civil time. With DST off, your card may differ.","这里显示当地实际民用时间，关闭夏令时后可能与卡片时间不同。");
}
function addSolarRows(slot,c){
 for(const arrow of ["M12 9V2m-3 3 3-3 3 3","M12 2v7m-3-3 3 3 3-3"]){
  const row=document.createElement("button");
  row.type="button";row.className="atlas-sky-details";row.onclick=()=>openSky(c);
  const icon=svg("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":1.8,
   "stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});
  icon.append(svg("path",{d:arrow+" M2 18h20M6 18a6 6 0 0 1 12 0M5 21h14M2 14l1.5.5M22 14l-1.5.5M5 9l1.5 1.5M19 9l-1.5 1.5"}));
  row.append(icon,document.createTextNode(""));slot.append(row);
 }
}
function paintSolar(ref,ms,site){
 if(!state.showSolar)return;
 const {c,solar}=ref;
 if(!AtlasAstro.hasPoint(site)||!AtlasAstro.valid(ms)){
  if(ref.events){solar.removeAttribute("data-ready");ref.events=null;}
  return;
 }
 // The returned civil-day interval includes short and long DST days.
 // Keep one result per card; AtlasAstro owns the bounded multi-day cache.
 let e=ref.events;
 if(!e||site!==ref.site||ms<e.start||ms>=e.end){
  const day=G.dateKey(E.local(ms,c,true));
  if(day<"1900-01-01"||day>"2100-12-31"){
   solar.removeAttribute("data-ready");ref.events=null;return;
  }
  e=ref.events=AtlasAstro.solar(day,site);
  ref.site=site;
 }else if(ref.eventFormat===state.format&&ref.eventDst===state.dst&&ref.eventLang===zh())return;
 ref.eventFormat=state.format;ref.eventDst=state.dst;ref.eventLang=zh();
 const missing=e.state==="always-above"?t("Polar day","极昼"):e.state==="always-below"?t("Polar night","极夜"):t("No crossing today","当日无此事件");
 const note=state.dst?"":" · "+civilTimeNote();
 function fill(row,label,at){
  const time=at===null?"—":solarTime(at,c);
  row.lastChild.data=time;
  row.title=label+" · "+(at===null?missing:time)+note;
  row.setAttribute("aria-label",row.title+t(" · Sun & Moon details"," · 日月详情"));
 }
 fill(solar.children[0],t("Sunrise","日出"),e.rise);
 fill(solar.children[1],t("Sunset","日落"),e.set);
 solar.dataset.ready="true";
}
function paintSky(ref,ms,dark){
 const {c,a}=ref,site=point(c);
 paintSolar(ref,ms,site);
 const key=[ms,site.lat,site.lon,dark,state.dst].join("/");
 if(key===ref.skyKey&&ref.skyLang!==zh()&&ref.phase&&AtlasAstro.valid(ms))drawPhase(ref,ms,site);
 ref.skyLang=zh();
 if(key===ref.skyKey)return;
 ref.skyKey=key;
 if(!AtlasAstro.valid(ms)){delete ref.solar.dataset.phaseReady;return;}
 const {phase,pos}=drawPhase(ref,ms,site);
 if(!pos)return;
 drawObjects(ref,pos,phase);
 const tone=AtlasSky.palette(pos.sun.alt,pos.motion,dark);
 const color=rgb=>"rgb("+rgb.join(",")+")";
 a.dataset.solar="true";
 a.style.setProperty("--atlas-card-rgb",tone.bg.join(","));
 a.style.color=color(tone.ink);
 a.style.borderColor=color(tone.line);
 a.style.setProperty("--sky-cloud",String(.18+.45*tone.twilight));
}
window.addEventListener("atlas-astronomy",queueSky);
cardGrid.addEventListener("atlas-art",event=>{
 const ref=cardRefs.find(r=>r.a===event.target);
 if(ref)ref.skyKey=null;
 queueSky();
});
darkSky.addEventListener("change",queueSky);
new MutationObserver(queueSky).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
let detailCity=null,locationRequest=0;
const altitudeChart=$("sky-altitude-chart"),altitudeBox=$("sky-altitude-section");
const chartLeft=34,chartRight=330,chartTop=10,chartBottom=140;
let altitudeView=null,altitudePointer=null;
const altitudeY=angle=>chartTop+(90-angle)/180*(chartBottom-chartTop);
function chartX(at,series){return chartLeft+(at-series.start)/(series.end-series.start)*(chartRight-chartLeft);}
function altitudeText(value){const v=Math.round(value*10)/10;return (v>0?"+":"")+v.toFixed(1)+"°";}
function renderAltitudeChart(c,site,day,ms){
 const series=AtlasAstro.altitudeSeries(day,site),key=[c.id,site.lat,site.lon,site.zone,day].join("/");
 const styleKey=key+"/"+zh()+"/"+state.format;
 if(!altitudeView||altitudeView.styleKey!==styleKey){
  const prior=altitudeView?.key===key?altitudeView.selected:null;
  altitudeChart.replaceChildren();
  const plot=svg("g",{class:"atlas-altitude-plot"});
  plot.append(svg("rect",{x:chartLeft,y:altitudeY(0),width:chartRight-chartLeft,height:chartBottom-altitudeY(0),class:"atlas-altitude-below"}));
  const text=(x,y,value,anchor="middle")=>{const n=svg("text",{x,y,"text-anchor":anchor});n.textContent=value;return n;};
  for(const h of [90,45,0,-45,-90]){
   const y=altitudeY(h);plot.append(svg("line",{x1:chartLeft,x2:chartRight,y1:y,y2:y,class:h===0?"atlas-altitude-horizon":"atlas-altitude-grid"}),text(chartLeft-6,y+3,h+"°","end"));
  }
  const ticks=[series.start];for(let at=series.start+6*3600000;at<series.end-3*3600000;at+=6*3600000)ticks.push(at);ticks.push(series.end);
  for(const at of ticks){
   const x=chartX(at,series),p=E.local(at,c,true),endpoint=at===series.end;
   const label=endpoint&&p.hour===0&&p.minute===0&&state.format===24?"24:00":clockLabel(p);
   plot.append(svg("line",{x1:x,x2:x,y1:chartTop,y2:chartBottom,class:"atlas-altitude-grid"}),text(x,157,label,at===series.start?"start":endpoint?"end":"middle"));
  }
  for(const body of ["sun","moon"]){
   const d=series.samples.map((sample,i)=>(i?"L":"M")+chartX(sample.at,series).toFixed(2)+" "+altitudeY(sample[body]).toFixed(2)).join(" ");
   plot.append(svg("path",{d,class:"atlas-altitude-line atlas-altitude-"+body,fill:"none"}));
  }
  const cursor=svg("line",{y1:chartTop,y2:chartBottom,class:"atlas-altitude-cursor"});
  const sun=svg("circle",{r:3.5,class:"atlas-altitude-dot atlas-altitude-sun"}),moon=svg("circle",{r:3.5,class:"atlas-altitude-dot atlas-altitude-moon"});
  altitudeChart.append(plot,cursor,sun,moon);
  altitudeView={key,styleKey,series,c,site,selected:prior,cursor,sun,moon};
 }
 const view=altitudeView;
 view.site=site;view.c=c;
 const hours=(series.end-series.start)/3600000;
 setText($("sky-altitude-duration"),hours===24?"":hours+t(" h civil day","小时民用日"));
 $("sky-altitude-use").hidden=!!lockedShare;
 altitudeChart.setAttribute("aria-label",t("Preview daily sun and moon altitude","预览全天日月高度"));
 altitudeBox.hidden=false;
 showAltitudeAt(view.selected??ms,false);
}
function showAltitudeAt(at,user=true){
 const v=altitudeView;if(!v)return;
 at=Math.max(v.series.start,Math.min(v.series.end-1,at));
 // The plot is sampled every five minutes; the cursor uses the exact ephemeris.
 at=Math.max(v.series.start,Math.floor(at/M)*M);
 if(user)v.selected=at;
 v.at=at;
 const {sun,moon}=AtlasAstro.position(at,v.site),x=chartX(at,v.series);
 v.cursor.setAttribute("x1",x);v.cursor.setAttribute("x2",x);
 for(const [node,body] of [[v.sun,sun],[v.moon,moon]]){node.setAttribute("cx",x);node.setAttribute("cy",altitudeY(body.alt));}
 const local=E.local(at,v.c,true),time=clockLabel(local)+" · UTC"+E.offsetLabel(E.effective(at,v.c,true));
 setText($("sky-altitude-time"),time);
 setText($("sky-altitude-sun"),t("Sun ","太阳 ")+altitudeText(sun.alt));
 setText($("sky-altitude-moon"),t("Moon ","月亮 ")+altitudeText(moon.alt));
 altitudeChart.setAttribute("aria-valuemax",String(Math.ceil((v.series.end-v.series.start)/M)-1));
 altitudeChart.setAttribute("aria-valuenow",String(Math.floor((at-v.series.start)/M)));
 altitudeChart.setAttribute("aria-valuetext",time+" · "+$("sky-altitude-sun").textContent+" · "+$("sky-altitude-moon").textContent);
}
function altitudeFromPointer(event){
 if(!altitudeView)return;
 const rect=altitudeChart.getBoundingClientRect();
 if(!rect.width)return;
 const x=(event.clientX-rect.left)*340/rect.width;
 const f=Math.max(0,Math.min(1,(x-chartLeft)/(chartRight-chartLeft)));
 showAltitudeAt(altitudeView.series.start+f*(altitudeView.series.end-altitudeView.series.start));
}
altitudeChart.addEventListener("pointerdown",event=>{
 if(!altitudeView||event.button!==0||event.isPrimary===false)return;
 altitudePointer=event.pointerId;
 try{altitudeChart.setPointerCapture(event.pointerId);}catch{}
 altitudeFromPointer(event);
});
altitudeChart.addEventListener("pointermove",event=>{if(altitudePointer===event.pointerId)altitudeFromPointer(event);});
for(const type of ["pointerup","pointercancel","lostpointercapture"])altitudeChart.addEventListener(type,event=>{if(altitudePointer===event.pointerId){if(type==="pointerup")altitudeFromPointer(event);altitudePointer=null;}});
altitudeChart.addEventListener("keydown",event=>{
 const v=altitudeView;if(!v)return;
 const offsets={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5,PageDown:-60,PageUp:60};
 if(event.key in offsets){event.preventDefault();showAltitudeAt(v.at+offsets[event.key]*M);}
 else if(event.key==="Home"||event.key==="End"){event.preventDefault();showAltitudeAt(event.key==="Home"?v.series.start:v.series.end-1);}
});
$("sky-altitude-use").onclick=()=>{if(!altitudeView||lockedShare)return;const at=altitudeView.at;$("sky-dialog").close();selectTime(at);};

function skyDetails(){
 if(!detailCity)return;
 const c=detailCity,site=point(c),ms=instant(),list=$("sky-events"),summary=$("sky-summary");
 const info=$("sky-context"),date=$("sky-date"),loc=$("sky-location");
 $("sky-title").textContent=name(c)+t(" · Sun & Moon"," · 日月详情");
 list.replaceChildren();$("sky-moon-events").replaceChildren();summary.replaceChildren();loc.hidden=true;date.textContent="";$("sky-phase-option").hidden=sharedView;$("sky-show-phase").checked=state.showPhase;$("sky-solar-option").hidden=sharedView;$("sky-show-solar").checked=state.showSolar;
 if(!window.AtlasAstro||!window.AtlasSky){
  altitudeBox.hidden=true;info.textContent=t("Preparing astronomy data. Reconnect if the download was interrupted.","正在准备天文数据。如下载中断，请重新联网。");
  return;
 }
 const A=AtlasAstro;
 const local=E.local(ms,c,true),has=A.hasPoint(site);
 const day=G.dateKey(local);
 if(!A.valid(ms)||local.year<1900||local.year>2100){
  altitudeBox.hidden=true;info.textContent=t("Supported dates: 1900–2100.","仅支持 1900 至 2100 年。");return;
 }
 date.textContent=dateText(local)+" · "+clockLabel(local);
 const phase=A.phase(ms),icon=diskIcon(),label=document.createElement("strong");
 drawDisk(icon,phase,has?A.position(ms,site).limb:phase.angle>180?180:0);
 label.textContent=AtlasSky.phaseLabel(phase.angle,zh());
 const fraction=document.createElement("span");
 fraction.textContent=t("","亮面 ")+(phase.light*100).toFixed(1)+t("% illuminated","%");
 summary.append(icon,label,fraction);
 loc.hidden=sharedView||!!c.type||c.id!==state.home||state.homeMode==="location"||E.canonical(c.zone)!==canon;
 $("sky-locate").textContent=localPoint===site?t("Stop using location","停止使用定位"):t("Use my location","使用我的位置");
 $("sky-privacy").textContent=t("For this home clock only. Coordinates stay in this tab and are never shared.","仅用于当前主时钟。坐标只保留在此页面，不会随链接分享。");
 const notes=[];
 if(!has){altitudeBox.hidden=true;altitudeView=null;}
 if(!has)notes.push(t("No location for this clock. Sky colors follow approximate local hours. Choose a city for rise and set times.","此时钟没有坐标，配色按当地钟点估算。请选择具体城市查看日月升落。"));
 else{
  renderAltitudeChart(c,site,day,ms);
  const e=A.solar(day,site);
  const eventTime=at=>at===null?t("No crossing","当日无此事件"):solarTime(at,c);
  const add=(title,value)=>{
   const term=document.createElement("dt"),data=document.createElement("dd");
   term.textContent=title;data.textContent=value;list.append(term,data);
  };
  if(e.state!=="crossing")add(t("Sun","太阳"),e.state==="always-above"?t("Polar day","极昼"):t("Polar night","极夜"));
  const lunar=A.lunar(day,site);
  for(const [title,at] of [[t("Moonrise","月升"),lunar.rise],[t("Moonset","月落"),lunar.set]]){
   const term=document.createElement("dt"),data=document.createElement("dd");
   term.textContent=title;data.textContent=eventTime(at);$("sky-moon-events").append(term,data);
  }
  add(t("Civil dawn","民用晨光始"),eventTime(e.dawn));
  add(t("Sunrise","日出"),eventTime(e.rise));
  add(t("Solar noon","太阳正午"),e.noon===null?"—":eventTime(e.noon));
  add(t("Sunset","日落"),eventTime(e.set));
  add(t("Civil dusk","民用昏影终"),eventTime(e.dusk));
  const minutes=Math.round(e.duration/M);
  add(t("Daylight","白昼时长"),Math.floor(minutes/60)+t(" h "," 小时 ")+minutes%60+t(" min"," 分钟"));
  notes.push(site===localPoint?t("Using your device location.","使用设备定位。"):t("Using city reference coordinates.","使用城市参考坐标。"));
  notes.push(t("Standard horizon estimates. Terrain, elevation and weather affect visibility.","按标准地平线估算，实际可见性受地形、海拔和天气影响。"));
 }
 if(!state.dst&&!Number.isInteger(c.fixedOffset))notes.unshift(civilTimeNote());
 info.textContent=notes.join(" ");
}
function openSky(c){
 finishMotion();altitudeView=null;detailCity=c;$("sky-result").textContent="";skyDetails();openDialog("sky-dialog");
}
$("sky-dialog").addEventListener("close",()=>{detailCity=null;altitudeView=null;altitudePointer=null;locationRequest++;$("sky-locate").disabled=false;});
window.addEventListener("atlas-astronomy",skyDetails);
$("sky-locate").onclick=()=>{
 const c=detailCity,serial=++locationRequest,button=$("sky-locate");
 if(!c||$("sky-location").hidden)return;
 const done=value=>{
  if(locationRequest!==serial||c!==detailCity)return;
  localPoint=value;button.disabled=false;
  $("sky-result").textContent="";
  AtlasAstro.clear();renderCards();update();skyDetails();
 };
 function unavailable(){
  if(locationRequest!==serial)return;
  button.disabled=false;
  $("sky-result").textContent=t("Location unavailable. The original clock is unchanged.","无法获取定位，保留原时钟设置。");
 }
 if(localPoint===point(c))return done(null);
 if(!navigator.geolocation)return unavailable();
 button.disabled=true;
 navigator.geolocation.getCurrentPosition(({coords})=>{
  const value={id:c.id,lat:coords.latitude,lon:coords.longitude,zone:c.zone};
  if(AtlasAstro.hasPoint(value))done(value);else unavailable();
 },unavailable,{maximumAge:60000,timeout:12000});
};
function renderObserver(){
 for(const r of cardRefs){
  r.skyKey=null;
  if(!AtlasAstro.hasPoint(point(r.c))&&r.a.dataset.solar){
   delete r.a.dataset.solar;
   for(const key of ["--atlas-card-rgb","color","border-color","--sky-line","--sky-sun","--sky-moon","--sky-cloud"])r.a.style.removeProperty(key);
   r.a.querySelector(".atlas-sky").replaceWith(sky(r.c));
  }
 }
 queueSky();
}
function localizeLandmark(landmark,c){
 const landmarkText=zh()?(c.landmarkZh||"当地城市景观"):c.landmark;
 const parts=landmarkText.split(/\s*[·•]\s*|\s+\.\s+/).map(v=>v.trim()).filter(Boolean);
 landmark.title=landmarkText;landmark.classList.toggle("has-parts",parts.length>1);
 if(parts.length>1){
  const children=parts.slice(0,2).map(part=>{const line=document.createElement("span");line.className="atlas-landmark-part";line.textContent=part;return line;});
  landmark.replaceChildren(...children);
 }else landmark.textContent=landmarkText;
}
function localizeCards(){
 for(const ref of cardRefs){
  const {c,a}=ref,isHome=c.id===state.home,city=name(c),q=s=>a.querySelector(s);
  const title=q("h2"),trigger=title.querySelector(".atlas-city-details-trigger"),host=trigger||title;
  const node=Array.from(host.childNodes).find(n=>n.nodeType===3);
  if(node)node.data=city;else host.append(document.createTextNode(city));
  if(trigger)trigger.setAttribute("aria-label",t("City Details: ","城市详情：")+city);
  if(title.querySelector(".atlas-location-pin"))title.title=t("Using device location","使用设备定位");
  if(isHome){const mark=q(".atlas-home span");if(mark)setText(mark,c.type?t("HOME CLOCK","当前时钟"):t("HOME CITY","当前城市"));}
  localizeLandmark(q(".atlas-landmark"),c);
  for(const [button,label] of [[q(".edit"),t("Set Date And Time For "+city,"设置"+city+"的日期时间")],[q(".modify"),isHome?t("Change Home City","修改当前城市"):t("Remove "+city,"移除"+city)]]){
   button.title=label;button.setAttribute("aria-label",label);
  }
  if(window.AtlasAstro&&window.AtlasSky){const ms=instant(),site=point(c);paintSolar(ref,ms,site);if(ref.phase&&AtlasAstro.valid(ms))drawPhase(ref,ms,site);ref.skyLang=zh();}
 }
}
function renderCards(){
 if(localPoint&&localPoint.id!==state.home)localPoint=null;
 finishCardRemovals();stopCardDrag();
 const frag=document.createDocumentFragment();cardRefs=[];
 for(const id of [state.home,...state.others]){
  const c=byId.get(id), isHome=id===state.home, a=document.createElement("article");
  a.className="atlas-card";a.dataset.cityId=id;a.dataset.clockType=c.type||"city";a.innerHTML='<div class="atlas-card-top"><div><div class="atlas-clock-line"><div class="atlas-time"><span></span><small></small></div></div><div class="atlas-home"></div><div class="atlas-work-status" hidden></div><div class="atlas-meeting-end" hidden></div></div><div class="atlas-city"><h2></h2><div class="atlas-date"><span class="atlas-date-text"></span><span class="atlas-day-relation" hidden></span></div><div class="atlas-offset"></div><div class="atlas-city-note"></div><div class="atlas-city-contacts"></div><div class="atlas-clock-change" hidden></div></div></div><div class="atlas-card-actions"><span class="atlas-landmark"></span><div class="atlas-action-group"><button type="button" class="edit"></button><button type="button" class="modify"></button></div></div>';
  a.append(sky(c));if(c.bundle&&bundles.get(c.bundle)?.[id])a.dataset.art="ready";const q=s=>a.querySelector(s);
  q("h2").textContent=name(c);if(isHome&&localPoint?.id===id&&!sharedView){const pin=svg("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.9","stroke-linecap":"round","stroke-linejoin":"round",class:"atlas-location-pin","aria-hidden":"true"});pin.append(svg("path",{d:"M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"}),svg("circle",{cx:"12",cy:"10",r:"2.5"}));q("h2").prepend(pin);q("h2").title=t("Using device location","使用设备定位");}if(!lockedShare){const title=q("h2"),button=document.createElement("button");button.type="button";button.className="atlas-city-details-trigger";button.setAttribute("aria-label",t("City Details: ","城市详情：")+name(c));button.append(...title.childNodes);title.append(button);button.onclick=e=>{e.stopPropagation();if(!sortMode)openProfile(id);};}const pr=G.profile(state,id);q(".atlas-city-note").textContent=pr.note;q(".atlas-city-contacts").textContent=pr.contacts.join(" · ");if(isHome){const mark=q(".atlas-home"),house=svg("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",class:"atlas-home-icon"}),label=document.createElement("span");house.append(svg("path",{d:"M3 10.5 12 3l9 7.5M5.5 9v11h13V9M10 20v-6h4v6"}));label.textContent=c.type?t("HOME CLOCK","当前时钟"):t("HOME CITY","当前城市");mark.append(house,label);}const homeOffset=isHome?document.createElement("span"):null;if(homeOffset){homeOffset.className="atlas-home-time-offset";homeOffset.hidden=true;const amount=document.createElement("span"),caption=document.createElement("small");amount.className="atlas-home-offset-amount";caption.className="atlas-home-offset-caption";homeOffset.append(amount,caption);q(".atlas-clock-line").append(homeOffset);}localizeLandmark(q(".atlas-landmark"),c);
  const edit=q(".edit"),modify=q(".modify"),city=name(c);
  setCardIcon(edit,"calendar",t("Set Date And Time For "+city,"设置"+city+"的日期时间"));
  setCardIcon(modify,isHome?"pencil":"remove",isHome?t("Change Home City","修改当前城市"):t("Remove "+city,"移除"+city));
  if(lockedShare)q(".atlas-action-group").hidden=true;
  edit.onclick=()=>openDate(c);
  modify.onclick=()=>{if(lockedShare)return;if(isHome)openCity("home");else removeCityCard(id,a);};
  const solar=document.createElement("div");solar.className="atlas-solar";solar.classList.toggle("atlas-solar-home",isHome);addSolarRows(solar,c);q(".atlas-card-actions").before(solar);
  const phase=isHome?document.createElement("button"):null;
  if(phase){phase.type="button";phase.onclick=()=>openSky(c);phase.setAttribute("aria-label",name(c)+t(" · Sun & Moon"," · 日月详情"));phase.className="atlas-phase-slot";phase.append(diskIcon(),document.createTextNode(""));solar.append(phase);}
  cardRefs.push({c,a,phase,solar,time:q(".atlas-time span"),ampm:q(".atlas-time small"),date:q(".atlas-date-text"),relation:q(".atlas-day-relation"),offset:q(".atlas-offset"),work:q(".atlas-work-status"),changeLabel:q(".atlas-clock-change"),meetingEnd:q(".atlas-meeting-end"),homeOffset});frag.append(a);
 }
 $("cards").replaceChildren(frag);observeCards();loadSelected();syncSky();setSortMode(sortMode);
}
let lastDisplayMinute=null;
function setText(el,value){if(el.textContent!==value)el.textContent=value;}
function syncTimeOffset(ms=instant()){
 const el=$("atlas-time-offset"),collapsed=$("atlas-collapsed-offset"),hide=state.live||!!lockedShare;
 el.hidden=hide||state.dockCollapsed;collapsed.hidden=hide||!state.dockCollapsed;
 const homeOffset=cardRefs.find(ref=>ref.homeOffset)?.homeOffset;
 if(homeOffset)homeOffset.hidden=hide;
 if(hide)return;
 const delta=Q.elapsedOffset(ms,Date.now()),parts=[],compactParts=[];
 // Relative elapsed time uses fixed 365-day years, not calendar anniversaries.
 const years=Math.floor(delta.days/365),days=delta.days%365;
 if(years){parts.push(years+t("y","年"));compactParts.push(years+t("y","年"));}
 if(days){parts.push(days+t("d","天"));compactParts.push(days+t("d","天"));}
 if(delta.hours){parts.push(delta.hours+t("h","时"));compactParts.push(delta.hours+t("h","时"));}
 if(delta.remainder||!parts.length){parts.push(delta.remainder+t("m","分"));compactParts.push(delta.remainder+t("m","分"));}
 const short=delta.minutes===0?t("0m","0分"):(delta.minutes<0?"−":"+")+parts.join(t(" ",""));
 const value=delta.minutes===0?t("Current minute","当前分钟"):short+t(" from now","(距今)");
 if(homeOffset){
  const amount=delta.minutes===0?t("0m","0分"):(delta.minutes<0?"−":"+")+compactParts.join(t(" ",""));
  setText(homeOffset.querySelector(".atlas-home-offset-amount"),amount);
  setText(homeOffset.querySelector(".atlas-home-offset-caption"),t("From Now","距离现在"));
  homeOffset.title=value;homeOffset.setAttribute("aria-label",value);
 }
 for(const label of [el,collapsed]){
  setText(label,value);if(label.title!==value)label.title=value;
  label.dataset.direction=delta.minutes<0?"past":delta.minutes>0?"future":"same";
 }
}
function update(force=true){
 queueSky();
 const stepLabel=state.step===1440?t("1 Day","1 天"):state.step>60?state.step/60+t(" Hours"," 小时"):state.step+t(state.step===1?" Min":" Mins"," 分钟");
 setText($("prev-step"),"− "+stepLabel);setText($("next-step"),"+ "+stepLabel);
 const ms=instant(), minute=Math.floor(ms/M);
 if(force||minute!==lastDisplayMinute){
  if(detailCity)skyDetails();
  lastDisplayMinute=minute;
  const base=E.effective(ms,home(),state.dst), homeParts=E.local(ms,home(),state.dst),now=Date.now();
  for(const {c,a,time,ampm,date,relation,offset,work,meetingEnd} of cardRefs){
   const p=E.local(ms,c,state.dst), o=E.effective(ms,c,state.dst);
   // Keep visual and screen reader order in sync when switching clock formats.
   if(zh()&&state.format===12){
    if(time.previousElementSibling!==ampm)time.before(ampm);
   }else if(time.nextElementSibling!==ampm)time.after(ampm);
   setText(time,clockText(p));setText(ampm,state.format===12?meridiem(p):"");setText(date,state.compact?P.compactDateText(p,E.local(now,c,state.dst).year,zh()):dateText(p));date.title=dateText(p);
   meetingEnd.hidden=!lockedShare?.duration;
   if(lockedShare?.duration){const end=E.local(ms+lockedShare.duration*M,c,state.dst);meetingEnd.textContent=t("Ends ","结束 ")+clockLabel(end)+(dayDelta(end,p)?" · "+dateText(end,true):"");}
   const delta=dayDelta(p,homeParts);setText(relation,dayRelation(delta));relation.hidden=delta===0;relation.title=relation.hidden?"":delta===-1?t("Yesterday","昨天"):delta===1?t("Tomorrow","明天"):t("Calendar date relative to home city","相对于当前城市的日期");if(!relation.hidden)relation.setAttribute("aria-label",delta===-1||delta===1?relation.title:dayRelation(delta));else relation.removeAttribute("aria-label");
   const abbr=Z.abbreviation(c,ms,state.dst);const offsetText=(state.offsetMode==="utc"?"UTC":(home().type?t("Home ","当前时钟 "):t("Home ","当前城市 ")))+E.offsetLabel(state.offsetMode==="utc"?o:o-base);setText(offset,(abbr?abbr+" · ":"")+offsetText);const nextPeriod=period(p);if(a.dataset.period!==nextPeriod)a.dataset.period=nextPeriod;
   work.hidden=!state.showWork;if(state.showWork){const status=G.status(p,G.profile(state,c.id));work.dataset.status=status;work.textContent=({work:t("Working","工作中"),contact:t("Available","可联系"),rest:t("Rest","休息"),off:t("Day Off","休息日")})[status];}
  }
  if(force||state.live)updateClockChanges();
  $("dock-date").textContent=dateText(homeParts,!state.dockCollapsed);
  $("dock-date").title=dateText(homeParts);
  const p=homeParts, selected=clockLabel(p);
  $("ruler-selected").textContent=selected;$("collapsed-time").textContent=selected;
  ruler.setAttribute("aria-valuemin","0");ruler.setAttribute("aria-valuemax","1439");ruler.setAttribute("aria-valuenow",String(p.hour*60+p.minute));ruler.setAttribute("aria-valuetext",dateText(p)+" "+clockLabel(p));
 }
 const liveLabel=$("live-label");
 setText(liveLabel,playTimer?t("Playing","播放中"):state.live?t("● Live","● 实时"):t("Fixed","固定"));
 liveLabel.title=playTimer?t("Advances one step every second","每秒前进一个刻度"):state.live?t("Live time follows the current clock","实时跟随当前时间"):t("Fixed at the selected time","固定在选定时间");
 syncPlaybackButton();
 syncTimeOffset(ms);
 if(!lockedShare&&!state.dockCollapsed)drawRuler(ms);
 if(lockedShare)renderLockedShare();
}
const ruler=$("ruler"), ticks=$("ticks"), scale=()=>state.step<=5?8:state.step<=15?3.2:state.step<=60?1.6:96/state.step;
let tickCache=null;
const dock=ruler.closest(".atlas-dock"),dockPanel=$("dock-panel"),dockToggle=$("dock-toggle");
function renderLockedShare(){
 $("shared-meeting").hidden=false;
 $("shared-notice").querySelector(".en").textContent="Read-Only Shared View · Your settings are unchanged.";
 $("shared-notice").querySelector(".zh").textContent="只读分享视图 · 不会更改你的设置。";
 $("shared-meeting-title").textContent=lockedShare.title||(lockedShare.duration?t("Shared Meeting","共享会议"):t("Shared Time","共享时间"));
 $("shared-meeting-description").textContent=lockedShare.description||"";$("shared-meeting-description").hidden=!lockedShare.description;
 $("shared-meeting-time").textContent=localLabel(lockedShare.instant,state.home)+(lockedShare.duration?" – "+localLabel(lockedShare.instant+lockedShare.duration*M,state.home)+" · "+lockedShare.duration+t(" Mins"," 分钟"):"");
 $("shared-calendar").hidden=!lockedShare.duration;
}
function syncDock(){
 if(lockedShare){dock.inert=true;dock.setAttribute("aria-hidden","true");measureDock();return;}
 dock.classList.toggle("atlas-dock-collapsed",state.dockCollapsed);dockPanel.inert=state.dockCollapsed;dockPanel.setAttribute("aria-hidden",String(state.dockCollapsed));$("collapsed-time").hidden=!state.dockCollapsed;
 dockToggle.setAttribute("aria-expanded",String(!state.dockCollapsed));const label=state.dockCollapsed?t("Expand Time Ruler","展开时间刻度"):t("Collapse Time Ruler","折叠时间刻度");dockToggle.title=label;dockToggle.setAttribute("aria-label",label);
 tickCache=null;measureDock();
}
function measureDock(){document.body.style.setProperty("--atlas-dock-height",Math.ceil(dock.getBoundingClientRect().height)+"px");}
if(typeof ResizeObserver==="function")new ResizeObserver(measureDock).observe(dock);
window.addEventListener("resize",measureDock);
dockToggle.onclick=()=>{finishMotion();lastTap=null;dock.classList.add("atlas-dock-animated");state.dockCollapsed=!state.dockCollapsed;syncDock();persist();update();};
function drawRuler(ms){
 const width=Math.max(1,ruler.clientWidth||600), mid=width/2, pxPerMinute=scale(), minor=state.step<=5?state.step:state.step<=15?5:state.step<=60?15:state.step/4, majorEvery=state.step<=5?15:state.step<=15?30:state.step<=60?60:state.step;
 const baseOffset=E.effective(ms,home(),state.dst)*M;
 const key=[width,state.home,state.dst,state.step,state.format,locale(),baseOffset].join("|");
 if(!tickCache||tickCache.key!==key||Math.abs(ms-tickCache.anchor)/M*pxPerMinute>width*.7){
  const anchor=ms, wall=anchor+baseOffset, span=width*1.4/pxPerMinute*M, group=svg("g");
  const first=Math.floor((wall-span)/(minor*M))*minor*M, last=wall+span;
  ticks.setAttribute("viewBox","0 0 "+width+" 80");
  let previous=E.local(first-baseOffset-minor*M,home(),state.dst);
  for(let w=first;w<=last;w+=minor*M){
   const point=w-baseOffset,x=mid+(point-anchor)/M*pxPerMinute;
   const p=E.local(point,home(),state.dst), major=(p.hour*60+p.minute)%majorEvery===0, hour=state.step>60?major:p.minute===0, midnight=dayDelta(p,previous)!==0;
   previous=p;
   group.append(svg("line",{x1:x,x2:x,y1:midnight?43:hour?43:major?48:59,y2:75,stroke:midnight?"#e97931":"currentColor","stroke-opacity":midnight?1:hour?.9:major?.75:.4,"stroke-width":midnight?2:hour?2:major?1.4:1}));
   if(major||midnight){
    const label=svg("text",{x,y:39,"text-anchor":"middle",fill:"currentColor","font-size":12,class:"atlas-ruler-tick"});
    if(midnight){
     const date=svg("tspan",{fill:"#d66a29",class:"atlas-ruler-date"}),time=svg("tspan",{dx:4});
     date.textContent=zh()?p.month+"/"+p.day:p.day+" "+P.monthName(p.month);
     time.textContent=clockLabel(p);label.append(date,time);
    }else label.textContent=clockLabel(p);
    group.append(label);
   }
  }
  ticks.replaceChildren(group);tickCache={key,anchor,group};
 }
 tickCache.group.setAttribute("transform","translate("+((tickCache.anchor-ms)/M*pxPerMinute)+" 0)");
}
const minInstant=Date.UTC(1899,11,30),maxInstant=Date.UTC(2101,0,2);
const clampTime=ms=>Math.max(minInstant,Math.min(maxInstant,ms));
const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let drag=null, motionFrame=0, dragFrame=0, wheelTimer=0, lastTap=null,playTimer=0;
function cancelMotion(){
 stopPlayback();
 if(motionFrame)cancelAnimationFrame(motionFrame);
 if(dragFrame)cancelAnimationFrame(dragFrame);
 if(wheelTimer)clearTimeout(wheelTimer);
 motionFrame=dragFrame=wheelTimer=0;
 const previous=drag;drag=null;
 if(previous&&ruler.hasPointerCapture?.(previous.id))ruler.releasePointerCapture(previous.id);
}
function previewTime(ms){if(lockedShare)return;state.instant=clampTime(ms);state.live=false;update(false);}
function selectTime(ms,save=true){if(lockedShare||!validInstant(ms))return;cancelMotion();state.instant=ms;state.live=false;if(save)persist();update();}
function snapTime(ms){return clampTime(E.snap(clampTime(ms),home(),state.dst,state.step));}
// v is in elapsed timeline pixels per millisecond, not finger pixels.
function settle(v=0){
 if(lockedShare)return;
 if(motionFrame)cancelAnimationFrame(motionFrame);motionFrame=0;
 const from=instant(), pxPerMinute=scale(), velocity=Math.max(-3,Math.min(3,v));
 const projected=clampTime(from+velocity*230/pxPerMinute*M);
 const target=snapTime(projected), distance=(target-from)/M*pxPerMinute;
 if(reducedMotion()||Math.abs(distance)<.15){selectTime(target);return;}
 // Cubic Hermite: preserve release velocity when it points toward the target,
 // with zero velocity at the final snap. Clamp the tangent for monotonicity.
 const duration=Math.max(180,Math.min(1050,Math.abs(velocity)>.04?3*Math.abs(distance)/Math.abs(velocity):260));
 const tangent=distance*velocity>0?Math.min(3,Math.abs(velocity*duration/distance)):0;
 let start=null;
 const frame=now=>{
  if(start===null)start=now;
  const p=Math.min(1,(now-start)/duration), q=p*p, cubic=q*p;
  const fraction=(3*q-2*cubic)+tangent*(cubic-2*q+p);
  if(p>=1){motionFrame=0;selectTime(target);return;}
  previewTime(from+(target-from)*fraction);
  motionFrame=requestAnimationFrame(frame);
 };
 motionFrame=requestAnimationFrame(frame);
}
function stepBy(n){const ms=instant(),step=state.step*M,off=E.effective(ms,home(),state.dst)*M,wall=(ms+off)/step;const target=n>0?Math.floor(wall)+1:Math.ceil(wall)-1;selectTime(E.snap(target*step-off,home(),state.dst,state.step));}
function recordSample(d,x,ts){
 d.samples.push({x,ts});while(d.samples.length>2&&d.samples[1].ts<ts-100)d.samples.shift();
}
function moveDrag(d,x,ts){
 recordSample(d,x,ts);
 d.latest=x;
 if(Math.abs(x-d.x)>3){d.moved=true;lastTap=null;}
 if(d.moved&&!dragFrame)dragFrame=requestAnimationFrame(()=>{
  dragFrame=0;if(drag===d)previewTime(d.ms-(d.latest-d.x)/scale()*M);
 });
}
ruler.addEventListener("pointerdown",ev=>{
 if(lockedShare||ev.button!==0||ev.isPrimary===false)return;
 // A new primary press supersedes a gesture whose final event never arrived.
 ev.preventDefault();cancelMotion();
 drag={id:ev.pointerId,x:ev.clientX,latest:ev.clientX,ms:instant(),moved:false,samples:[{x:ev.clientX,ts:ev.timeStamp}]};
 try{ruler.setPointerCapture(ev.pointerId)}catch{/* Window listeners also handle uncaptured drags. */}
});
window.addEventListener("pointermove",ev=>{
 if(!drag||ev.pointerId!==drag.id)return;
 if(ev.pointerType==="mouse"&&!(ev.buttons&1)){endDrag(ev,true);return;}
 const coalesced=ev.getCoalescedEvents?.()||[];
 for(const e of coalesced)moveDrag(drag,e.clientX,e.timeStamp);
 moveDrag(drag,ev.clientX,ev.timeStamp);
},true);
function endDrag(ev,cancel){
 if(!drag||ev.pointerId!==drag.id)return;
 const d=drag;drag=null;
 if(dragFrame)cancelAnimationFrame(dragFrame);dragFrame=0;
 if(!cancel&&Math.abs(ev.clientX-d.x)>3){d.moved=true;d.latest=ev.clientX;}
 if(!d.moved){
  if(cancel){lastTap=null;if(!state.live)settle();return;}
  if(lastTap&&ev.timeStamp-lastTap.ts<=320&&Math.hypot(ev.clientX-lastTap.x,ev.clientY-lastTap.y)<=24&&lastTap.type===ev.pointerType){lastTap=null;goNow();return;}
  lastTap={ts:ev.timeStamp,x:ev.clientX,y:ev.clientY,type:ev.pointerType};
  const rect=ruler.getBoundingClientRect();
  previewTime(d.ms+(ev.clientX-rect.left-rect.width/2)/scale()*M);settle();return;
 }
 lastTap=null;previewTime(d.ms-(d.latest-d.x)/scale()*M);
 const last=d.samples[d.samples.length-1], first=d.samples.find(s=>s.ts>=ev.timeStamp-100)||last;
 const age=ev.timeStamp-last.ts, dt=last.ts-first.ts;
 const v=!cancel&&age<80&&dt>=8?-(last.x-first.x)/dt:0;
 settle(v);
}
window.addEventListener("pointerup",ev=>endDrag(ev,false),true);
window.addEventListener("pointercancel",ev=>endDrag(ev,true),true);
ruler.addEventListener("lostpointercapture",ev=>endDrag(ev,true));
window.addEventListener("blur",finishMotion);
ruler.addEventListener("keydown",ev=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","PageUp","PageDown","Home"].includes(ev.key)){ev.preventDefault();if(ev.key==="Home")goNow();else if(ev.key==="PageUp"||ev.key==="PageDown")selectTime(E.shiftDay(instant(),home(),state.dst,ev.key==="PageUp"?-1:1));else stepBy(ev.key==="ArrowLeft"||ev.key==="ArrowDown"?-1:1);}});
ruler.addEventListener("wheel",ev=>{
 if(lockedShare||drag||(!ev.shiftKey&&Math.abs(ev.deltaX)<=Math.abs(ev.deltaY)))return;
 ev.preventDefault();cancelMotion();
 const delta=(ev.deltaX||ev.deltaY)*(ev.deltaMode===1?16:ev.deltaMode===2?ruler.clientWidth:1);
 previewTime(instant()+delta/scale()*M);
 wheelTimer=setTimeout(()=>{wheelTimer=0;settle()},110);
},{passive:false});
function finishMotion(){
 stopPlayback();
 if(drag||motionFrame||dragFrame||wheelTimer){
  const target=state.live?instant():snapTime(instant());
  cancelMotion();if(!state.live){state.instant=target;persist();update();}
 }
}
function syncPlaybackButton(){
 const b=$("play-time"),playing=!!playTimer,label=playing?t("Pause Time Playback","暂停时间播放"):t("Play Time","播放时间");
 if(b.getAttribute("aria-pressed")!==String(playing))b.setAttribute("aria-pressed",String(playing));
 if(b.title!==label){b.title=label;b.setAttribute("aria-label",label);}b.disabled=!!lockedShare;
 cardGrid.classList.toggle("atlas-playing",playing);
 // SVG icon visibility follows aria-pressed in CSS.
}
function stopPlayback(){
 if(!playTimer)return;
 cancelAnimationFrame(playTimer);playTimer=0;persist();syncPlaybackButton();
 const label=$("live-label");label.textContent=t("Fixed","固定");label.title=t("Fixed at the selected time","固定在选定时间");
}
function togglePlayback(){
 if(lockedShare||document.hidden)return;
 if(playTimer){stopPlayback();update();return;}
 finishMotion();cancelMotion();
 state.instant=instant();state.live=false;
 // Continuous elapsed-time playback uses the same preview path as a
 // finger drag. A full wall-clock second advances one selected step.
 let previous=performance.now(),position=state.instant;
 const frame=now=>{
  if(!playTimer)return;
  if(document.hidden||lockedShare){stopPlayback();return;}
  const elapsed=Math.max(0,now-previous);previous=now;
  position+=elapsed*state.step*M/1000;
  if(position>=maxInstant){previewTime(maxInstant);stopPlayback();update();return;}
  previewTime(Math.round(position));
  playTimer=requestAnimationFrame(frame);
 };
 playTimer=requestAnimationFrame(frame);
 persist();update();
}
$("play-time").onclick=togglePlayback;
function goNow(){if(lockedShare)return;lastTap=null;cancelMotion();state.live=true;state.instant=Date.now();persist();update();}
$("now").onclick=goNow;$("prev-step").onclick=()=>stepBy(-1);$("next-step").onclick=()=>stepBy(1);$("prev-day").onclick=()=>selectTime(E.shiftDay(instant(),home(),state.dst,-1));$("next-day").onclick=()=>selectTime(E.shiftDay(instant(),home(),state.dst,1));$("dock-date").onclick=()=>openDate(home());
function localizeOptions(){$("step").setAttribute("aria-label",t("Ruler Step","刻度步长"));for(const option of document.querySelectorAll("#settings-dialog option[data-en], #step option[data-en], #share-kind option[data-en]"))option.textContent=zh()?option.dataset.zh:option.dataset.en;}
function syncTypography(){
 const mode=P.typography(state.typography);document.documentElement.dataset.atlasTypography=mode;
 for(const radio of $("typography-options").querySelectorAll('input[name="atlas-typography"]'))radio.checked=radio.value===mode;
}
function syncSettings(){
 syncTypography();
 syncCompactView();syncDock();localizeOptions();syncGroups();syncSky();$("show-work").checked=state.showWork;$("show-solar").checked=state.showSolar;$("show-phase").checked=state.showPhase;$("show-dst").checked=state.showDst;$("animate-sky").checked=state.animateSky; $("step").value=String(state.step);$("hour-format").value=String(state.format);$("dst").checked=state.dst;$("offset-mode").value=state.offsetMode;
}
function openSettings(){if(lockedShare)return;finishMotion();syncSettings();for(const section of $("settings-dialog").querySelectorAll(".atlas-settings-fold"))section.open=false;openDialog("settings-dialog");
}
$("sky-show-phase").onchange=()=>{state.showPhase=$("sky-show-phase").checked;$("show-phase").checked=state.showPhase;syncSky();persist();update();};
$("sky-show-solar").onchange=()=>{state.showSolar=$("sky-show-solar").checked;$("show-solar").checked=state.showSolar;syncSky();persist();update();};
for(const section of $("settings-dialog").querySelectorAll(".atlas-settings-fold"))section.addEventListener("toggle",()=>{
 if(!section.open||!$("settings-dialog").open)return;
 requestAnimationFrame(()=>{
  if(!section.open||!$("settings-dialog").open)return;
  const body=$("settings-dialog").querySelector(".atlas-dialog-body"),b=body.getBoundingClientRect(),s=section.getBoundingClientRect();
  if(s.height>b.height-16)body.scrollTop+=s.top-b.top-8;
  else if(s.bottom>b.bottom-8)body.scrollTop+=s.bottom-b.bottom+8;
  else if(s.top<b.top+8)body.scrollTop+=s.top-b.top-8;
 });
});
$("settings").onclick=openSettings;$("settings-close").onclick=()=>$("settings-dialog").close();
for(const [id,prop,read] of [["step","step",el=>+el.value],["hour-format","format",el=>+el.value],["dst","dst",el=>el.checked],["offset-mode","offsetMode",el=>el.value],["show-work","showWork",el=>el.checked],["show-solar","showSolar",el=>el.checked],["show-phase","showPhase",el=>el.checked],["show-dst","showDst",el=>el.checked],["animate-sky","animateSky",el=>el.checked]])$(id).onchange=()=>{state[prop]=read($(id));syncSky();persist();update();};

$("typography-options").addEventListener("change",event=>{
 const input=event.target;if(input.name!=="atlas-typography"||!input.checked||!P.typographyModes.includes(input.value))return;
 state.typography=input.value;syncTypography();persist();update();
 // Re-measure after the selected local font has finished loading.
 if(document.fonts?.ready)document.fonts.ready.then(()=>{measureDock();update();});
});
let pendingBackup=null;
const backupStatus=$("backup-status");
$("backup-export").onclick=()=>{
 try{
  G.syncGroup(state);const data={app:"TimeAtlas",schemaVersion:2,groups:state.groups,activeGroup:state.activeGroup};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="TimeAtlas-settings-"+new Date().toISOString().slice(0,10)+".json";document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  backupStatus.textContent=t("Settings export requested.","已发起设置文件导出。");
 }catch{backupStatus.textContent=t("Could not export settings.","无法导出设置。");}
};
$("backup-import").disabled=sharedView;
$("backup-import").onclick=()=>{if(sharedView)return;$("backup-file").value="";$("backup-file").click();};
$("backup-file").onchange=async()=>{
 const file=$("backup-file").files?.[0];if(!file)return;
 pendingBackup=null;backupStatus.textContent="";
 try{
  if(file.size>8*1024*1024)throw new Error("size");
  const raw=JSON.parse(await file.text()),has=id=>byId.has(id);
  if(raw?.app!=="TimeAtlas"||raw.schemaVersion!==2)throw Error("schema");
  const validated=G.validateGroups(raw,has);
  pendingBackup=validated;
  $("backup-summary").textContent=t("Groups: ","分组：")+validated.groups.length+t(" · Active: "," · 当前：")+validated.groups.find(g=>g.id===validated.activeGroup).name;
  openDialog("backup-dialog");
 }catch{backupStatus.textContent=t("Invalid or unsupported TimeAtlas backup. Existing settings were not changed.","无效或不受支持的 TimeAtlas 备份，现有设置未改变。");}
};
$("backup-cancel").onclick=()=>$("backup-dialog").close();
$("backup-dialog").addEventListener("close",()=>{pendingBackup=null;});
$("backup-confirm").onclick=()=>{
 if(!pendingBackup||sharedView)return;
 finishMotion();
 const next={...state,...pendingBackup};G.applyGroup(next,next.activeGroup);
 try{localStorage.setItem(key,JSON.stringify(next));}
 catch{backupStatus.textContent=t("Browser storage is unavailable. Settings were not restored.","浏览器存储不可用，设置未恢复。");$("backup-dialog").close();return;}
 autoLocationSerial++;pendingLocationReview=null;localPoint=null;Object.assign(state,next);storageFailed=false;showStorage();syncSettings();renderCards();update();$("backup-dialog").close();refreshHomeLocation();
 backupStatus.textContent=t("Settings restored.","设置已恢复。");
};
let meetingGeneration=0,meetingChoices=[],meetingPreviewFrame=0,meetingPreviewCache=new Map(),meetingTrackCache=new Map(),meetingSliderBounds=null;
function addResultText(parent,tag,content){const el=document.createElement(tag);el.textContent=content;parent.append(el);return el;}
function meetingButton(parent,label,action){const b=document.createElement("button");b.type="button";b.className="atlas-btn";b.textContent=label;b.onclick=action;parent.append(b);return b;}
function refreshMeetingChoices(preferred=null){
 const p=E.parseInput($("meeting-date").value);
 meetingChoices=p?E.fromWall(p,home(),state.dst):[];
 const select=$("meeting-overlap"),prior=preferred??Number(select.value);
 select.replaceChildren();
 for(const ms of meetingChoices){const o=document.createElement("option");o.value=String(ms);o.textContent="UTC"+E.offsetLabel(E.effective(ms,home(),state.dst));select.append(o);}
 if(meetingChoices.includes(prior))select.value=String(prior);
 $("meeting-overlap-field").hidden=meetingChoices.length<2;
}
const meetingDuration=()=>Number($("meeting-duration").querySelector('input:checked')?.value);
const meetingMeta=()=>Q.meetingMetadata({title:$("meeting-name").value,description:$("meeting-description").value});
function syncMeetingMeta(){for(const id of ["meeting-name","meeting-description"]){const el=$(id);const v=Q.singleLine(el.value).slice(0,el.maxLength);if(el.value!==v)el.value=v;$(id+"-count").textContent=v.length+" / "+el.maxLength;}}
for(const id of ["meeting-name","meeting-description"])$(id).addEventListener("input",syncMeetingMeta);
const meetingAligned=()=> $("meeting-align").checked;
const meetingIds=()=>Array.from($("meeting-cities").querySelectorAll("input:checked"),b=>b.value);
function meetingTarget(){return meetingChoices.length===1?meetingChoices[0]:Number($("meeting-overlap").value);}
function cancelMeetingPreview(){if(meetingPreviewFrame)cancelAnimationFrame(meetingPreviewFrame);meetingPreviewFrame=0;}
function queueMeetingPreview(){
 cancelMeetingPreview();
 meetingPreviewFrame=requestAnimationFrame(()=>{meetingPreviewFrame=0;if($("meeting-dialog").open)renderPreferredPreview();});
}
function invalidateMeeting(){
 meetingGeneration++;$("meeting-results").replaceChildren();$("meeting-status").textContent="";$("meeting-run").disabled=false;
 queueMeetingPreview();
}
function syncQuickButtons(){
 const target=meetingTarget(),valid=meetingChoices.includes(target),now=Date.now();
 // Restrict the native picker by local date, not wall-clock minute: a fall-back
 // transition may repeat an earlier clock time that is actually in the future.
 // The shared UTC guard enforces the exact minute for every selection.
 const minDate=G.dateKey(E.local(Q.earliest(now),home(),state.dst))+"T00:00";
 if($("meeting-date").min!==minDate)$("meeting-date").min=minDate;
 for(const button of $("meeting-quick").querySelectorAll("[data-minutes]")){
  button.disabled=!valid||Q.quickStart(target,Number(button.dataset.minutes),home(),state.dst,meetingDuration(),meetingAligned(),now)===null;
 }
}
function syncMeetingSlider(target,recenter=false){
 const slider=$("meeting-slider");
 if(!meetingChoices.includes(target)){
  meetingSliderBounds=null;slider.disabled=true;$("meeting-slider-value").textContent="—";syncQuickButtons();return;
 }
 if(recenter||!meetingSliderBounds)meetingSliderBounds=Q.centeredBounds(target,120);
 const local=E.local(target,home(),state.dst),anchor=meetingSliderBounds.anchor;
 slider.min="-720";slider.max="720";slider.value=String(Math.round((target-anchor)/M));slider.disabled=false;
 $("meeting-slider-value").textContent=clockLabel(local)+(G.dateKey(local)!==G.dateKey(E.local(anchor,home(),state.dst))?" · "+dateText(local,true):"");
 slider.setAttribute("aria-valuetext",localLabel(target,state.home));
 syncQuickButtons();
}
function setMeetingStart(target,{recenter=false,within=false,exact=false}={}){
 if(!Number.isFinite(target)||!meetingChoices.length&&!recenter)return false;
 const current=meetingTarget(),window=meetingSliderBounds,now=Date.now(),duration=meetingDuration();
 let min=within&&window?window.anchor-720*M:-Infinity,max=within&&window?window.anchor+720*M:Infinity;
 if(exact){
  if(!Q.isFuture(target,now)||meetingAligned()&&!Q.alignedStart(target,home(),state.dst,duration)){syncMeetingSlider(current);return false;}
 }else{
  target=Q.normalizeStart(target,home(),state.dst,duration,meetingAligned(),now,min,max);
  // If a long-open dialog has outlived the entire slider window, advance
  // to a valid start and establish a new window instead of retaining the past.
  if(target===null&&within&&window){
   target=Q.normalizeStart(Q.earliest(now),home(),state.dst,duration,meetingAligned(),now);
   recenter=true;
  }
  if(target===null){syncMeetingSlider(current);return false;}
 }
 const value=E.inputValue(E.local(target,home(),state.dst));
 if(!E.parseInput(value)||value>"2100-12-30T23:59"){syncMeetingSlider(current);return false;}
 $("meeting-date").value=value;refreshMeetingChoices(target);
 const outside=window&&Math.abs(target-window.anchor)>720*M;
 syncMeetingSlider(target,recenter||outside);invalidateMeeting();return true;
}
function applyMeetingDate(){
 refreshMeetingChoices();const target=meetingTarget();
 if(meetingChoices.includes(target)){const adjusted=!Q.isFuture(target,Date.now());if(setMeetingStart(target,{recenter:true})&&adjusted)$("meeting-status").textContent=t("Start time adjusted to maintain at least 30 minutes' notice.","开始时间已调整，确保至少提前30分钟。");}
 else{syncMeetingSlider(target,true);invalidateMeeting();}
}
$("meeting-date").onchange=applyMeetingDate;
$("meeting-date").addEventListener("blur",()=>{if($("meeting-dialog").open)applyMeetingDate();});
$("meeting-overlap").onchange=()=>setMeetingStart(meetingTarget(),{recenter:true});
$("meeting-duration").onchange=()=>{
 const target=meetingTarget();if(!meetingChoices.includes(target)||!setMeetingStart(target))invalidateMeeting();
};
$("meeting-align").onchange=()=>{
 const target=meetingTarget();if(!meetingChoices.includes(target)||!setMeetingStart(target,{recenter:true}))invalidateMeeting();
};
$("meeting-cities").onchange=invalidateMeeting;
$("meeting-slider").oninput=()=>{
 if(!meetingSliderBounds)return;
 setMeetingStart(meetingSliderBounds.anchor+Number($("meeting-slider").value)*M,{within:true});
};
for(const button of $("meeting-quick").querySelectorAll("[data-minutes]"))button.onclick=()=>{
 const target=meetingTarget(),delta=Number(button.dataset.minutes);
 if(!meetingChoices.includes(target))return;
 const next=Q.quickStart(target,delta,home(),state.dst,meetingDuration(),meetingAligned(),Date.now());
 if(next!==null)setMeetingStart(next,{exact:true});else syncQuickButtons();
};

// Capture on the persistent preview container, not the SVG that is rebuilt on
// every slider update. Preserve vertical touch scrolling until horizontal intent.
const meetingDragHost=$("meeting-preview");
let meetingDrag=null;
function moveMeetingGraph(event){
 const d=meetingDrag;
 if(!d||event.pointerId!==d.id)return;
 const dx=event.clientX-d.x,dy=event.clientY-d.y;
 if(!d.active){
  if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){finishMeetingGraph(event);return;}
  if(Math.abs(dx)<5)return;
  d.active=true;
 }
 const target=d.target+Math.round(dx/d.width*d.minutes)*M;
 if(target!==d.last){d.last=target;setMeetingStart(target,{within:true});}
 if(event.cancelable)event.preventDefault();
}
function finishMeetingGraph(event){
 if(!meetingDrag||event.pointerId!==meetingDrag.id)return;
 const id=meetingDrag.id;meetingDrag=null;
 if(meetingDragHost.hasPointerCapture(id))meetingDragHost.releasePointerCapture(id);
}
meetingDragHost.addEventListener("pointerdown",event=>{
 const track=event.target.closest(".atlas-meeting-drag-region");
 if(!track||!event.isPrimary||event.button!==0||!meetingSliderBounds)return;
 const rect=track.querySelector(".atlas-meeting-axis").getBoundingClientRect(),target=meetingTarget();
 if(!rect.width||!meetingChoices.includes(target))return;
 meetingDrag={id:event.pointerId,x:event.clientX,y:event.clientY,width:rect.width*338/340,minutes:1440+meetingDuration(),target,last:target,active:false};
 meetingDragHost.setPointerCapture(event.pointerId);
});
meetingDragHost.addEventListener("pointermove",moveMeetingGraph);
for(const type of ["pointerup","pointercancel","lostpointercapture"])meetingDragHost.addEventListener(type,finishMeetingGraph);

function updatePreferredAvailability(){
 const card=$("meeting-preview").querySelector("[data-meeting-start]");
 if(!card)return;
 const valid=Q.isFuture(Number(card.dataset.meetingStart),Date.now());
 for(const b of card.querySelectorAll("button"))b.disabled=!valid;
 $("meeting-preview-status").textContent=valid?"":t("This time has passed or starts in less than 30 minutes. Adjust it or request alternatives.","此时间已过去或不足30分钟，请调整时间或查看建议方案。");
}
function renderPreferredPreview(){
 const target=meetingTarget(),duration=meetingDuration(),ids=meetingIds(),result=$("meeting-preview");
 result.replaceChildren();$("meeting-preview-status").textContent="";
 if(!meetingChoices.includes(target)||![15,30,60,120].includes(duration)||!meetingSliderBounds){
  $("meeting-preview-status").textContent=t("Choose a valid local date and time.","请选择有效的当地日期和时间。");return;
 }
 try{
  const b=meetingSliderBounds;
  if(meetingTrackCache.size>Math.max(64,ids.length*3))meetingTrackCache.clear();
  if(meetingPreviewCache.size>Math.max(64,ids.length*6))meetingPreviewCache.clear();
  const tracks=ids.map(id=>{
   const k=id+"|"+b.start+"|"+b.end;
   let track=meetingTrackCache.get(k);
   if(!track){track=Q.timeline(b,byId.get(id),G.profile(state,id),state.dst);meetingTrackCache.set(k,track);}
   return track;
  });
  const s=Q.scoreSlot(b,tracks,target,duration);
  if(s)renderMeetingSlot(result,s,ids,duration,t("Preferred Time","期望时间"),true,meetingPreviewCache);
  updatePreferredAvailability();
 }catch{$("meeting-preview-status").textContent=t("Unable to preview this time.","无法预览此时间。");}
}
$("meeting-open").onclick=()=>{
 if(lockedShare)return;
 finishMotion();meetingGeneration++;cancelMeetingPreview();
 meetingPreviewCache=new Map();meetingTrackCache=new Map();meetingSliderBounds=null;
 const now=Date.now(),requested=Math.max(Math.ceil(instant()/M)*M,Q.earliest(now));
 $("meeting-duration").querySelector('input[value="30"]').checked=true;$("meeting-align").checked=true;
 $("meeting-name").value="";$("meeting-description").value="";syncMeetingMeta();
 const target=Q.normalizeStart(requested,home(),state.dst,30,true,now)??requested;
 $("meeting-date").value=E.inputValue(E.local(target,home(),state.dst));refreshMeetingChoices(target);
 $("meeting-basis").textContent=t("Choose a time in "+name(home())+". Drag the slider up to 12 hours earlier or later. All meeting starts must be at least 30 minutes from now, even with alignment off. Select Suggest Alternatives to find nearby options.","选择"+name(home())+"的期望时间，向前或向后拖动滑块最多12小时。无论是否对齐，会议开始时间都须距离实际当前时间至少30分钟。点击建议方案查找附近时段。");
 const box=$("meeting-cities");box.replaceChildren();
 for(const id of [state.home,...state.others]){const l=document.createElement("label"),b=document.createElement("input");b.type="checkbox";b.value=id;b.checked=true;b.disabled=id===state.home;l.append(b,document.createTextNode(name(byId.get(id))));box.append(l);}
 $("meeting-results").replaceChildren();$("meeting-preview").replaceChildren();$("meeting-status").textContent="";$("meeting-preview-status").textContent="";$("meeting-run").disabled=false;
 syncMeetingSlider(target);openDialog("meeting-dialog");renderPreferredPreview();
};
$("meeting-close").onclick=()=>$("meeting-dialog").close();
$("meeting-dialog").addEventListener("close",()=>{meetingGeneration++;cancelMeetingPreview();$("meeting-run").disabled=false;meetingPreviewCache.clear();meetingTrackCache.clear();});
// One UTC coordinate system per chart; HTML headings avoid SVG text overflow.
function renderMeetingSummary(card,s,ids){
 const summary=Q.meetingSummary(s),total=ids.length,block=document.createElement("div");block.className="atlas-meeting-summary";
 const head=document.createElement("div");head.className="atlas-meeting-summary-head";
 addResultText(head,"strong",t("Meeting Summary","会议概况"));
 const quality=addResultText(head,"span",summary.rest?t("Rest-time Conflict","休息时间冲突"):summary.contact?t("Partly Outside Work","部分非工作时间"):t("All Within Work","全部处于工作时间"));
 quality.className="atlas-meeting-quality";quality.dataset.quality=summary.rest?"rest":summary.contact?"contact":"work";block.append(head);
 const counts=document.createElement("div");counts.className="atlas-meeting-counts";
 const bar=document.createElement("div");bar.className="atlas-meeting-summary-bar";bar.setAttribute("aria-hidden","true");
 for(const [key,label] of [["work",t("Working","工作中")],["contact",t("Available","可联系")],["rest",t("Rest / Off","休息 / 休息日")]]){
  const item=document.createElement("div");item.className="atlas-meeting-count";item.dataset.status=key;
  addResultText(item,"strong",String(summary[key]));addResultText(item,"small",label);counts.append(item);
  if(summary[key]){const segment=document.createElement("span");segment.className="atlas-schedule-"+key;segment.style.flexGrow=String(summary[key]);bar.append(segment);}
 }
 block.append(counts,bar);
 addResultText(block,"p",t(summary.work+"/"+total+" cities working throughout.",summary.work+"/"+total+" 个城市全程处于工作时间。"));
 card.append(block);
}
function meetingGraphic(parent,s,ids,cache,anchor=s.start,preferred=false){
 const figure=document.createElement("figure");figure.className="atlas-meeting-graphic";
 const region=document.createElement("div");region.className="atlas-meeting-timelines";
 if(preferred)region.classList.add("atlas-meeting-drag-region");
 figure.append(region);
 const labels={work:t("Work","工作"),contact:t("Available","可联系"),rest:t("Rest","休息"),off:t("Day Off","休息日"),meeting:t("Meeting","会议")};
 const basis=Q.centeredGraphicBounds(anchor,Math.round((s.end-s.start)/M));
 const start=basis.start,end=basis.end,L=1,R=339,x=at=>L+(at-start)/(end-start)*(R-L);
 const homeStart=E.local(start,home(),state.dst),homeEnd=E.local(end,home(),state.dst);
 // Civil-time ticks, resolved through the same DST-aware wall-clock engine.
 const civilTicks=(city,hours)=>{
  const first=E.local(start,city,state.dst),last=E.local(end,city,state.dst);
  const from=E.utc({year:first.year,month:first.month,day:first.day})-E.DAY;
  const until=E.utc({year:last.year,month:last.month,day:last.day})+E.DAY;
  const ticks=new Set();
  for(let day=from;day<=until;day+=E.DAY){
   for(const hour of hours){
    const wall=E.parts(day+hour*60*M,"UTC");
    for(const at of E.fromWall(wall,city,state.dst))if(at>=start&&at<=end)ticks.add(at);
   }
  }
  return [...ticks].sort((a,b)=>a-b);
 };
 const ticks=civilTicks(home(),[0,6,12,18]);
 const midnightTicks=city=>civilTicks(city,[0]);
 const clock=p=>pad(p.hour)+":"+pad(p.minute);
 const localRange=(a,b)=>clockLabel(a)+" – "+clockLabel(b);
 const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 const weekdays=zh()?["周日","周一","周二","周三","周四","周五","周六"]:["Su","Mo","Tu","We","Th","Fr","Sa"];
 const dateTag=(a,b)=>{
  const weekday=weekdays[new Date(E.utc(a)).getUTCDay()],crossYear=a.year!==b.year,crossMonth=crossYear||a.month!==b.month,crossDay=G.dateKey(a)!==G.dateKey(b);
  const first=zh()?(crossYear?a.year+"年":"")+a.month+"月"+a.day: (crossYear?a.year+" ":"")+months[a.month-1]+a.day;
  if(!crossDay)return weekday+" "+first+(zh()?"日":"");
  const last=zh()?(crossYear?b.year+"年":"")+(crossMonth?b.month+"月":"")+b.day+"日":(crossYear?b.year+" ":"")+(crossMonth?months[b.month-1]:"")+b.day;
  return weekday+" "+first+" → "+last;
 };
 // Retain the complete axis date range as a tooltip, not an extra visible row.
 figure.title=name(home())+" · "+dateText(homeStart,true)+(G.dateKey(homeStart)!==G.dateKey(homeEnd)?" – "+dateText(homeEnd,true):"")+(state.dst?"":" · "+t("DST Off","夏令时关闭"));
 const axis=svg("svg",{viewBox:"0 0 340 18",class:"atlas-meeting-axis","aria-hidden":"true"});
 for(const at of ticks){
  const part=E.local(at,home(),state.dst);
  const display=clock(part);
  const label=svg("text",{x:x(at),y:12,"text-anchor":x(at)<16?"start":x(at)>324?"end":"middle",class:"atlas-schedule-label"});label.textContent=display;axis.append(label);
 }
 region.append(axis);
 const rowRuns=ids.map(id=>{
  const k=id+"|"+start+"|"+end;let runs=cache.get(k);
  if(!runs){runs=Q.scheduleRuns(start,end,byId.get(id),G.profile(state,id),state.dst);cache.set(k,runs);}
  return runs;
 });
 const aggregate=document.createElement("div");aggregate.className="atlas-meeting-aggregate";
 const aggregateHead=document.createElement("div");aggregateHead.className="atlas-meeting-graph-head";
 addResultText(aggregateHead,"strong",t("Overall Availability","综合可用时间"));
 addResultText(aggregateHead,"span",t("All "+ids.length+" Cities","全部 "+ids.length+" 个城市"));
 aggregate.append(aggregateHead);
 const aggregateGraph=svg("svg",{viewBox:"0 0 340 34",role:"img","aria-label":t("Proportion of cities working, available, resting or on a day off over time","各时间段工作、可联系、休息和休息日的城市比例")});
 const aggregateKey="aggregate|"+start+"|"+end+"|"+ids.join(",");
 let availability=cache.get(aggregateKey);
 if(!availability){availability=Q.availabilityRuns(start,end,rowRuns);cache.set(aggregateKey,availability);}
 for(const run of availability){
  let y=5;
  for(const code of ["work","contact","rest","off"]){
   const height=24*run[code]/ids.length;if(!height)continue;
   const rect=svg("rect",{x:x(run.start),y,width:x(run.end)-x(run.start),height,class:"atlas-schedule-"+code});
   const tip=svg("title");tip.textContent=clock(E.local(run.start,home(),state.dst))+" – "+clock(E.local(run.end,home(),state.dst))+" · "+run[code]+"/"+ids.length+" "+labels[code];rect.append(tip);aggregateGraph.append(rect);y+=height;
  }
 }
 for(const at of ticks)aggregateGraph.append(svg("line",{x1:x(at),y1:5,x2:x(at),y2:29,class:"atlas-schedule-grid"}));
 aggregateGraph.append(svg("rect",{x:x(s.start),y:2,width:x(s.end)-x(s.start),height:30,rx:2,class:"atlas-schedule-meeting"}));
 aggregate.append(aggregateGraph);region.append(aggregate);
 for(const [index,id] of ids.entries()){
  const city=byId.get(id),row=document.createElement("div");row.className="atlas-meeting-graph-row";
  const head=document.createElement("div");head.className="atlas-meeting-graph-head";
  const local=at=>E.local(at,city,state.dst),from=local(s.start),to=local(s.end);
  const identity=document.createElement("div"),title=document.createElement("strong"),range=document.createElement("span");
  identity.className="atlas-meeting-city-label";title.textContent=name(city);identity.append(title);
  const details=document.createElement("div"),tag=document.createElement("small");
  details.className="atlas-meeting-local-details";tag.className="atlas-meeting-date-tag";
  tag.textContent=dateTag(from,to);
  range.className="atlas-meeting-local-range";range.textContent=localRange(from,to);
  range.title=localLabel(s.start,id)+" – "+localLabel(s.end,id);tag.title=range.title;
  details.append(tag,range);head.append(identity,details);row.append(head);
  const graph=svg("svg",{viewBox:"0 0 340 26",role:"img","aria-label":name(city)+": "+range.title});
  for(const run of rowRuns[index]){
   const rect=svg("rect",{x:x(run.start),y:5,width:x(run.end)-x(run.start),height:16,class:"atlas-schedule-"+run.code});
   const tip=svg("title");tip.textContent=labels[run.code]+": "+dateText(local(run.start),true)+" "+clock(local(run.start))+" – "+dateText(local(run.end),true)+" "+clock(local(run.end));
   rect.append(tip);graph.append(rect);
  }
  for(const at of ticks)graph.append(svg("line",{x1:x(at),y1:5,x2:x(at),y2:21,class:"atlas-schedule-grid"}));
  // Midnight ticks extend outside the bar only; leave its grid and fill intact.
  for(const at of midnightTicks(city)){
   for(const [y1,y2] of [[3,5],[21,23]])graph.append(svg("line",{x1:x(at),y1,x2:x(at),y2,class:"atlas-schedule-midnight"}));
  }
  const outline=svg("rect",{x:x(s.start),y:2,width:x(s.end)-x(s.start),height:22,rx:2,class:"atlas-schedule-meeting"});
  const tip=svg("title");tip.textContent=labels.meeting+": "+range.title;outline.append(tip);graph.append(outline);
  row.append(graph);region.append(row);
 }
 const legend=document.createElement("div");legend.className="atlas-meeting-legend";
 for(const key of ["work","contact","rest","off","meeting"]){
  const item=document.createElement("span"),swatch=document.createElement("i");swatch.className="atlas-schedule-"+key;item.append(swatch,document.createTextNode(labels[key]));legend.append(item);
 }
 figure.append(legend);
 const note=document.createElement("figcaption");note.textContent=t("Time Axis: "+name(home())+" · Overall bar shows proportions of cities in each status. Each city row shows local meeting time.","时间轴："+name(home())+" · 综合条显示各状态的城市比例，各城市行显示当地会议时间。");figure.append(note);parent.append(figure);
}
function renderMeetingSlot(parent,s,ids,duration,label,preferred=false,graphicCache=new Map()){
 const card=document.createElement("article");card.className="atlas-meeting-slot";if(preferred)card.classList.add("atlas-preferred-slot");
 card.dataset.meetingStart=String(s.start);
 addResultText(card,"h3",label);
 const range=addResultText(card,"p",Q.compactMeetingRange(s.start,s.end,home(),state.dst,state.format,zh()));range.className="atlas-meeting-range";range.title=localLabel(s.start,state.home)+" – "+localLabel(s.end,state.home);
 renderMeetingSummary(card,s,ids);
 meetingGraphic(card,s,ids,graphicCache,preferred&&meetingSliderBounds?meetingSliderBounds.anchor:s.start,preferred);
 for(let i=0;i<ids.length;i++){
  const p=s.per[i],id=ids[i];
  let detail=p.outside?t(" · outside work: "," · 非工作时间：")+p.outside+t(" min"," 分钟"):t(" · working"," · 工作中");
  if(p.before)detail+=t(" · early: "," · 提前：")+p.before+t(" min"," 分钟");
  if(p.after)detail+=t(" · late: "," · 延后：")+p.after+t(" min"," 分钟");
  if(p.hard)detail+=t(" · rest/day off: "," · 休息：")+p.hard+t(" min"," 分钟");
  addResultText(card,"p",name(byId.get(id))+detail);
 }
 const actions=document.createElement("div");actions.className="atlas-settings-buttons";card.append(actions);
 const fresh=action=>()=>{if(!Q.isFuture(s.start,Date.now())){pruneMeetingResults();updatePreferredAvailability();return;}action();};
 meetingButton(actions,t("Select","选中"),fresh(()=>{receivedDuration=duration;selectedMeeting={start:s.start,duration,ids:[...ids],home:state.home,meta:meetingMeta()};selectTime(s.start);$("meeting-dialog").close();}));
 meetingButton(actions,t("Share","分享"),fresh(()=>{const meta=meetingMeta();$("meeting-dialog").close();openShare(s.start,ids,"time",duration,meta);}));
 meetingButton(actions,t("Calendar","日历"),fresh(()=>downloadCalendar(s.start,s.end,ids,meetingMeta())));parent.append(card);
}
function pruneMeetingResults(){
 if(!$("meeting-dialog").open)return;
 const target=meetingTarget(),now=Date.now();
 const dateInput=$("meeting-date"),committed=meetingChoices.includes(target)&&dateInput.value===E.inputValue(E.local(target,home(),state.dst));
 if(committed&&document.activeElement!==dateInput&&!Q.isFuture(target,now)){
  if(setMeetingStart(target,{recenter:!meetingSliderBounds})){
   $("meeting-status").textContent=t("Start time adjusted to maintain at least 30 minutes' notice.","开始时间已调整，确保至少提前30分钟。");
   return;
  }
 }
 syncQuickButtons();updatePreferredAvailability();
 let removed=false;for(const card of $("meeting-results").querySelectorAll("[data-meeting-start]"))if(!Q.isFuture(Number(card.dataset.meetingStart),Date.now())){card.remove();removed=true;}
 if(removed)$("meeting-status").textContent=t("Expired options removed. Review times again for updated recommendations.","已移除不足30分钟的方案，请重新查看方案。");
}
setInterval(pruneMeetingResults,1000);
$("meeting-run").onclick=async()=>{
 refreshMeetingChoices();
 const requested=meetingTarget();
 if(meetingChoices.includes(requested)&&!Q.isFuture(requested,Date.now()))setMeetingStart(requested,{recenter:true});
 const job=++meetingGeneration,duration=meetingDuration(),ids=meetingIds(),result=$("meeting-results"),status=$("meeting-status");
 result.replaceChildren();
 const target=meetingTarget();
 if(![15,30,60,120].includes(duration)||!meetingChoices.includes(target)||!Q.isFuture(target,Date.now())||$("meeting-date").value>"2100-12-30T23:59"){status.textContent=t("Choose a valid local time and duration. Skipped DST times are not valid.","请选择有效当地时间和时长。夏令时跳过的时间无效。");return;}
 $("meeting-run").disabled=true;status.textContent=t("Calculating…","计算中…");
 try{
  await new Promise(resolve=>setTimeout(resolve,0));if(job!==meetingGeneration)return;
  const bounds=Q.nearbyBounds(target,duration,Date.now());
  if(!bounds){status.textContent=t("No future options within six hours. Choose a later preferred time.","前后六小时内没有符合提前30分钟要求的方案，请选择更晚的时间。");return;}
  const tracks=[];
  for(let i=0;i<ids.length;i++){
   if(job!==meetingGeneration)return;
   status.textContent=t("Calculating ","计算中 ")+(i+1)+"/"+ids.length;
   tracks.push(Q.timeline(bounds,byId.get(ids[i]),G.profile(state,ids[i]),state.dst));
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(job!==meetingGeneration)return;
  const ranked=Q.recommend(bounds,tracks,target,duration,Date.now(),meetingAligned()?at=>Q.alignedStart(at,home(),state.dst,duration):null),graphicCache=meetingPreviewCache;
  status.textContent=t("Nearby alternatives starting at least 30 minutes from now.","距离实际当前时间至少30分钟的备选方案。");
  for(const [slots,earlier] of [[ranked.earlier,true],[ranked.later,false]]){
   if(!slots.length)continue;
   addResultText(result,"h3",earlier?t("Earlier Alternatives","较早备选"):t("Later Alternatives","较晚备选")).className="atlas-meeting-section-title";
   for(const s of slots)renderMeetingSlot(result,s,ids,duration,(earlier?t("Earlier By ","提前 "):t("Later By ","延后 "))+Math.abs(s.delta)+t(" Mins"," 分钟"),false,graphicCache);
  }
  if(!ranked.earlier.length&&!ranked.later.length)status.textContent=t("No eligible options. Choose a later preferred time.","没有符合条件的方案，请选择更晚的时间。");
 }catch{if(job===meetingGeneration)status.textContent=t("Unable to calculate this time.","无法计算该时间。");}
 finally{if(job===meetingGeneration)$("meeting-run").disabled=false;}
};
let groupBarOpen=false,renamingGroup=null;
function syncGroupBar(){
 $("group-bar").hidden=!groupBarOpen;
 $("groups-toggle").setAttribute("aria-expanded",String(groupBarOpen));
 const label=groupBarOpen?t("Hide Groups","隐藏分组"):t("Show Groups","显示分组");
 $("groups-toggle").title=label;$("groups-toggle").setAttribute("aria-label",label);
 for(const [id,en,cn] of [["profiles-open","City Details","城市设置"],["meeting-open","Plan Meeting","会议规划"]]){
  $(id).title=t(en,cn);$(id).setAttribute("aria-label",t(en,cn));
 }
}
$("groups-toggle").onclick=()=>{if(lockedShare)return;groupBarOpen=!groupBarOpen;syncGroupBar();};
function syncGroups(){
 const select=$("group-select"),tabs=$("group-tabs");select.replaceChildren();tabs.replaceChildren();
 const quick=state.groups.length<=5;
 select.hidden=quick;tabs.hidden=!quick;tabs.setAttribute("aria-label",t("City Group","城市分组"));
 for(const g of state.groups){
  const o=document.createElement("option");o.value=g.id;o.textContent=g.name;select.append(o);
  if(quick){
   const b=document.createElement("button");b.type="button";b.className="atlas-btn atlas-group-tab";
   b.textContent=g.name;b.title=g.name;b.setAttribute("aria-pressed",String(g.id===state.activeGroup));b.disabled=select.disabled;
   b.onclick=()=>{if(!select.disabled&&!lockedShare)switchGroup(g.id);};tabs.append(b);
  }
 }
 select.value=state.activeGroup;select.setAttribute("aria-label",t("City Group","城市分组"));syncGroupBar();
}
function switchGroup(id){
 if(id===state.activeGroup)return;
 finishMotion();finishCardRemovals();G.syncGroup(state);G.applyGroup(state,id);localPoint=null;if(state.homeMode==="browser"){state.home=browserHomeId(state.home);clean();}persist();syncSettings();renderCards();update();refreshHomeLocation();
}
$("group-select").onchange=()=>switchGroup($("group-select").value);
function groupError(message){$("group-status").textContent=message;}
function groupButton(parent,label,action,{danger=false,disabled=false,primary=false}={}){
 const b=document.createElement("button");b.type="button";b.className="atlas-btn"+(danger?" atlas-danger":"")+(primary?" primary":"");b.textContent=label;b.disabled=disabled;b.onclick=action;parent.append(b);return b;
}
function groupForm(){
 G.syncGroup(state);const list=$("group-list");list.replaceChildren();
 $("group-new").disabled=state.groups.length>=30;
 for(const g of state.groups){
  const active=g.id===state.activeGroup,row=document.createElement("article"),head=document.createElement("div"),actions=document.createElement("div");
  row.className="atlas-group-row";row.classList.toggle("is-active",active);head.className="atlas-group-row-head";actions.className="atlas-group-row-actions";
  if(renamingGroup===g.id){
   const input=document.createElement("input");input.type="text";input.maxLength=60;input.value=g.name;input.setAttribute("aria-label",t("Group Name","分组名称"));head.append(input);
   const save=()=>{const label=input.value.trim();if(!label){groupError(t("Enter a group name.","请输入分组名称。"));return;}g.name=label;renamingGroup=null;persist();syncGroups();groupError("");groupForm();};
   groupButton(actions,t("Save","保存"),save,{primary:true});
   groupButton(actions,t("Cancel","取消"),()=>{renamingGroup=null;groupError("");groupForm();});
   input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();save();}});
  }else{
   const label=document.createElement("div");label.className="atlas-group-row-name";
   const title=document.createElement("strong");title.textContent=g.name;
   const count=document.createElement("small");count.textContent=(1+g.config.others.length)+t(1+g.config.others.length===1?" city":" cities"," 个城市");
   label.append(title,count);head.append(label);
   if(active){const current=document.createElement("span");current.className="atlas-group-current";current.textContent=t("Current","当前");head.append(current);}
   else groupButton(head,t("Switch","切换"),()=>{switchGroup(g.id);renamingGroup=null;groupError("");groupForm();});
   groupButton(actions,t("Rename","重命名"),()=>{renamingGroup=g.id;groupError("");groupForm();list.querySelector("input")?.focus();});
   groupButton(actions,t("Duplicate","复制"),()=>addGroup(g),{disabled:state.groups.length>=30});
   groupButton(actions,t("Delete","删除"),()=>deleteGroup(g),{danger:true,disabled:state.groups.length<2});
  }
  row.append(head,actions);list.append(row);
 }
}
$("group-manage").onclick=()=>{finishMotion();renamingGroup=null;$("group-name").value="";groupError("");groupForm();openDialog("group-dialog");};
$("group-close").onclick=()=>$("group-dialog").close();
function addGroup(source=null){
 if(state.groups.length>=30)return;
 const suffix=t(" copy"," 副本"),label=source?source.name.slice(0,60-suffix.length)+suffix:$("group-name").value.trim();
 if(!label){groupError(t("Enter a group name.","请输入分组名称。"));return;}
 G.syncGroup(state);
 const config=source?G.snapshot(source.config):G.snapshot(state);
 if(!source){config.others=[];config.profiles={};config.showDst=true;config.showSolar=true;config.showPhase=false;config.animateSky=true;}
 const id="g-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);
 state.groups.push({id,name:label,config});switchGroup(id);renamingGroup=null;$("group-name").value="";groupError("");groupForm();
}
$("group-new").onclick=()=>addGroup();
$("group-name").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addGroup();}});
function deleteGroup(g){
 if(state.groups.length<2||!window.confirm(t("Delete group "+g.name+" and its city settings?","删除分组「"+g.name+"」及其城市设置？")))return;
 finishMotion();G.syncGroup(state);
 state.groups=state.groups.filter(item=>item.id!==g.id);
 if(state.activeGroup===g.id){saveLocationAnchor(null);autoLocationSerial++;pendingLocationReview=null;localPoint=null;G.applyGroup(state,state.groups[0].id);if(state.homeMode==="browser"){state.home=browserHomeId(state.home);clean();}refreshHomeLocation();}
 persist();syncSettings();renderCards();update();renamingGroup=null;groupError("");groupForm();
}
const timeField=n=>pad(Math.floor(n/60))+":"+pad(n%60);
function parseMinute(s){return /^\d{2}:\d{2}$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):NaN;}
const lines=s=>s.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
function fillProfile(){
 const pr=G.profile(state,$("profile-city").value);
 $("profile-note").value=pr.note;$("profile-contacts").value=pr.contacts.join("\n");
 for(const [id,n] of [["work-start",pr.start],["work-end",pr.end],["contact-start",pr.contactStart],["contact-end",pr.contactEnd]])$(id).value=timeField(n);
 $("profile-days").replaceChildren();
 for(const day of [1,2,3,4,5,6,0]){const l=document.createElement("label"),b=document.createElement("input");b.type="checkbox";b.value=String(day);b.checked=pr.days.includes(day);l.append(b,document.createTextNode((zh()?["日","一","二","三","四","五","六"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"])[day]));$("profile-days").append(l);}
 $("profile-rest").value=pr.restDates.join("\n");$("profile-status").textContent="";
}
function openProfile(fixedId=null){
 if(lockedShare)return;
 const ids=[state.home,...state.others];if(fixedId!==null&&!ids.includes(fixedId))return;
 finishMotion();const select=$("profile-city");select.replaceChildren();select.disabled=fixedId!==null;
 for(const id of ids){const o=document.createElement("option");o.value=id;o.textContent=name(byId.get(id));select.append(o);}
 if(fixedId!==null)select.value=fixedId;
 fillProfile();openDialog("profile-dialog");
}
$("profiles-open").onclick=()=>openProfile();
$("profile-city").onchange=fillProfile;
$("profile-cancel").onclick=()=>$("profile-dialog").close();
$("profile-save").onclick=()=>{
 try{
  const pr=G.validateProfile({note:$("profile-note").value.trim(),contacts:lines($("profile-contacts").value),start:parseMinute($("work-start").value),end:parseMinute($("work-end").value),contactStart:parseMinute($("contact-start").value),contactEnd:parseMinute($("contact-end").value),days:Array.from($("profile-days").querySelectorAll("input:checked"),b=>+b.value),restDates:[...new Set(lines($("profile-rest").value))]});
  state.profiles[$("profile-city").value]=pr;persist();renderCards();update();$("profile-dialog").close();
 }catch{$("profile-status").textContent=t("Check the time ranges, contact lengths and dates.","请检查时间范围、联系人长度和日期格式。");}
};
const resetInputs=()=>Array.from($("reset-options").querySelectorAll('input[type="checkbox"]'));
function syncReset(){$("reset-confirm").disabled=!resetInputs().some(b=>b.checked);}
$("reset-cities").onclick=()=>{
 for(const b of resetInputs())b.checked=false;
 $("reset-groups-choice").disabled=state.groups.length<2;
 syncReset();openDialog("reset-dialog");
};
$("reset-options").addEventListener("change",syncReset);
$("reset-select-all").onclick=()=>{
 const boxes=resetInputs().filter(b=>b.value!=="groups"&&!b.disabled),all=boxes.every(b=>b.checked);
 for(const b of boxes)b.checked=!all;syncReset();
};
$("reset-cancel").onclick=()=>$("reset-dialog").close();
$("reset-confirm").onclick=()=>{
 const selected=new Set(resetInputs().filter(b=>b.checked&&!b.disabled).map(b=>b.value));
 if(!selected.size)return;
 if(selected.has("groups")&&!window.confirm(t("Permanently delete every other group?","永久删除当前分组以外的所有分组？")))return;
 finishMotion();finishCardRemovals();
 if(selected.has("home")){saveLocationAnchor(null);autoLocationSerial++;pendingLocationReview=null;localPoint=null;}G.resetItems(state,defaults,selected,Date.now());clean();
 if(selected.has("time")){receivedDuration=null;selectedMeeting=null;lastTap=null;}
 persist();syncSettings();renderCards();update();$("reset-dialog").close();
};
const recentCityKey=key+"-recent-cities";
let recentCityIds=[];
try{recentCityIds=Q.recentCities(JSON.parse(localStorage.getItem(recentCityKey)||"[]"),[],id=>byId.has(id));}catch{}
const popularCityIds=["new-york","london","tokyo","shanghai","hong-kong","singapore","paris","dubai","los-angeles","sydney"];
function rememberCities(ids){
 if(sharedView||!ids.length)return;
 recentCityIds=Q.recentCities(recentCityIds,[...ids].reverse(),id=>byId.has(id));
 try{localStorage.setItem(recentCityKey,JSON.stringify(recentCityIds));}catch{}
}
let cityMode="add",cityCategory="cities",draftCities=[],homeDraftMode="browser",homeDraftId=null,homeDraftPoint=null,homeRequest=0;
function distanceKm(a,b){
 const rad=Math.PI/180,h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
function nearbyHomeCities(lat,lon){
 return cities.filter(c=>Number.isFinite(c.lat)&&Number.isFinite(c.lon)).map(c=>({c,km:distanceKm({lat,lon},c)})).sort((a,b)=>a.km-b.km).slice(0,5);
}
const locationAnchorKey=()=>key+"-location-anchor-"+state.activeGroup;
function readLocationAnchor(){try{const a=JSON.parse(localStorage.getItem(locationAnchorKey()));return a?.id===state.home&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&Math.abs(a.lat)<=90&&Math.abs(a.lon)<=180?a:null;}catch{return null;}}
function saveLocationAnchor(p){if(sharedView)return;try{if(p)localStorage.setItem(locationAnchorKey(),JSON.stringify({id:state.home,lat:+p.lat.toFixed(3),lon:+p.lon.toFixed(3)}));else localStorage.removeItem(locationAnchorKey());}catch{}}
let autoLocationSerial=0,pendingLocationReview=null;
function showLocationReview(){
 const review=pendingLocationReview;
 if(!review)return;
 if(state.homeMode!=="location"||state.home!==review.id||state.activeGroup!==review.group){pendingLocationReview=null;return;}
 if(document.querySelector("dialog[open]"))return;
 $("location-review-message").textContent=t("Your location has changed. You are about "+Math.round(review.km)+" km from "+name(home())+". Choose a nearby city or keep your current city.","你的位置已发生变化，距离"+name(home())+"约 "+Math.round(review.km)+" 公里。请选择附近城市，或保留当前城市。");
 openDialog("location-review-dialog");
}
function refreshHomeLocation(){
 const serial=++autoLocationSerial,group=state.activeGroup,id=state.home;
 pendingLocationReview=null;
 if(sharedView||state.homeMode!=="location"||!navigator.geolocation)return;
 navigator.geolocation.getCurrentPosition(({coords})=>{
  if(serial!==autoLocationSerial||state.activeGroup!==group||state.home!==id||state.homeMode!=="location")return;
  const lat=coords.latitude,lon=coords.longitude;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
  localPoint={id,lat,lon,zone:home().zone};
  const anchor=readLocationAnchor(),c=home(),km=distanceKm(localPoint,c),nearby=nearbyHomeCities(lat,lon),outside=!nearby.some(x=>x.c.id===id);
  if(Number.isFinite(km)&&km>100&&(anchor?distanceKm(anchor,localPoint)>50&&(outside||km-distanceKm(anchor,c)>50):outside)){
   pendingLocationReview={id,group,km,point:localPoint};showLocationReview();
  }else if(!anchor)saveLocationAnchor(localPoint);
  renderCards();update();
 },()=>{}, {maximumAge:0,timeout:12000});
}
$("location-keep").onclick=()=>{if(pendingLocationReview)saveLocationAnchor(pendingLocationReview.point);pendingLocationReview=null;$("location-review-dialog").close();};
$("location-reselect").onclick=()=>{
 const review=pendingLocationReview;pendingLocationReview=null;$("location-review-dialog").close();
 if(!review)return;openCity("home");homeDraftMode="location";homeDraftPoint=review.point;homeDraftId=nearbyHomeCities(review.point.lat,review.point.lon).some(x=>x.c.id===state.home)?state.home:null;syncHomePicker();
};
$("location-review-dialog").addEventListener("cancel",e=>{e.preventDefault();$("location-keep").click();});
for(const dialog of document.querySelectorAll("dialog"))dialog.addEventListener("close",()=>{if(pendingLocationReview)queueMicrotask(showLocationReview);});
function syncHomePicker(){
 const isHome=cityMode==="home",manual=!isHome||homeDraftMode==="manual";
 $("home-source").hidden=!isHome;$("home-browser").hidden=!isHome||homeDraftMode!=="browser";$("home-location").hidden=!isHome||homeDraftMode!=="location";$("city-manual").hidden=!manual;
 for(const b of $("home-source").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.source===homeDraftMode));
 const c=byId.get(homeDefault);
 $("home-browser-zone").textContent=browserZone+" · UTC"+E.offsetLabel(E.effective(instant(),c,state.dst));
 $("home-browser-city").textContent=name(byId.get(browserHomeId(homeDraftId)));
 const browserList=$("home-browser-cities");browserList.replaceChildren();
 const matches=cities.filter(city=>E.canonical(city.zone)===canon);
 for(const city of matches.length?matches:[c]){
  const b=document.createElement("button"),label=document.createElement("span"),info=document.createElement("small"),check=document.createElement("span");
  b.type="button";b.className="atlas-btn city-option";b.setAttribute("aria-pressed",String(city.id===homeDraftId));b.classList.toggle("city-selected",city.id===homeDraftId);
  label.textContent=name(city);info.textContent="UTC"+E.offsetLabel(E.effective(instant(),city,state.dst));check.className="atlas-city-check";check.textContent="✓";check.hidden=city.id!==homeDraftId;check.setAttribute("aria-hidden","true");b.append(label,info,check);b.onclick=()=>{homeDraftId=city.id;syncHomePicker();};browserList.append(b);
 }
 $("home-location-result").textContent=homeDraftPoint?t("Latitude: ","纬度：")+homeDraftPoint.lat.toFixed(5)+" · "+t("Longitude: ","经度：")+homeDraftPoint.lon.toFixed(5):"";
 const list=$("home-nearby");list.replaceChildren();list.hidden=!homeDraftPoint;$("home-nearby-title").hidden=!homeDraftPoint;
 if(homeDraftPoint)for(const {c,km} of nearbyHomeCities(homeDraftPoint.lat,homeDraftPoint.lon)){
  const b=document.createElement("button"),label=document.createElement("span"),info=document.createElement("small"),check=document.createElement("span");
  b.type="button";b.className="atlas-btn city-option";b.setAttribute("aria-pressed",String(c.id===homeDraftId));b.classList.toggle("city-selected",c.id===homeDraftId);
  label.textContent=name(c);info.textContent=(km<10?km.toFixed(1):Math.round(km))+" km · UTC"+E.offsetLabel(E.effective(instant(),c,state.dst));check.className="atlas-city-check";check.textContent="✓";check.hidden=c.id!==homeDraftId;check.setAttribute("aria-hidden","true");
  b.append(label,info,check);b.onclick=()=>{homeDraftId=c.id;homeDraftPoint={...homeDraftPoint,id:c.id,zone:c.zone};syncHomePicker();};list.append(b);
 }
 $("city-save").disabled=isHome&&homeDraftMode==="location"&&(!homeDraftPoint||!homeDraftId);
}
$("home-source").onclick=e=>{
 const b=e.target.closest("button[data-source]");if(!b)return;
 homeRequest++;$("home-locate").disabled=false;homeDraftMode=b.dataset.source;homeDraftId=homeDraftMode==="browser"?browserHomeId(state.home):homeDraftMode==="manual"?state.home:null;homeDraftPoint=null;
 syncHomePicker();if(homeDraftMode==="manual")renderCities();
};
$("home-locate").onclick=()=>{
 const serial=++homeRequest,b=$("home-locate");
 const fail=()=>{if(serial!==homeRequest)return;b.disabled=false;$("home-location-result").textContent=t("Location unavailable. Your home clock is unchanged.","无法获取定位，当前时钟保持不变。");};
 if(!navigator.geolocation)return fail();b.disabled=true;homeDraftId=null;homeDraftPoint=null;syncHomePicker();
 navigator.geolocation.getCurrentPosition(({coords})=>{
  if(serial!==homeRequest||!$("city-dialog").open||homeDraftMode!=="location")return;
  const lat=coords.latitude,lon=coords.longitude;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return fail();
  if(!nearbyHomeCities(lat,lon).length)return fail();
  homeDraftId=null;homeDraftPoint={lat,lon};b.disabled=false;syncHomePicker();
 },fail,{maximumAge:60000,timeout:12000});
};
function syncCityCategory(){for(const b of $("city-category").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.category===cityCategory));}
function openCity(mode){
 if(lockedShare)return;
 finishMotion();cityMode=mode;draftCities=[...state.others];cityCategory=mode==="home"?(home().type==="zone"?"zones":home().type==="fixed"?"utc":"cities"):"cities";syncCityCategory();
 $("city-title").textContent=mode==="home"?t("Choose Home Clock","选择当前时钟"):t("Add Clocks","添加时钟");
 homeRequest++;$("home-locate").disabled=false;homeDraftMode=state.homeMode;homeDraftId=homeDraftMode==="browser"?browserHomeId(state.home):state.home;homeDraftPoint=homeDraftMode==="location"&&localPoint?.id===state.home?localPoint:null;$("city-save").hidden=false;syncHomePicker();$("city-search").value="";$("city-results").scrollTop=0;renderCities();openDialog("city-dialog");
}
function renderCities(){
 const query=$("city-search").value.trim().toLowerCase(),list=$("city-results"),ms=instant(),scroll=list.scrollTop;list.replaceChildren();
 const cityList=cityMode==="home"&&!detected?[fallback,...cities]:cities;
 const available=cityCategory==="zones"?Z.regional:cityCategory==="utc"?Z.fixed:cityList,byAvailable=new Map(available.map(c=>[c.id,c]));
 const sections=[],used=new Set();
 function section(label,items){
  const unique=items.filter(c=>c&&!used.has(c.id));
  for(const c of unique)used.add(c.id);
  if(unique.length)sections.push({label,items:unique});
 }
 if(query)section(t("Search Results","搜索结果"),available.filter(c=>Z.matches(c,query)));
 else{
  section(t("Recently Used","最近使用"),recentCityIds.map(id=>byAvailable.get(id)));
  if(cityCategory==="cities")section(t("Popular Cities","常用城市"),popularCityIds.map(id=>byAvailable.get(id)));
  section(cityCategory==="zones"?t("Regional Time Zones","地区时区"):cityCategory==="utc"?t("Fixed Offsets (No DST)","固定偏移（无夏令时）"):t("All Cities","全部城市"),available);
 }
 for(const {label:heading,items} of sections){
  const h=document.createElement("h3");h.className="atlas-city-section-title";h.textContent=heading;list.append(h);
  for(const c of items){
  const b=document.createElement("button");b.type="button";b.className="atlas-btn city-option";
  const label=document.createElement("span"),info=document.createElement("small"),check=document.createElement("span");
  label.textContent=name(c)+(c.type==="zone"?" ("+c.alias+")":"");const abbr=Z.abbreviation(c,ms,state.dst);info.textContent=c.type==="fixed"?t("Fixed","固定"):(abbr?abbr+" · ":"")+"UTC"+E.offsetLabel(E.effective(ms,c,state.dst));if(c.type==="zone")label.title=c.zone;check.className="atlas-city-check";check.textContent="✓";check.setAttribute("aria-hidden","true");
  const fixed=cityMode==="add"&&c.id===state.home,selected=cityMode==="home"?c.id===homeDraftId:fixed||draftCities.includes(c.id);
  b.classList.toggle("city-selected",selected);b.disabled=fixed;
  if(cityMode==="add"){b.setAttribute("aria-pressed",String(selected));check.hidden=!selected;b.append(label,info,check);if(fixed)info.textContent+=t(" · Home"," · 当前城市");}else{b.setAttribute("aria-pressed",String(selected));check.hidden=!selected;b.append(label,info,check);}
  b.onclick=()=>{
   if(cityMode==="home"){homeDraftId=c.id;renderCities();return;}
   if(c.id===state.home)return;
   const i=draftCities.indexOf(c.id);if(i>=0)draftCities.splice(i,1);else draftCities.push(c.id);
   const checked=draftCities.includes(c.id);b.classList.toggle("city-selected",checked);b.setAttribute("aria-pressed",String(checked));check.hidden=!checked;
  };
  list.append(b);
  }
 }
 if(!list.children.length){const p=document.createElement("p");p.className="hint";p.textContent=t("No matching clock.","没有匹配的时钟。");list.append(p);}
 list.scrollTop=scroll;
}
$("city-save").onclick=()=>{if(cityMode==="home"){const id=homeDraftMode==="browser"?browserHomeId(homeDraftId):homeDraftId;if(!byId.has(id)||homeDraftMode==="location"&&!homeDraftPoint)return;state.homeMode=homeDraftMode;state.home=id;autoLocationSerial++;pendingLocationReview=null;localPoint=homeDraftMode==="location"?homeDraftPoint:null;saveLocationAnchor(localPoint);rememberCities([id]);clean();persist();$("city-dialog").close();renderCards();update();return;}rememberCities(draftCities.filter(id=>!state.others.includes(id)));state.others=[...draftCities];clean();persist();$("city-dialog").close();renderCards();update();};
$("city-dialog").addEventListener("close",()=>{draftCities=[];homeRequest++;homeDraftPoint=null;});
$("city-category").addEventListener("click",event=>{const b=event.target.closest("button[data-category]");if(!b)return;cityCategory=b.dataset.category;syncCityCategory();$("city-results").scrollTop=0;renderCities();});
$("add").onclick=()=>openCity("add");$("city-close").onclick=()=>$("city-dialog").close();$("city-search").oninput=()=>{$("city-results").scrollTop=0;renderCities();};
let dateCity=null,dateChoices=[];
function openDate(c){if(lockedShare)return;finishMotion();dateCity=c;$("date-title").textContent=name(c);$("date-value").value=E.inputValue(E.local(instant(),c,state.dst));refreshDate();openDialog("date-dialog");}
function refreshDate(){
 const p=E.parseInput($("date-value").value);dateChoices=p?E.fromWall(p,dateCity,state.dst):[];const error=$("date-error"),overlap=$("overlap-field"),select=$("overlap-choice");
 error.hidden=dateChoices.length>0;error.textContent=p?t("This local time does not exist due to a timezone transition. Choose another time.","该当地时间因时区切换而不存在，请选择其他时间。"):t("Enter a valid date and time between 1900 and 2100.","请输入 1900 至 2100 年间的有效日期时间。");
 $("date-apply").disabled=!dateChoices.length;overlap.hidden=dateChoices.length<2;const prior=select.value;select.replaceChildren();
 for(const ms of dateChoices){const o=document.createElement("option");o.value=String(ms);o.textContent="UTC"+E.offsetLabel(E.effective(ms,dateCity,state.dst));select.append(o);}
 if(dateChoices.includes(+prior))select.value=prior;else if(dateChoices.includes(Math.floor(instant()/M)*M))select.value=String(Math.floor(instant()/M)*M);
}
$("date-value").oninput=refreshDate;$("date-close").onclick=()=>$("date-dialog").close();$("date-apply").onclick=()=>{if(!dateChoices.length)return;const ms=dateChoices.length===1?dateChoices[0]:Number($("overlap-choice").value);if(!dateChoices.includes(ms))return;selectTime(ms);$("date-dialog").close();};
let previousLang=zh();
window.addEventListener("dwk-language",()=>{if(previousLang===zh())return;previousLang=zh();syncCompactView();syncDock();localizeOptions();syncGroups();localizeCards();update();showStorage();if($("city-dialog").open){$("city-title").textContent=cityMode==="home"?t("Choose Home Clock","选择当前时钟"):t("Add Clocks","添加时钟");syncHomePicker();renderCities();}if($("date-dialog").open&&dateCity){$("date-title").textContent=name(dateCity);refreshDate();}});
window.addEventListener("pageshow",()=>{syncWindowLayout();measureDock();update();});window.addEventListener("resize",()=>update());document.addEventListener("visibilitychange",()=>{syncSky();if(document.hidden){finishCardRemovals();stopCardDrag();finishMotion();}else update();});window.addEventListener("pagehide",finishMotion);
syncSettings();renderCards();persist();update();refreshHomeLocation();let lastMinute=Math.floor(Date.now()/M);setInterval(()=>{const minute=Math.floor(Date.now()/M);if(!document.hidden&&minute!==lastMinute){lastMinute=minute;if(state.live&&!drag)update();else{syncTimeOffset();if(state.showDst&&state.dst)updateClockChanges();}}},1000);
})();
