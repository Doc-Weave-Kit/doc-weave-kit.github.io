(()=>{"use strict";
const E=globalThis.TimeAtlasEngine, cities=globalThis.TimeAtlasCities.filter(c=>E.canonical(c.zone)), M=E.MIN, key="dwk-time-atlas-v1";
const $=id=>document.getElementById(id), zh=()=>document.documentElement.lang==="zh-CN", t=(a,b)=>zh()?b:a, byId=new Map(cities.map(c=>[c.id,c]));
const browserZone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC", canon=E.canonical(browserZone)||"UTC";
const zoneTail=browserZone.split("/").pop().replace(/_/g," ");
const detected=cities.find(c=>E.canonical(c.zone)===canon&&c.en.toLowerCase()===zoneTail.toLowerCase())||cities.find(c=>E.canonical(c.zone)===canon);
const fallback={id:"browser-local",en:zoneTail,zh:zoneTail,zone:canon,landmark:"Local skyline",path:"M90 90V52h40v38M145 90V31h70v59M230 90V62h40v28M155 42h15m15 0h15m-45 15h15m15 0h15"};
byId.set(fallback.id,fallback);
const homeDefault=(detected||fallback).id;
const defaults={home:homeDefault,others:["new-york","london","hong-kong"].filter(id=>id!==homeDefault),step:30,format:24,dst:true,offsetMode:"home",live:true,instant:Date.now()};
let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
const validInstant=x=>typeof x==="number"&&Number.isFinite(x)&&x>=Date.UTC(1899,11,30)&&x<=Date.UTC(2101,0,2);
const state={home:byId.has(saved.home)?saved.home:defaults.home,others:Array.isArray(saved.others)?saved.others:defaults.others,step:[1,5,10,15,30,60].includes(saved.step)?saved.step:30,format:saved.format===12?12:24,dst:saved.dst!==false,offsetMode:saved.offsetMode==="utc"?"utc":"home",live:saved.live!==false,instant:validInstant(saved.instant)?saved.instant:Date.now()};
function clean(){state.others=[...new Set(state.others)].filter(id=>typeof id==="string"&&byId.has(id)&&id!==state.home);}
clean();
let storageFailed=false;
function persist(){try{localStorage.setItem(key,JSON.stringify(state));storageFailed=false}catch{storageFailed=true}showStorage();}
function showStorage(){$("storage-status").textContent=storageFailed?t("Browser storage is unavailable. Settings may be lost when you close this page.","浏览器存储不可用，关闭页面后设置可能丢失。"):"";}
const home=()=>byId.get(state.home), instant=()=>state.live?Date.now():state.instant, name=c=>zh()?c.zh:c.en;
const locale=()=>zh()?"zh-CN":"en-US";
const pad=n=>String(n).padStart(2,"0");
function clockText(p){return pad(state.format===12?(p.hour%12||12):p.hour)+":"+pad(p.minute);}
function meridiem(p){return p.hour<12?t("AM","上午"):t("PM","下午");}
const dateFormatters=new Map();function dateText(p){let f=dateFormatters.get(locale());if(!f){f=new Intl.DateTimeFormat(locale(),{timeZone:"UTC",weekday:"short",month:"short",day:"numeric",year:"numeric"});dateFormatters.set(locale(),f)}return f.format(E.utc(p));}
function period(p){return p.hour<6||p.hour>=19?"night":p.hour<8||p.hour>=17?"dusk":"day";}
const svgNS="http://www.w3.org/2000/svg";
function svg(tag,attrs={}){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
function sky(c){
 const s=svg("svg",{class:"atlas-sky",viewBox:"0 0 360 105",preserveAspectRatio:"xMidYMax meet","aria-hidden":"true"});
 const g=svg("g",{fill:"none",stroke:"currentColor","stroke-width":1.6,"stroke-linejoin":"round","stroke-linecap":"round"});
 g.append(svg("path",{d:c.scenePath||"M0 91H360M8 91V63h24v28M35 91V72h20v19M305 91V63h24v28M333 91V48h21v43M14 72h8m-8 9h8m295-9h8m-8 9h8m10-24h8m-8 10h8M62 91V79m0 0q-10-5 0-10 10 5 0 10M296 91V79m0 0q-10-5 0-10 10 5 0 10",opacity:c.scenePath?.56:.65,"stroke-width":c.scenePath?1.05:1.6}));
 g.append(svg("path",{d:c.path}));
 if(c.detailPath)g.append(svg("path",{d:c.detailPath,opacity:.82,"stroke-width":.92}));
 s.append(g);
 const orb=svg("g",{class:"atlas-orb"});orb.append(svg("circle",{cx:46,cy:19,r:10,fill:"currentColor",opacity:.32}),svg("path",{d:"M19 35q4-7 11-3 7-11 15-4 9-2 11 7zM282 20q4-7 11-3 7-11 15-4 9-2 11 7z",stroke:"currentColor",fill:"none",opacity:.5}));s.append(orb);
 if(c.detailPath){
  const atmosphere=svg("g",{fill:"none",stroke:"currentColor","stroke-width":.9,"stroke-linecap":"round",opacity:.44});
  atmosphere.append(svg("path",{d:"M8 43q8-4 16 0m23-2q8-5 17 0M72 15q7-5 14 0m8 4q4-3 9 0M276 29q9-4 18 0m14 5q13-5 26 0M51 10q7 2 12 0m244-5q7-4 14 0m5 4q5-2 10 0"}));
  s.append(atmosphere);
 }
 return s;
}
let cardRefs=[];
function renderCards(){
 const frag=document.createDocumentFragment();cardRefs=[];
 for(const id of [state.home,...state.others]){
  const c=byId.get(id), isHome=id===state.home, a=document.createElement("article");
  a.className="atlas-card";a.innerHTML='<div class="atlas-card-top"><div><div class="atlas-time"><span></span><small></small></div><div class="atlas-home"></div></div><div class="atlas-city"><h2></h2><div class="atlas-date"></div><div class="atlas-offset"></div></div></div><div class="atlas-card-actions"><span class="atlas-landmark"></span><div class="atlas-action-group"><button type="button" class="edit"></button><button type="button" class="modify"></button></div></div>';
  a.append(sky(c));const q=s=>a.querySelector(s);
  q("h2").textContent=name(c);q(".atlas-home").textContent=isHome?t("⌂ HOME CITY","⌂ 当前城市"):"";q(".atlas-landmark").textContent=zh()?(c.landmarkZh||"当地城市景观"):c.landmark;
  q(".edit").textContent=t("Date & time","日期时间");q(".edit").onclick=()=>openDate(c);
  q(".modify").textContent=isHome?t("Change","修改"):t("Remove","移除");q(".modify").onclick=()=>{if(isHome)openCity("home");else{state.others=state.others.filter(v=>v!==id);persist();renderCards();update();}};
  cardRefs.push({c,a,time:q(".atlas-time span"),ampm:q(".atlas-time small"),date:q(".atlas-date"),offset:q(".atlas-offset")});frag.append(a);
 }
 $("cards").replaceChildren(frag);
}
let lastDisplayMinute=null;
function update(force=true){
 const ms=instant(), minute=Math.floor(ms/M);
 if(force||minute!==lastDisplayMinute){
  lastDisplayMinute=minute;
  const base=E.effective(ms,home(),state.dst);
  for(const {c,a,time,ampm,date,offset} of cardRefs){
   const p=E.local(ms,c,state.dst), o=E.effective(ms,c,state.dst);
   time.textContent=clockText(p);ampm.textContent=state.format===12?meridiem(p):"";date.textContent=dateText(p);
   offset.textContent=(state.offsetMode==="utc"?"UTC":t("Home ","当前城市 "))+E.offsetLabel(state.offsetMode==="utc"?o:o-base);a.dataset.period=period(p);
  }
  $("dock-date").textContent=dateText(E.local(ms,home(),state.dst));
  const p=E.local(ms,home(),state.dst);
  ruler.setAttribute("aria-valuemin","0");ruler.setAttribute("aria-valuemax","1439");ruler.setAttribute("aria-valuenow",String(p.hour*60+p.minute));ruler.setAttribute("aria-valuetext",dateText(p)+" "+clockText(p)+(state.format===12?" "+meridiem(p):""));
 }
 $("live-label").textContent=state.live?t("● Live","● 实时时间"):t("Selected time","选定时间");
 drawRuler(ms);
}
const ruler=$("ruler"), ticks=$("ticks"), scale=()=>state.step<=5?8:state.step<=15?3.2:1.6;
let tickCache=null;
function drawRuler(ms){
 const width=Math.max(1,ruler.clientWidth||600), mid=width/2, pxPerMinute=scale(), minor=state.step<=5?state.step:state.step<=15?5:15, majorEvery=state.step<=5?15:state.step<=15?30:60;
 const baseOffset=E.effective(ms,home(),state.dst)*M;
 const key=[width,state.home,state.dst,state.step,state.format,locale(),baseOffset].join("|");
 if(!tickCache||tickCache.key!==key||Math.abs(ms-tickCache.anchor)/M*pxPerMinute>width*.7){
  const anchor=ms, wall=anchor+baseOffset, span=width*1.4/pxPerMinute*M, group=svg("g");
  const first=Math.floor((wall-span)/(minor*M))*minor*M, last=wall+span;
  ticks.setAttribute("viewBox","0 0 "+width+" 66");
  for(let w=first;w<=last;w+=minor*M){
   const point=w-baseOffset,x=mid+(point-anchor)/M*pxPerMinute;
   const p=E.local(point,home(),state.dst), major=p.minute%majorEvery===0;
   group.append(svg("line",{x1:x,x2:x,y1:major?30:44,y2:61,stroke:"currentColor","stroke-opacity":major?.75:.4,"stroke-width":major?1.4:1}));
   if(major){const label=svg("text",{x,y:21,"text-anchor":"middle",fill:"currentColor","font-size":12});label.textContent=clockText(p)+(state.format===12?" "+meridiem(p):"");group.append(label);}
  }
  ticks.replaceChildren(group);tickCache={key,anchor,group};
 }
 tickCache.group.setAttribute("transform","translate("+((tickCache.anchor-ms)/M*pxPerMinute)+" 0)");
}
const minInstant=Date.UTC(1899,11,30),maxInstant=Date.UTC(2101,0,2);
const clampTime=ms=>Math.max(minInstant,Math.min(maxInstant,ms));
const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let drag=null, motionFrame=0, dragFrame=0, wheelTimer=0;
function cancelMotion(){
 if(motionFrame)cancelAnimationFrame(motionFrame);
 if(dragFrame)cancelAnimationFrame(dragFrame);
 if(wheelTimer)clearTimeout(wheelTimer);
 motionFrame=dragFrame=wheelTimer=0;drag=null;
}
function previewTime(ms){state.instant=clampTime(ms);state.live=false;update(false);}
function selectTime(ms,save=true){if(!validInstant(ms))return;cancelMotion();state.instant=ms;state.live=false;if(save)persist();update();}
function snapTime(ms){return clampTime(E.snap(clampTime(ms),home(),state.dst,state.step));}
// v is in elapsed timeline pixels per millisecond, not finger pixels.
function settle(v=0){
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
 if(Math.abs(x-d.x)>3)d.moved=true;
 if(d.moved&&!dragFrame)dragFrame=requestAnimationFrame(()=>{
  dragFrame=0;if(drag===d)previewTime(d.ms-(d.latest-d.x)/scale()*M);
 });
}
ruler.addEventListener("pointerdown",ev=>{
 if(ev.button!==0||ev.isPrimary===false||drag)return;
 ev.preventDefault();cancelMotion();ruler.setPointerCapture(ev.pointerId);
 drag={id:ev.pointerId,x:ev.clientX,latest:ev.clientX,ms:instant(),moved:false,samples:[{x:ev.clientX,ts:ev.timeStamp}]};
});
ruler.addEventListener("pointermove",ev=>{
 if(!drag||ev.pointerId!==drag.id)return;
 const coalesced=ev.getCoalescedEvents?.()||[];
 for(const e of coalesced)moveDrag(drag,e.clientX,e.timeStamp);
 moveDrag(drag,ev.clientX,ev.timeStamp);
});
function endDrag(ev,cancel){
 if(!drag||ev.pointerId!==drag.id)return;
 const d=drag;drag=null;
 if(dragFrame)cancelAnimationFrame(dragFrame);dragFrame=0;
 if(!cancel&&Math.abs(ev.clientX-d.x)>3){d.moved=true;d.latest=ev.clientX;}
 if(!d.moved){
  if(cancel){if(!state.live)settle();return;}
  const rect=ruler.getBoundingClientRect();
  previewTime(d.ms+(ev.clientX-rect.left-rect.width/2)/scale()*M);settle();return;
 }
 previewTime(d.ms-(d.latest-d.x)/scale()*M);
 const last=d.samples[d.samples.length-1], first=d.samples.find(s=>s.ts>=ev.timeStamp-100)||last;
 const age=ev.timeStamp-last.ts, dt=last.ts-first.ts;
 const v=!cancel&&age<80&&dt>=8?-(last.x-first.x)/dt:0;
 settle(v);
}
ruler.addEventListener("pointerup",ev=>endDrag(ev,false));ruler.addEventListener("pointercancel",ev=>endDrag(ev,true));ruler.addEventListener("lostpointercapture",ev=>endDrag(ev,true));
ruler.addEventListener("keydown",ev=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","PageUp","PageDown","Home"].includes(ev.key)){ev.preventDefault();if(ev.key==="Home")goNow();else if(ev.key==="PageUp"||ev.key==="PageDown")selectTime(E.shiftDay(instant(),home(),state.dst,ev.key==="PageUp"?-1:1));else stepBy(ev.key==="ArrowLeft"||ev.key==="ArrowDown"?-1:1);}});
ruler.addEventListener("wheel",ev=>{
 if(drag||(!ev.shiftKey&&Math.abs(ev.deltaX)<=Math.abs(ev.deltaY)))return;
 ev.preventDefault();cancelMotion();
 const delta=(ev.deltaX||ev.deltaY)*(ev.deltaMode===1?16:ev.deltaMode===2?ruler.clientWidth:1);
 previewTime(instant()+delta/scale()*M);
 wheelTimer=setTimeout(()=>{wheelTimer=0;settle()},110);
},{passive:false});
function finishMotion(){
 if(drag||motionFrame||dragFrame||wheelTimer){
  const target=state.live?instant():snapTime(instant());
  cancelMotion();if(!state.live){state.instant=target;persist();update();}
 }
}
function goNow(){cancelMotion();state.live=true;state.instant=Date.now();persist();update();}
$("now").onclick=goNow;$("prev-step").onclick=()=>stepBy(-1);$("next-step").onclick=()=>stepBy(1);$("prev-day").onclick=()=>selectTime(E.shiftDay(instant(),home(),state.dst,-1));$("next-day").onclick=()=>selectTime(E.shiftDay(instant(),home(),state.dst,1));$("dock-date").onclick=()=>openDate(home());
function localizeOptions(){for(const option of document.querySelectorAll("#settings-dialog option[data-en]"))option.textContent=zh()?option.dataset.zh:option.dataset.en;}
function openSettings(){
 finishMotion();localizeOptions(); $("step").value=String(state.step);$("hour-format").value=String(state.format);$("dst").checked=state.dst;$("offset-mode").value=state.offsetMode;$("persist-status").textContent="";$("settings-dialog").showModal();
}
$("settings").onclick=openSettings;$("settings-close").onclick=()=>$("settings-dialog").close();
for(const [id,prop,read] of [["step","step",el=>+el.value],["hour-format","format",el=>+el.value],["dst","dst",el=>el.checked],["offset-mode","offsetMode",el=>el.value]])$(id).onchange=()=>{state[prop]=read($(id));persist();update();};
$("persist").onclick=async()=>{try{const ok=await navigator.storage?.persist?.();$("persist-status").textContent=ok?t("Persistent storage granted.","已获得持久存储权限。"):t("Settings remain in local storage; permanent retention is not guaranteed.","设置仍保存在本地存储，但无法保证永久保留。");}catch{$("persist-status").textContent=t("Persistent storage is unavailable.","持久存储不可用。");}};
let cityMode="add";
function openCity(mode){finishMotion();cityMode=mode;$("city-title").textContent=mode==="home"?t("Choose home city","选择当前城市"):t("Add a city","添加城市");$("city-search").value="";renderCities();$("city-dialog").showModal();$("city-search").focus();}
function renderCities(){
 const query=$("city-search").value.trim().toLowerCase(), list=$("city-results"), ms=instant();list.replaceChildren();
 const available=cityMode==="home"&&!detected?[fallback,...cities]:cities;
 for(const c of available){if(query&&![c.en,c.zh,c.zone,c.landmark,c.landmarkZh||""].some(v=>v.toLowerCase().includes(query)))continue;
  const b=document.createElement("button");b.type="button";b.className="atlas-btn city-option";const label=document.createElement("span"), info=document.createElement("small");
  label.textContent=name(c);info.textContent="UTC"+E.offsetLabel(E.effective(ms,c,state.dst));b.append(label,info);
  b.disabled=cityMode==="add"&&(c.id===state.home||state.others.includes(c.id));if(b.disabled)info.textContent+=t(" · Added"," · 已添加");
  b.onclick=()=>{if(cityMode==="home"){state.home=c.id;clean();}else if(c.id!==state.home&&!state.others.includes(c.id))state.others.push(c.id);persist();$("city-dialog").close();renderCards();update();};list.append(b);
 }
 if(!list.children.length){const p=document.createElement("p");p.className="hint";p.textContent=t("No matching city.","没有匹配的城市。");list.append(p);}
}
$("add").onclick=()=>openCity("add");$("change-home").onclick=()=>{$("settings-dialog").close();openCity("home")};$("city-close").onclick=()=>$("city-dialog").close();$("city-search").oninput=renderCities;
let dateCity=null,dateChoices=[];
function openDate(c){finishMotion();dateCity=c;$("date-title").textContent=name(c);$("date-value").value=E.inputValue(E.local(instant(),c,state.dst));refreshDate();$("date-dialog").showModal();}
function refreshDate(){
 const p=E.parseInput($("date-value").value);dateChoices=p?E.fromWall(p,dateCity,state.dst):[];const error=$("date-error"),overlap=$("overlap-field"),select=$("overlap-choice");
 error.hidden=dateChoices.length>0;error.textContent=p?t("This local time does not exist due to a timezone transition. Choose another time.","该当地时间因时区切换而不存在，请选择其他时间。"):t("Enter a valid date and time between 1900 and 2100.","请输入 1900 至 2100 年间的有效日期时间。");
 $("date-apply").disabled=!dateChoices.length;overlap.hidden=dateChoices.length<2;const prior=select.value;select.replaceChildren();
 for(const ms of dateChoices){const o=document.createElement("option");o.value=String(ms);o.textContent="UTC"+E.offsetLabel(E.effective(ms,dateCity,state.dst));select.append(o);}
 if(dateChoices.includes(+prior))select.value=prior;else if(dateChoices.includes(Math.floor(instant()/M)*M))select.value=String(Math.floor(instant()/M)*M);
}
$("date-value").oninput=refreshDate;$("date-close").onclick=()=>$("date-dialog").close();$("date-apply").onclick=()=>{if(!dateChoices.length)return;const ms=dateChoices.length===1?dateChoices[0]:Number($("overlap-choice").value);if(!dateChoices.includes(ms))return;selectTime(ms);$("date-dialog").close();};
window.addEventListener("dwk-language",()=>{localizeOptions();renderCards();update();showStorage();if($("city-dialog").open){$("city-title").textContent=cityMode==="home"?t("Choose home city","选择当前城市"):t("Add a city","添加城市");renderCities();}if($("date-dialog").open&&dateCity){$("date-title").textContent=name(dateCity);refreshDate();}});
window.addEventListener("pageshow",()=>{update();});window.addEventListener("resize",()=>update());document.addEventListener("visibilitychange",()=>{if(document.hidden)finishMotion();else update();});window.addEventListener("pagehide",finishMotion);
localizeOptions();renderCards();persist();update();let lastMinute=Math.floor(Date.now()/M);setInterval(()=>{const minute=Math.floor(Date.now()/M);if(state.live&&!drag&&!document.hidden&&minute!==lastMinute){lastMinute=minute;update()}},1000);
})();
