(()=>{"use strict";
const E=CronLensEngine,$=id=>document.getElementById(id),zh=()=>document.documentElement.lang==="zh-CN",t=(a,b)=>zh()?b:a,loc=()=>zh()?"zh-CN":"en-US";
const KEY="dwk-cron-lens-v1",MAX_JOBS=50,DAY=E.DAY,MIN_SPAN=10000,MAX_SPAN=366*DAY,MIN_DATE=Date.UTC(1970,0,1),MAX_DATE=Date.UTC(2399,11,31);
const palette=["#3478df","#1c9b83","#d58a25","#9864d1","#df627e","#0b9ac4","#9b9c31","#b16c46","#6079b8","#cc5660","#2f8560","#a458bd"];
const units={s:1000,m:60000,h:3600000,d:DAY};
function validZone(z){if(typeof z!=="string"||!z)return false;if(E.fixedOffset(z)!==null)return true;try{new Intl.DateTimeFormat("en",{timeZone:z});return true}catch{return false}}
function browserZone(){try{const z=Intl.DateTimeFormat().resolvedOptions().timeZone;return validZone(z)?z:"UTC";}catch{return "UTC";}}
function resolveZonePreference(saved,detected){const manual=saved.zoneMode==="manual"&&validZone(saved.zone);return {mode:manual?"manual":"auto",zone:manual?saved.zone:detected,city:manual&&typeof saved.zoneCity==="string"?saved.zoneCity:""};}
let stored={};try{stored=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch{}
const timelinePrefs={concurrency:stored.timeline?.concurrency!==false,overview:stored.timeline?.overview!==false,grid:stored.timeline?.grid!==false,row:[32,48,64].includes(stored.timeline?.row)?stored.timeline.row:48};
let seq=0;const usedIds=new Set();
function restoreId(id){if(typeof id==="string"&&/^j[\w-]{1,100}$/.test(id)&&!usedIds.has(id)){usedIds.add(id);return id;}let next;do{next="j"+Date.now().toString(36)+"-"+(++seq)}while(usedIds.has(next));usedIds.add(next);return next;}
function newJob(expr="",mode="spring",i=0){return {id:restoreId(),expr,mode,name:"",enabled:true,color:palette[i%palette.length],duration:0,unit:"m",reentrant:true,collapsed:false};}
function defaultJobs(){
 const examples=[newJob("0 0 2 * * ?","quartz",0),newJob("0 0 0/2 * * ?","quartz",1),newJob("0 0 8 * * ?","quartz",2)];
 Object.assign(examples[0],{name:"Data Sync",duration:1,unit:"h"});
 Object.assign(examples[1],{name:"Refreshing Cache",duration:2,unit:"m"});
 Object.assign(examples[2],{name:"Daily Report",duration:0,unit:"m"});
 return examples;
}
let jobs=Array.isArray(stored.jobs)?stored.jobs.slice(0,MAX_JOBS).map((j,i)=>({id:restoreId(j.id),expr:String(j.expr||"").slice(0,512),mode:["linux","spring","quartz"].includes(j.mode)?j.mode:"",name:String(j.name||"").slice(0,100),enabled:j.enabled!==false,color:/^#[0-9a-f]{6}$/i.test(j.color)?j.color:palette[i%palette.length],duration:Number.isFinite(+j.duration)?Math.max(0,+j.duration):0,unit:units[j.unit]?j.unit:"m",reentrant:j.reentrant!==false,collapsed:j.collapsed===true})):defaultJobs();
const MAX_GROUPS=50;
const groupIds=new Set();
function groupId(value){let id=typeof value==="string"&&/^g[\w-]{1,100}$/.test(value)?value:"";if(!id||groupIds.has(id)){do{id="g"+Date.now().toString(36)+"-"+(++seq)}while(groupIds.has(id));}groupIds.add(id);return id;}
function defaultMutexGroups(exampleJobs){return [{id:groupId(),name:"Data Sync / Refreshing Cache",members:exampleJobs.slice(0,2).map(j=>j.id),collapsed:true}];}
let mutexGroups=Array.isArray(stored.jobs)&&Array.isArray(stored.mutexGroups)?stored.mutexGroups.slice(0,MAX_GROUPS).filter(g=>g&&typeof g==="object").map(g=>({id:groupId(g.id),name:String(g.name||"").slice(0,100),members:[...new Set(Array.isArray(g.members)?g.members.filter(id=>jobs.some(j=>j.id===id)):[])],collapsed:g.collapsed!==false})):Array.isArray(stored.jobs)?[]:defaultMutexGroups(jobs);
const initialZone=resolveZonePreference(stored,browserZone());let zone=initialZone.zone,zoneMode=initialZone.mode;
function save(){try{localStorage.setItem(KEY,JSON.stringify({jobs,zone,zoneMode,zoneCity:cityChoice,timeline:timelinePrefs,mutexGroups}));$("jobs-status").textContent=""}catch{$("jobs-status").textContent=t("Local storage unavailable; changes may be lost.","本地存储不可用，修改可能丢失。")}}
const parsed=new Map();function validate(j){
 const k=j.mode+"\n"+j.expr+"\n"+j.duration+"\n"+j.unit,old=parsed.get(j.id);if(old?.key===k)return old;
 let p={key:k};try{if(j.expr.length>512)throw Object.assign(Error("Expression too long."),{zh:"表达式过长。"});p.cron=E.parse(j.expr,j.mode);const duration=j.duration*units[j.unit];if(!Number.isFinite(duration)||duration<0||duration>365*DAY)throw Object.assign(Error("Duration must be between 0 and 365 days."),{zh:"持续时长必须介于 0 与 365 天之间。"});p.duration=duration;}catch(e){p.error=e;p.cron=null;}
 parsed.set(j.id,p);return p;
}
function label(j,i=jobs.indexOf(j)){return j.name.trim()||t("Job ","任务 ")+(i+1)}
function activeJobs(){return jobs.filter(j=>j.enabled&&validate(j).cron).map(j=>({id:j.id,expr:j.expr,mode:j.mode,duration:validate(j).duration,reentrant:j.reentrant!==false}));}
const dialectName=x=>({linux:"Linux",spring:"Spring",quartz:"Quartz","":t("Select Dialect","请选择方言")})[x]||x;
function el(tag,cls="",text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function button(text,fn,cls="cl-btn small"){const b=el("button",cls,text);b.type="button";b.onclick=fn;return b}
function select(options,value){const n=el("select");for(const [v,s] of options){const o=el("option","",s);o.value=v;n.append(o);}n.value=String(value);return n}
function input(type,value,cls=""){const n=el("input",cls);n.type=type;n.value=String(value);return n}
function setLabel(n,en,cn){n.setAttribute("aria-label",t(en,cn));}
const refs=new Map();let changeTimer=0;
function rowStatus(j){
 const a=refs.get(j.id);if(!a)return;const p=validate(j);
 a.row.dataset.invalid=String(!!p.error);a.row.dataset.enabled=String(j.enabled);a.row.dataset.duration=String(Number(j.duration)*units[j.unit]>0);a.expr.setAttribute("aria-invalid",String(!!p.error));
 a.msg.textContent=p.error?(zh()?p.error.zh||p.error.message:p.error.message):t("Valid · ","有效 · ")+dialectName(p.cron.mode);
 a.schedule.disabled=a.explain.disabled=!!p.error;a.builderButton.disabled=!["linux","spring","quartz"].includes(j.mode);updateCardSummary(j);
}
function changed(j,immediate=false){++fitVersion;++rangeVersion;rowStatus(j);updateLegendShapes(j);save();if(changeTimer)clearTimeout(changeTimer);changeTimer=setTimeout(()=>{changeTimer=0;refreshTracks();if(autoMode)fit();else loadRange()},immediate?0:220);}
function icon(name){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
 const shapes={play:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM10 8l6 4-6 4Z",stop:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM9 9l6 6m0-6-6 6",remove:"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5",fold:"m6 9 6 6 6-6"};
 path.setAttribute("d",shapes[name]||shapes.fold);if(name==="play"||name==="stop")path.setAttribute("class","cl-job-"+name);svg.append(path);return svg;
}
function field(j,key,caption,control,extra=""){
 const box=el("div","cl-field "+extra),labelNode=el("label","cl-label",caption);
 control.id=j.id+"-"+key;labelNode.htmlFor=control.id;box.append(labelNode,control);return box;
}
function updateCardSummary(j){
 const a=refs.get(j.id);if(!a)return;const p=validate(j);
 a.title.textContent=label(j);
 a.previewExpr.textContent=j.expr||t("No Expression","未填写表达式");
 a.previewMeta.textContent=dialectName(p.cron?.mode||j.mode)+" · "+j.duration+" "+({s:t("Sec","秒"),m:t("Min","分钟"),h:t("Hour","小时"),d:t("Day","天")}[j.unit])+" · "+(j.reentrant!==false?t("Reentrant","可重入"):t("Non-Reentrant","不可重入"));
}
function applyFold(j){
 const a=refs.get(j.id);if(!a)return;
 const collapsed=j.collapsed===true;
 a.row.dataset.collapsed=String(collapsed);a.body.hidden=collapsed;a.preview.hidden=!collapsed;
 a.fold.setAttribute("aria-expanded",String(!collapsed));setLabel(a.fold,collapsed?"Expand Job":"Collapse Job",collapsed?"展开任务":"折叠任务");
 a.fold.title=t(collapsed?"Expand Job":"Collapse Job",collapsed?"展开任务":"折叠任务");
}
function updateFoldButtons(){
 $("expand-all").disabled=!jobs.some(j=>j.collapsed===true);
 $("collapse-all").disabled=!jobs.some(j=>j.collapsed!==true);
}
function setAllFolded(collapsed){
 for(const j of jobs){j.collapsed=collapsed;applyFold(j)}updateFoldButtons();save();
}
$("expand-all").onclick=()=>setAllFolded(false);
$("collapse-all").onclick=()=>setAllFolded(true);
function renderJobs(){
 const frag=document.createDocumentFragment();refs.clear();
 jobs.forEach(j=>{
  const row=el("article","cl-row"),top=el("div","cl-row-top"),enabled=button("",()=>{j.enabled=!j.enabled;syncEnabled();changed(j,true);renderMutexGroups()},"cl-btn cl-icon-btn cl-job-enabled"),color=input("color",j.color),name=input("text",j.name,"cl-name"),title=el("h3","cl-job-title",label(j));
  enabled.setAttribute("role","switch");setLabel(enabled,"Enable Job","启用任务");function syncEnabled(){enabled.setAttribute("aria-checked",String(j.enabled));enabled.replaceChildren(icon(j.enabled?"play":"stop"));enabled.title=j.enabled?t("Disable Job","禁用任务"):t("Enable Job","启用任务");}syncEnabled();setLabel(color,"Job Color","任务颜色");setLabel(name,"Job Name","任务名称");name.placeholder=t("Optional Job Name","可选任务名称");name.maxLength=100;
  color.oninput=()=>{j.color=color.value;updateLegendShapes(j);save();refreshTracks();draw()};color.onchange=renderMutexGroups;name.oninput=()=>{j.name=name.value;updateCardSummary(j);save();refreshTracks();updateSummary();draw()};name.onchange=renderMutexGroups;
  const fold=button("",()=>{j.collapsed=!j.collapsed;applyFold(j);updateFoldButtons();save()},"cl-btn cl-icon-btn cl-fold");
  fold.append(icon("fold"));fold.setAttribute("aria-controls",j.id+"-body");
  const remove=button("",()=>{++fitVersion;++rangeVersion;jobs=jobs.filter(x=>x!==j);for(const g of mutexGroups)g.members=g.members.filter(id=>id!==j.id);parsed.delete(j.id);save();renderJobs();refreshTracks();loadRange()},"cl-btn cl-icon-btn cl-remove");
  remove.append(icon("remove"));setLabel(remove,"Remove Job","移除任务");remove.title=t("Remove Job","移除任务");
  const headActions=el("div","cl-card-head-actions");headActions.append(enabled,fold,remove);top.append(color,title,headActions);
  const preview=el("div","cl-card-preview"),previewExpr=el("code","cl-preview-expr"),previewMeta=el("span","cl-preview-meta");preview.append(previewExpr,previewMeta);
  const body=el("div","cl-card-body");body.id=j.id+"-body";
  const expr=input("text",j.expr,"cl-expression"),mode=select(["","linux","spring","quartz"].map(v=>[v,dialectName(v)]),j.mode);mode.options[0].disabled=true;mode.options[0].hidden=!!j.mode;
  expr.spellcheck=false;expr.autocomplete="off";expr.maxLength=512;expr.placeholder=j.mode==="linux"?"*/15 * * * *":j.mode==="quartz"?"0 */15 * * * ?":"0 */15 * * * *";setLabel(expr,"Cron Expression","Cron 表达式");setLabel(mode,"Cron Dialect","Cron 方言");
  expr.oninput=()=>{j.expr=expr.value;changed(j)};mode.onchange=()=>{j.mode=mode.value;mode.options[0].hidden=true;changed(j,true)};
  const duration=el("div","cl-duration"),dur=input("number",j.duration),unit=select([["s",t("Sec","秒")],["m",t("Min","分钟")],["h",t("Hour","小时")],["d",t("Day","天")]],j.unit);dur.min="0";dur.step="any";dur.placeholder="0";setLabel(dur,"Duration","持续时长");setLabel(unit,"Duration Unit","时长单位");
  dur.oninput=()=>{j.duration=dur.value===""?0:Number(dur.value);changed(j)};unit.onchange=()=>{j.unit=unit.value;changed(j,true)};
  const durField=el("div","cl-field"),durLabel=el("label","cl-label",t("Duration","持续时长"));dur.id=j.id+"-duration";durLabel.htmlFor=dur.id;duration.append(dur,unit);durField.append(durLabel,duration);
  const form=el("div","cl-card-fields");
  const exprField=field(j,"expr",t("Cron Expression","Cron 表达式"),expr,"cl-field-wide"),exprWrap=el("div","cb-expression-entry");
  const builderButton=button("",()=>CronLensBuilder.open({expression:j.expr,mode:j.mode,zone,preview:async(expression,dialect)=>{const r=await work("next",{job:{expr:expression,mode:dialect},after:Date.now(),zone});return r.times.slice(0,5)},format:ms=>dateFmt(ms),apply:(expression,dialect)=>{j.expr=expression;j.mode=dialect;expr.value=expression;mode.value=dialect;changed(j,true)}}),"cl-btn cl-icon-btn cb-launch");
  builderButton.append(CronLensBuilder.icon());setLabel(builderButton,"Configure Cron Expression","配置 Cron 表达式");builderButton.title=t("Cron Builder","Cron 构建器");
  exprField.append(exprWrap);exprWrap.append(expr,builderButton);
  const reentrant=button("",()=>{j.reentrant=j.reentrant===false;syncReentrant();changed(j,true)},"cl-btn cl-reentrant-switch");
  reentrant.setAttribute("role","switch");setLabel(reentrant,"Reentrant","可重入");
  function syncReentrant(){reentrant.setAttribute("aria-checked",String(j.reentrant!==false));reentrant.textContent=j.reentrant!==false?"Yes":"No";reentrant.title=j.reentrant!==false?t("Allow overlapping runs of this job","允许同一任务重复并发执行"):t("Do not allow overlapping runs of this job","禁止同一任务重复并发执行");}
  syncReentrant();
  const settingsRow=el("div","cl-job-settings-row cl-field-wide");settingsRow.append(field(j,"dialect",t("Dialect","方言"),mode),durField,field(j,"reentrant",t("Reentrant","可重入"),reentrant,"cl-reentrant-field"));
  form.append(field(j,"name",t("Job Name","任务名称"),name,"cl-field-wide"),exprField,settingsRow);
  const schedule=button(t("Schedule","触发表"),()=>openSchedule(j),"cl-text-link"),explain=button(t("Explain","解释"),()=>openExplain(j),"cl-text-link");
  body.append(form);
  const footer=el("div","cl-card-footer"),msg=el("div","cl-message"),links=el("div","cb-footer-links");msg.setAttribute("role","status");links.append(explain,schedule);footer.append(msg,links);row.append(top,preview,body,footer);
  refs.set(j.id,{row,expr,msg,schedule,explain,title,preview,previewExpr,previewMeta,body,fold,builderButton});frag.append(row);rowStatus(j);applyFold(j);
 });
 if(!jobs.length)frag.append(el("p","cl-hint",t("Add a cron expression to begin.","添加 Cron 表达式以开始。")));
 $("jobs").replaceChildren(frag);updateFoldButtons();renderMutexGroups();
}
function mutexLabel(g,i=mutexGroups.indexOf(g)){return g.name.trim()||t("Group ","互斥组 ")+(i+1);}
function mutexRules(){return mutexGroups.map(g=>({id:g.id,members:g.members.slice()})).filter(g=>g.members.length);}
function refreshMutexRules(){save();if(data.to>data.from)loadRange();else fit();}
function renderMutexGroups(){
 const frag=document.createDocumentFragment();
 $("mutex-count").textContent="("+mutexGroups.length+")";
 for(const g of mutexGroups){
  const card=el("article","cl-row cl-mutex-card"),header=el("div","cl-row-top"),title=el("h3","cl-job-title",mutexLabel(g)),count=el("span","cl-hint",g.members.length+t(" jobs"," 个任务"));
  const body=el("div","cl-card-body");body.id=g.id+"-body";body.hidden=g.collapsed;
  const fold=button("",()=>{g.collapsed=!g.collapsed;body.hidden=g.collapsed;fold.setAttribute("aria-expanded",String(!g.collapsed));setLabel(fold,g.collapsed?"Expand Group":"Collapse Group",g.collapsed?"展开互斥组":"折叠互斥组");save()},"cl-btn cl-icon-btn cl-fold");fold.append(icon("fold"));fold.setAttribute("aria-expanded",String(!g.collapsed));fold.setAttribute("aria-controls",body.id);setLabel(fold,g.collapsed?"Expand Group":"Collapse Group",g.collapsed?"展开互斥组":"折叠互斥组");
  const remove=button("",()=>{mutexGroups=mutexGroups.filter(x=>x!==g);renderMutexGroups();refreshMutexRules()},"cl-btn cl-icon-btn cl-remove");remove.append(icon("remove"));setLabel(remove,"Remove Group","删除互斥组");remove.title=t("Remove Group","删除互斥组");
  header.append(title,count,fold,remove);
  const name=input("text",g.name);name.maxLength=100;name.placeholder=t("Group Name","互斥组名称");name.oninput=()=>{g.name=name.value;title.textContent=mutexLabel(g);save();updateSummary()};body.append(field(g,"name",t("Group Name","互斥组名称"),name));
  const members=el("div","cl-mutex-members"),list=el("div","cl-mutex-list"),memberHead=el("div","cl-member-head"),controls=el("div","cl-member-actions");
  const all=button(t("All","全选"),()=>{g.members=jobs.map(j=>j.id);updateCount();renderList();refreshMutexRules()},"cl-btn cl-member-btn"),clear=button(t("Clear","清空"),()=>{g.members=[];updateCount();renderList();refreshMutexRules()},"cl-btn cl-member-btn");
  const updateCount=()=>{count.textContent=g.members.length+t(" jobs"," 个任务");all.disabled=!jobs.length||jobs.every(j=>g.members.includes(j.id));clear.disabled=!g.members.length;};
  function renderList(){
   list.replaceChildren();
   for(const j of jobs){
    const item=el("label","cl-mutex-job"),check=input("checkbox",""),dot=legend(j),text=el("span","",label(j));check.checked=g.members.includes(j.id);
    check.onchange=()=>{if(check.checked){if(!g.members.includes(j.id))g.members.push(j.id)}else g.members=g.members.filter(id=>id!==j.id);updateCount();refreshMutexRules()};
    item.append(check,dot,text);if(!j.enabled)item.append(el("small","cl-hint",t("Disabled","已禁用")));list.append(item);
   }
   if(!list.children.length)list.append(el("p","cl-hint",t("No Jobs Yet.","尚无任务。")));updateCount();
  }
  controls.append(all,clear);memberHead.append(el("span","cl-label",t("Member Jobs","组内任务")),controls);members.append(memberHead,list);body.append(members);renderList();card.append(header,body);frag.append(card);
 }
 if(!mutexGroups.length)frag.append(el("p","cl-hint",t("No groups yet. Jobs may overlap until you create a rule.","尚未创建互斥组。未配置规则的任务允许重叠。")));
 $("mutex-groups").replaceChildren(frag);$("add-mutex").disabled=mutexGroups.length>=MAX_GROUPS;
}
$("add-mutex").onclick=()=>{if(mutexGroups.length>=MAX_GROUPS)return;const g={id:groupId(),name:"",members:[],collapsed:false};mutexGroups.push(g);$("mutex-panel").open=true;renderMutexGroups();save();document.getElementById(g.id+"-name")?.focus()};
function autoColor(existing=jobs){const used=new Set(existing.map(j=>j.color.toLowerCase()));for(const c of palette)if(!used.has(c))return c;for(let i=0;i<360;i++){const h=((i*137.508)%360)/60,c=.52,x=c*(1-Math.abs(h%2-1)),a=h<1?[c,x,0]:h<2?[x,c,0]:h<3?[0,c,x]:h<4?[0,x,c]:h<5?[x,0,c]:[c,0,x];const hex="#"+a.map(v=>Math.round((v+.24)*255).toString(16).padStart(2,"0")).join("");if(!used.has(hex))return hex;}return palette[existing.length%palette.length];}
function addJobs(list){
 const room=MAX_JOBS-jobs.length;if(!list.length||list.length>room){$("jobs-status").textContent=t("Maximum 50 jobs. No jobs added.","最多 50 个任务，未添加任何任务。");return false;}
 if(list.some(j=>!["linux","spring","quartz"].includes(j.mode))){$("jobs-status").textContent=t("An explicit Cron Dialect is required for every job.","每个任务都必须指定 Cron 方言。");return false;}
 const plan=CronLensBulk.groupPlan(list,mutexGroups,MAX_GROUPS);
 if(plan.errors.length){const e=plan.errors[0];$("jobs-status").textContent=t(e.message,e.zh);return false;}
 const nextJobs=jobs.slice(),nextGroups=mutexGroups.map(g=>({...g,members:g.members.slice()})),byName=new Map(plan.existing.map(g=>[g.name,nextGroups.find(x=>x.id===g.id)]));
 for(const name of plan.newNames){const g={id:groupId(),name,members:[],collapsed:true};nextGroups.push(g);byName.set(name,g);}
 for(const j of list){
  const item=newJob(j.expr.slice(0,512),j.mode,nextJobs.length);Object.assign(item,{name:j.name||"",duration:j.duration??0,unit:j.unit||"m",reentrant:j.reentrant!==false});item.color=autoColor(nextJobs);nextJobs.push(item);
  for(const name of j.groups||[]){const g=byName.get(name);if(!g.members.includes(item.id))g.members.push(item.id);}
 }
 jobs=nextJobs;mutexGroups=nextGroups;save();renderJobs();refreshTracks();fit();return true;
}
$("add-one").onclick=()=>{
 if(!addJobs([{expr:"",mode:"spring"}]))return;
 const id=jobs[jobs.length-1].id;
 requestAnimationFrame(()=>{const card=refs.get(id)?.row;if(card?.isConnected)card.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"center",inline:"nearest"});});
};
$("reset-jobs").onclick=()=>CronLensDialogs.open($("reset-dialog"));
$("reset-cancel").onclick=()=>$("reset-dialog").close();
$("reset-confirm").onclick=()=>{
 $("reset-dialog").close();
 if(changeTimer){clearTimeout(changeTimer);changeTimer=0;}
 ++fitVersion;++rangeVersion;++overviewVersion;cancelMotion();navGesture=null;overview=null;overviewPending=null;mainSeries=null;
 jobs=defaultJobs();mutexGroups=defaultMutexGroups(jobs);parsed.clear();$("mutex-panel").open=false;
 data={events:[],truncated:[],overlap:{regions:[],points:[],max:0},mutexConflicts:[],from:0,to:0};
 $("overview-status").textContent="";save();renderJobs();refreshTracks();updateSummary();fit();$("reset-jobs").focus();
};
CronLensBulkUI.bind({capacity:()=>MAX_JOBS-jobs.length,groups:()=>mutexGroups,maxGroups:MAX_GROUPS,add:addJobs,exportJobs:()=>CronLensBulk.exportDefinitions(jobs.map(j=>({...j,name:j.name.trim()?j.name:label(j)})),mutexGroups)});
const zoneCities=[["Honolulu","檀香山","Pacific/Honolulu"],["Anchorage","安克雷奇","America/Anchorage"],["Vancouver","温哥华","America/Vancouver"],["Los Angeles","洛杉矶","America/Los_Angeles"],["San Francisco","旧金山","America/Los_Angeles"],["Denver","丹佛","America/Denver"],["Mexico City","墨西哥城","America/Mexico_City"],["Chicago","芝加哥","America/Chicago"],["Toronto","多伦多","America/Toronto"],["New York","纽约","America/New_York"],["Miami","迈阿密","America/New_York"],["Bogotá","波哥大","America/Bogota"],["Lima","利马","America/Lima"],["Santiago","圣地亚哥","America/Santiago"],["Buenos Aires","布宜诺斯艾利斯","America/Argentina/Buenos_Aires"],["São Paulo","圣保罗","America/Sao_Paulo"],["Reykjavík","雷克雅未克","Atlantic/Reykjavik"],["London","伦敦","Europe/London"],["Dublin","都柏林","Europe/Dublin"],["Lisbon","里斯本","Europe/Lisbon"],["Madrid","马德里","Europe/Madrid"],["Paris","巴黎","Europe/Paris"],["Brussels","布鲁塞尔","Europe/Brussels"],["Amsterdam","阿姆斯特丹","Europe/Amsterdam"],["Berlin","柏林","Europe/Berlin"],["Zurich","苏黎世","Europe/Zurich"],["Rome","罗马","Europe/Rome"],["Warsaw","华沙","Europe/Warsaw"],["Stockholm","斯德哥尔摩","Europe/Stockholm"],["Athens","雅典","Europe/Athens"],["Istanbul","伊斯坦布尔","Europe/Istanbul"],["Moscow","莫斯科","Europe/Moscow"],["Cairo","开罗","Africa/Cairo"],["Johannesburg","约翰内斯堡","Africa/Johannesburg"],["Nairobi","内罗毕","Africa/Nairobi"],["Dubai","迪拜","Asia/Dubai"],["Karachi","卡拉奇","Asia/Karachi"],["New Delhi","新德里","Asia/Kolkata"],["Kathmandu","加德满都","Asia/Kathmandu"],["Dhaka","达卡","Asia/Dhaka"],["Bangkok","曼谷","Asia/Bangkok"],["Ho Chi Minh City","胡志明市","Asia/Ho_Chi_Minh"],["Jakarta","雅加达","Asia/Jakarta"],["Singapore","新加坡","Asia/Singapore"],["Kuala Lumpur","吉隆坡","Asia/Kuala_Lumpur"],["Beijing","北京","Asia/Shanghai"],["Shanghai","上海","Asia/Shanghai"],["Guangzhou","广州","Asia/Shanghai"],["Hong Kong","香港","Asia/Hong_Kong"],["Taipei","台北","Asia/Taipei"],["Seoul","首尔","Asia/Seoul"],["Tokyo","东京","Asia/Tokyo"],["Sydney","悉尼","Australia/Sydney"],["Auckland","奥克兰","Pacific/Auckland"]];
function utcLabel(ms){const n=Math.round(ms/60000),a=Math.abs(n);return "UTC"+(n<0?"-":"+")+String(Math.floor(a/60)).padStart(2,"0")+":"+String(a%60).padStart(2,"0");}
function zoneOptions(now=Date.now(),selectedZone=zone){
 const entries=zoneCities.map(([en,cn,z],i)=>({en,cn,z,i})).filter(c=>validZone(c.z)).map(({en,cn,z,i})=>({id:"city:"+i,zone:z,city:t(en,cn),offset:E.offset(now,z)}));
 if(E.fixedOffset(selectedZone)===null&&selectedZone!=="UTC"&&!entries.some(e=>e.zone===selectedZone))entries.push({id:"saved:"+selectedZone,zone:selectedZone,city:selectedZone.replaceAll("_"," "),offset:E.offset(now,selectedZone)});
 entries.sort((a,b)=>a.offset-b.offset||a.city.localeCompare(b.city,loc()));
 const offsets=[...Array.from({length:27},(_,i)=>(i-12)*60),-570,-210,210,270,330,345,390,525,570,630,765];
 const savedFixed=E.fixedOffset(selectedZone);if(savedFixed!==null)offsets.push(savedFixed/60000);
 const fixed=[...new Set(offsets)].sort((a,b)=>a-b).map(n=>({id:n===0?"UTC":utcLabel(n*60000),zone:n===0?"UTC":utcLabel(n*60000),city:utcLabel(n*60000)}));
 return {entries,fixed};
}
let cityChoice=initialZone.city;
function zoneDisplayText(z,mode,choice,now=Date.now()){
 const offset=utcLabel(E.offset(now,z));
 if(E.fixedOffset(z)!==null||z==="UTC")return offset;
 const city=mode==="manual"?zoneOptions(now,z).entries.find(e=>e.id===choice&&e.zone===z)?.city:null;
 return (city||z.replaceAll("_"," "))+" ("+offset+")";
}
function renderZoneNote(){
 const o=$("zone").selectedOptions[0];if(!o)return;
 $("zone-note").textContent=o.value==="auto"?t("Automatically follows your browser’s time zone.","自动跟随浏览器时区。"):E.fixedOffset(o.dataset.zone)!==null||o.dataset.zone==="UTC"?t("Fixed UTC offset; no daylight saving changes.","固定 UTC 偏移，不随夏令时变化。"):t("Uses the selected time zone’s daylight saving rules.","使用所选时区的夏令时规则。");
}
function renderZoneOptions(draft=null){
 const selectedZone=draft?.zone||zone,choice=draft?.id||cityChoice,mode=draft?.mode||zoneMode;
 const {entries,fixed}=zoneOptions(Date.now(),selectedZone),select=$("zone"),cityGroup=el("optgroup"),fixedGroup=el("optgroup");
 const detected=browserZone(),auto=el("option","",t("Auto (Browser)","自动（浏览器）")+" · "+zoneDisplayText(detected,"auto",""));auto.value="auto";auto.dataset.zone=detected;
 cityGroup.label=t("Cities","城市");fixedGroup.label=t("Fixed UTC Offsets","固定 UTC 偏移");
 for(const item of entries){const o=el("option","",item.city+" ("+utcLabel(item.offset)+")");o.value=item.id;o.dataset.zone=item.zone;cityGroup.append(o);}
 for(const item of fixed){const o=el("option","",item.city);o.value=item.id;o.dataset.zone=item.zone;fixedGroup.append(o);}
 select.replaceChildren(auto,cityGroup,fixedGroup);
 const preferred=entries.find(e=>e.id===choice&&e.zone===selectedZone)||entries.find(e=>e.zone===selectedZone&&(selectedZone!=="Asia/Shanghai"||e.city===t("Shanghai","上海")))||entries.find(e=>e.zone===selectedZone);
 select.value=mode==="auto"?"auto":preferred?.id||fixed.find(e=>e.zone===selectedZone||E.fixedOffset(selectedZone)===0&&e.zone==="UTC")?.id||"UTC";
 setLabel(select,"Schedule Time Zone","调度时区");renderZoneNote();
}
function renderZones(){
 const current=$("zone-current"),edit=$("zone-edit"),select=$("zone"),o=select.selectedOptions[0];
 current.textContent=zoneDisplayText(zone,zoneMode,cityChoice);current.title=(zoneMode==="auto"?t("Auto (Browser)","自动（浏览器）"):t("Manual","手动"))+" · "+current.textContent;
 edit.title=t("Edit Time Zone","编辑时区");setLabel(edit,"Edit Time Zone","编辑时区");
 renderZoneOptions($("zone-dialog").open&&o?{mode:o.value==="auto"?"auto":"manual",zone:o.dataset.zone,id:o.value}:null);
}
function commitZone(mode,z,choice){
 const next=mode==="auto"?browserZone():z;if(!validZone(next))return false;
 const changed=next!==zone;zone=next;zoneMode=mode;cityChoice=mode==="manual"?choice:"";save();renderZones();
 if(changed){++overviewVersion;overview=null;overviewPending=null;mainSeries=null;data={events:[],truncated:[],overlap:{regions:[],points:[],max:0},mutexConflicts:[],from:0,to:0};updateSummary();fit();}
 return true;
}
$("zone-edit").onclick=()=>{renderZoneOptions();CronLensDialogs.open($("zone-dialog"));};
$("zone").onchange=renderZoneNote;
$("zone-cancel").onclick=()=>$("zone-dialog").close();
$("zone-apply").onclick=()=>{const o=$("zone").selectedOptions[0];if(!o)return;const mode=o.value==="auto"?"auto":"manual";if(commitZone(mode,o.dataset.zone,o.value))$("zone-dialog").close();};
function refreshBrowserZone(){if(document.visibilityState==="hidden")return;const detected=browserZone();if(zoneMode==="auto"&&detected!==zone)commitZone("auto",detected,"");else renderZones();}
window.addEventListener("focus",refreshBrowserZone);
document.addEventListener("visibilitychange",refreshBrowserZone);
let worker,req=0;const pending=new Map();
try{worker=new Worker("./worker.js?v=20261229-30");worker.onmessage=({data:m})=>{const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Object.assign(Error(m.error),{zh:m.zh})):p.resolve(m)};worker.onerror=e=>{for(const p of pending.values())p.reject(Error(e.message||"Worker failed"));pending.clear();worker=null};}catch{}
function work(type,payload){return new Promise((resolve,reject)=>{if(!worker){reject(Object.assign(Error("Background worker unavailable. Reload the page."),{zh:"后台计算线程不可用，请刷新页面。"}));return;}const id=++req;pending.set(id,{resolve,reject});worker.postMessage({id,type,...payload});});}
const canvas=$("chart"),wrap=$("chart-wrap"),ctx=canvas.getContext("2d");
const hatch=document.createElement("canvas");hatch.width=hatch.height=10;const hatchCtx=hatch.getContext("2d");hatchCtx.strokeStyle="#c18b3155";hatchCtx.lineWidth=1;hatchCtx.beginPath();hatchCtx.moveTo(-1,10);hatchCtx.lineTo(10,-1);hatchCtx.stroke();
let ROW=timelinePrefs.row;const HEAD=38;let autoMode=true,tracks=[],view={start:Date.now(),span:DAY},data={events:[],truncated:[],overlap:{regions:[],points:[],max:0},mutexConflicts:[],from:0,to:0},rangeVersion=0,fitVersion=0;
let motion=0,panFrame=0,wheelTimer=0,pointers=new Map(),gesture=null;
const spans=[10000,30000,60000,300000,900000,1800000,3600000,7200000,21600000,43200000,DAY,2*DAY,7*DAY,14*DAY,30*DAY,90*DAY,180*DAY,MAX_SPAN];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function setView(start,span){span=clamp(span,MIN_SPAN,MAX_SPAN);view={start:clamp(start,MIN_DATE,MAX_DATE-span),span};}
function durationText(ms){const pairs=[[DAY,"d","天"],[3600000,"h","小时"],[60000,"Min","分钟"],[1000,"s","秒"]];for(const [u,a,b] of pairs)if(ms>=u)return (+((ms/u).toFixed(1)))+" "+t(a,b);return "0 "+t("s","秒")}
const dateMonths=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],datePad=n=>String(n).padStart(2,"0");
function datePart(p,kind="full"){
 const day=datePad(p.day),month=dateMonths[p.month-1],year=String(p.year).padStart(4,"0");
 return kind==="full"?day+"-"+month+"-"+year:day+month+(kind==="year4"?year:kind==="year2"?year.slice(-2):"");
}
function timePart(p,seconds=true){return datePad(p.hour)+":"+datePad(p.minute)+(seconds?":"+datePad(p.second):"");}
function dateFmt(ms,seconds=true,z=zone){const p=E.parts(ms,z);return datePart(p)+" "+timePart(p,seconds);}
function rangeParts(a,b,kind,seconds){return datePart(a,kind)+" "+timePart(a,seconds)+" → "+datePart(b,kind)+" "+timePart(b,seconds);}
function fitRange(start,end,width,measure,z=zone,minKind="short"){
 const a=E.parts(start,z),b=E.parts(end,z),seconds=end-start<3600000,year=a.year===b.year?String(a.year):a.year+" → "+b.year;
 const kinds=["full","year4","year2","short"],last=kinds.indexOf(minKind);
 const candidates=kinds.slice(0,last+1).map(kind=>({kind,text:rangeParts(a,b,kind,kind==="full"||seconds)}));
 const chosen=width>0?candidates.find(c=>measure(c.text)<=width):null;
 return {...(chosen||candidates[candidates.length-1]),year};
}
function fitAxisLabel(ms,step,width,measure,z=zone,minKind="short"){
 const p=E.parts(ms,z),time=timePart(p,step<60000),kinds=["year4","year2","short"],last=kinds.indexOf(minKind);
 const candidates=kinds.slice(0,last+1).map(kind=>({date:datePart(p,kind),time,kind}));
 return candidates.find(c=>Math.max(measure(c.date),measure(c.time))<=width)||candidates[candidates.length-1];
}
function localInput(ms){const p=E.parts(ms,zone),pad=n=>String(n).padStart(2,"0");return p.year+"-"+pad(p.month)+"-"+pad(p.day)+"T"+pad(p.hour)+":"+pad(p.minute)}
function renderZoom(){const z=$("zoom");const options=[...new Set([...spans,Math.round(view.span)])].sort((a,b)=>a-b);z.replaceChildren(...options.map(s=>{const o=el("option","",durationText(s));o.value=String(s);return o}));z.value=String(Math.round(view.span));renderWindowLabel();$("range-start").value=localInput(view.start);}
function legend(j){const n=el("span","cl-dot");n.dataset.jobId=j.id;n.dataset.duration=String(Number(j.duration)*units[j.unit]>0);n.style.backgroundColor=j.color;n.setAttribute("aria-hidden","true");return n;}
function updateLegendShapes(j){const hasDuration=String(Number(j.duration)*units[j.unit]>0);for(const n of document.querySelectorAll(".cl-dot[data-job-id]"))if(n.dataset.jobId===j.id){n.dataset.duration=hasDuration;n.style.backgroundColor=j.color;}const a=refs.get(j.id);if(a)a.row.dataset.duration=hasDuration;}
function refreshTracks(){tracks=jobs.filter(j=>j.enabled&&validate(j).cron);const labels=tracks.map(j=>{const l=el("div","cl-track-label"),dot=legend(j),name=el("span","",label(j));l.title=j.expr;l.append(dot,name);return l});$("track-labels").replaceChildren(...labels);resize();}
function resize(){const w=Math.max(1,wrap.clientWidth),h=HEAD+ROW*Math.max(1,tracks.length),dpr=Math.min(2,window.devicePixelRatio||1);canvas.style.height=h+"px";canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);renderWindowLabel();draw();}
const axisSteps=[1000,2000,5000,10000,15000,30000,60000,120000,300000,600000,900000,1800000,3600000,7200000,10800000,21600000,43200000,DAY,2*DAY,7*DAY,14*DAY,30*DAY,90*DAY,180*DAY,365*DAY,730*DAY];
function timelineTicks(st,en,width,z=zone){
 const span=en-st;if(!(span>0&&width>0))return {major:[],minor:[],step:60000};
 const target=span/Math.max(1,width/76),step=axisSteps.find(s=>s>=target)||axisSteps[axisSteps.length-1];
 const small=axisSteps.filter(s=>s<step&&step%s===0&&s/step>=1/8&&s/span*width>=9).sort((a,b)=>a-b)[0]||step;
 // Anchor to local wall-clock boundaries and check actual offsets across DST changes.
 const offsets=new Set();const samples=Math.min(16,Math.max(1,Math.ceil(span/(14*DAY))));
 for(let i=0;i<=samples;i++)offsets.add(E.offset(st+span*i/samples,z));
 const major=new Set(),minor=new Set();
 for(const off of offsets){
  const first=Math.ceil((st+off)/small)*small;
  for(let wall=first;wall<=en+off;wall+=small){
   const ms=wall-off;if(ms<st||ms>en||E.offset(ms,z)!==off)continue;
   (wall%step===0?major:minor).add(ms);
  }
 }
 return {major:[...major].sort((a,b)=>a-b),minor:[...minor].sort((a,b)=>a-b),step};
}
function drawTimeAxis(g,st,en,w,baseY,gridBottom,side="top"){
 const c=colors(),ticks=timelineTicks(st,en,w),x=ms=>(ms-st)/(en-st)*w,top=side==="top";
 g.save();g.lineWidth=1;g.strokeStyle=c.line;g.fillStyle=c.muted;g.font="10px system-ui";g.textBaseline="top";
 for(const ms of ticks.minor){const px=x(ms);g.beginPath();g.moveTo(px,baseY+(top?-4:0));g.lineTo(px,baseY+(top?0:4));g.stroke();}
 let lastRight=-Infinity;
 const measure=s=>g.measureText(s).width,slot=Math.max(1,Math.min(w-4,(ticks.step/(en-st))*w-9));
 const minKind=E.parts(st,zone).year===E.parts(en,zone).year?"short":"year2";
 for(const ms of ticks.major){
  const px=x(ms);g.beginPath();g.moveTo(px,baseY+(top?-7:0));g.lineTo(px,top?gridBottom:baseY+7);g.stroke();
  const label=fitAxisLabel(ms,ticks.step,slot,measure,zone,minKind),lw=Math.max(measure(label.date),measure(label.time));
  if(lw+4>w)continue;
  const left=clamp(px-lw/2,2,w-lw-2);
  if(left<lastRight+7)continue;
  g.textAlign="center";g.fillText(label.date,left+lw/2,top?baseY-33:baseY+8);g.fillText(label.time,left+lw/2,top?baseY-21:baseY+20);lastRight=left+lw;
 }
 g.restore();
}
function draw(){
 if(!ctx)return;const w=Math.max(1,wrap.clientWidth),h=HEAD+ROW*Math.max(1,tracks.length),st=view.start,en=st+view.span,x=ms=>(ms-st)/view.span*w;
 const style=getComputedStyle(document.documentElement),muted=style.getPropertyValue("--muted").trim(),line=style.getPropertyValue("--line").trim(),ink=style.getPropertyValue("--ink").trim();
 drawAnalysis();ctx.clearRect(0,0,w,h);ctx.font="11px system-ui";ctx.textBaseline="middle";
 ctx.strokeStyle=line;ctx.fillStyle=muted;ctx.lineWidth=1;
 drawTimeAxis(ctx,st,en,w,HEAD,timelinePrefs.grid?h:HEAD);
 if(timelinePrefs.grid)for(let i=0;i<=tracks.length;i++){ctx.beginPath();ctx.moveTo(0,HEAD+i*ROW);ctx.lineTo(w,HEAD+i*ROW);ctx.stroke();}
 if(!tracks.length){ctx.fillStyle=muted;ctx.fillText(t("No enabled valid jobs","没有启用的有效任务"),10,HEAD+22);return;}
 ctx.save();ctx.beginPath();ctx.rect(0,HEAD,w,h-HEAD);ctx.clip();
 for(const q of data.overlap.regions){if(q.end<=st||q.start>=en)continue;const a=Math.max(0,x(q.start)),b=Math.min(w,x(q.end));ctx.fillStyle="#dba83b20";ctx.fillRect(a,HEAD,Math.max(1,b-a),h-HEAD);ctx.fillStyle=ctx.createPattern(hatch,"repeat");ctx.fillRect(a,HEAD,Math.max(1,b-a),h-HEAD);}
 for(const q of data.overlap.points){if(q.time<st||q.time>=en)continue;ctx.fillStyle="#dba83b90";ctx.fillRect(x(q.time)-1,HEAD,2,h-HEAD);}
 for(const g of data.mutexConflicts||[]){for(const q of g.regions){if(q.end<=st||q.start>=en)continue;const a=Math.max(0,x(q.start)),b=Math.min(w,x(q.end));ctx.fillStyle="#d64c523b";ctx.fillRect(a,HEAD,Math.max(1,b-a),h-HEAD);}for(const q of g.points){if(q.time<st||q.time>=en)continue;ctx.fillStyle="#d64c52";ctx.fillRect(x(q.time)-1,HEAD,2,h-HEAD);}}
 const index=new Map(tracks.map((j,i)=>[j.id,{i,color:j.color}]));
 for(const e of data.events){const row=index.get(e.id);if(!row||e.end<st||e.start>=en)continue;const y=HEAD+row.i*ROW+ROW/2,a=x(e.start);ctx.fillStyle=row.color;
  if(e.end>e.start){const l=Math.max(0,a),r=Math.min(w,x(e.end));if(r>l){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(l,y-7,Math.max(2,r-l),14,Math.min(3,(r-l)/2));else ctx.rect(l,y-7,Math.max(2,r-l),14);ctx.fill();}}
  else if(a>=0&&a<=w){ctx.beginPath();ctx.arc(a,y,3.6,0,Math.PI*2);ctx.fill();}
 }
 const now=Date.now();if(now>=st&&now<en){ctx.strokeStyle=ink;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(x(now),HEAD);ctx.lineTo(x(now),h);ctx.stroke();ctx.setLineDash([])}
 ctx.restore();
 // Clearly distinguish unloaded area while dragging instead of suggesting no events.
 ctx.fillStyle="#8291a51a";if(st<data.from)ctx.fillRect(0,HEAD,Math.min(w,x(data.from)),h-HEAD);if(en>data.to){const a=Math.max(0,x(data.to));ctx.fillRect(a,HEAD,w-a,h-HEAD);}
}
function renderMutexConflicts(count,lower){
 const target=$("mutex-conflicts");target.replaceChildren();$("mutex-conflict-heading").textContent=t("Execution Conflicts","执行冲突")+" ("+(lower?"≥ ":"")+count+")";
 const all=(data.mutexConflicts||[]).flatMap(g=>[...g.regions.map(q=>({...q,groupId:g.id,kind:g.kind,point:false})),...g.points.map(q=>({start:q.time,end:q.time,count:q.count,groupId:g.id,kind:g.kind,point:true}))]).sort((a,b)=>a.start-b.start);
 if(!all.length){target.append(el("p","cl-hint",!mutexGroups.some(g=>g.members.length)&&!jobs.some(j=>j.reentrant===false)?t("No conflict rules configured.","尚未配置冲突规则。"):lower?t("No violation found in sampled data.","已计算数据中未发现互斥冲突。"):t("No conflicts in this window.","当前窗口没有执行冲突。")));return;}
 const outer=el("div","cl-conflicts"),table=el("table"),thead=el("thead"),header=el("tr");for(const s of [t("Rule","规则"),t("Time Range","时间范围"),t("Runs","执行数"),t("Jobs","任务")])header.append(el("th","",s));thead.append(header);table.append(thead);
 const body=el("tbody");for(const q of all.slice(0,50)){const group=q.kind==="reentry"?null:mutexGroups.find(g=>g.id===q.groupId),job=q.kind==="reentry"?jobs.find(j=>j.id===q.groupId):null;if(!group&&!job)continue;const ruleName=job?t("Non-Reentrant: ","不可重入：")+label(job):mutexLabel(group),ids=new Set(job?[job.id]:group.members),involved=[...new Set(data.events.filter(e=>ids.has(e.id)&&(e.end>e.start?e.start<=(q.point?q.start:q.end-1)&&e.end>q.start:q.point&&e.start===q.start)).map(e=>e.id))].map(id=>jobs.find(j=>j.id===id)).filter(Boolean).map(j=>label(j));
 const row=el("tr"),cell=el("td"),link=button(dateFmt(q.start)+(q.point?"":" → "+dateFmt(q.end)),()=>{userView();const span=clamp(Math.max(view.span/8,(q.end-q.start)*3,MIN_SPAN),MIN_SPAN,MAX_SPAN);setView((q.start+q.end)/2-span/2,span);loadRange();wrap.focus({preventScroll:true})},"cl-overlap-link");cell.append(link);row.append(el("td","",ruleName),cell,el("td","",String(q.count)),el("td","",involved.join(", ")));body.append(row);}
 table.append(body);outer.append(table);target.append(outer);if(all.length>50)target.append(el("p","cl-hint",t("First 50 conflicts shown. Zoom in for details.","仅展示前 50 条执行冲突，放大查看详情。")));
}
function updateSummary(){
 const o=data.overlap,overlaps=o.regions.length+o.points.length,lower=data.truncated.length>0,violations=(data.mutexConflicts||[]).reduce((n,g)=>n+g.regions.length+g.points.length,0);
 const metrics=[[t("Triggers","触发次数"),data.events.filter(e=>e.start>=data.from&&e.start<data.to).length],[t("Overlaps","重叠"),overlaps],[t("Peak Runs","并发峰值"),o.max],[t("Conflicts","冲突"),violations]];
 $("summary").replaceChildren(...metrics.map(([caption,value],i)=>{const box=el("div","cl-metric"+(i===3&&value?" warn":i===1&&value?" cl-overlap-metric":""));box.append(el("strong","cl-metric-value",(lower?"≥ ":"")+value),el("span","cl-metric-label",caption));return box}));
 renderMutexConflicts(violations,lower);
 $("overlap-heading").textContent=t("Execution Overlaps","执行重叠")+" ("+(lower?"≥ ":"")+overlaps+")";
 const all=[...o.regions.map(q=>({...q,point:false})),...o.points.map(q=>({start:q.time,end:q.time,count:q.count,point:true}))].sort((a,b)=>a.start-b.start),div=$("conflicts");div.replaceChildren();
 if(!all.length){div.append(el("p","cl-hint",lower?t("No overlap found in the sampled data.","已计算数据中未发现重叠。"):t("No overlapping executions in this window.","当前窗口内没有执行重叠。")));return;}
 const outer=el("div","cl-conflicts"),table=el("table"),head=el("thead"),tr=el("tr");for(const v of [t("Time Range","时间范围"),t("Runs","执行数"),t("Jobs","任务")])tr.append(el("th","",v));head.append(tr);table.append(head);
 const body=el("tbody");for(const q of all.slice(0,50)){const row=el("tr"),involved=[...new Set(data.events.filter(e=>e.end>e.start?e.start<=q.start&&e.end>q.start:e.start===q.start).map(e=>e.id))].map(id=>jobs.find(j=>j.id===id)).filter(Boolean).map(j=>label(j));
 const cell=el("td"),link=button(dateFmt(q.start)+(q.point?"":" → "+dateFmt(q.end)),()=>{userView();const span=clamp(Math.max(view.span/8,(q.end-q.start)*3,MIN_SPAN),MIN_SPAN,MAX_SPAN);setView((q.start+q.end)/2-span/2,span);loadRange();wrap.focus({preventScroll:true})},"cl-overlap-link");cell.append(link);row.append(cell,el("td","",String(q.count)),el("td","",involved.join(", ")));body.append(row)}table.append(body);outer.append(table);div.append(outer);if(all.length>50)div.append(el("p","cl-hint",t("First 50 overlaps shown. Zoom in for details.","仅展示前 50 条重叠，放大查看详情。")));
}
function cancelMotion(){if(motion)cancelAnimationFrame(motion);if(panFrame)cancelAnimationFrame(panFrame);if(wheelTimer)clearTimeout(wheelTimer);motion=panFrame=wheelTimer=0;gesture=null;pointers.clear();}
async function loadRange(){
 const version=++rangeVersion;const from=Math.floor(view.start),to=Math.ceil(view.start+view.span);renderZoom();$("timeline-status").textContent=t("Calculating schedule…","正在计算调度…");
 try{const result=await work("range",{jobs:activeJobs(),from,to,zone,mutexGroups:mutexRules()});if(version!==rangeVersion)return;data=result;mainSeries=CronLensTimeline.series(data.events,data.from,data.to);updateSummary();draw();refreshOverview();$("timeline-status").textContent=result.truncated.length?t("Dense schedule: up to 2,500 triggers per job per window, plus carry-in. Counts and conflicts are lower bounds; zoom in for complete results.","任务过密：每项任务每个窗口最多计算 2,500 次触发，另计跨入窗口的执行。次数及冲突为下限，请放大以查看完整结果。"):"";}
 catch(e){if(version===rangeVersion){$("timeline-status").textContent=zh()?e.zh||e.message:e.message;}}
}
async function fit(){autoMode=true;cancelMotion();const ver=++fitVersion;++rangeVersion;const now=Date.now();$("timeline-status").textContent=t("Finding a useful range…","正在寻找合适的时间范围…");try{const r=await work("fit",{jobs:activeJobs(),now,zone});if(ver!==fitVersion)return;setView(r.start,r.span);await loadRange()}catch(e){if(ver===fitVersion)$("timeline-status").textContent=zh()?e.zh||e.message:e.message}}
function zoomBy(factor,at=.5){const anchor=view.start+view.span*at,span=clamp(view.span*factor,MIN_SPAN,MAX_SPAN);setView(anchor-span*at,span);}
function userView(){autoMode=false;++fitVersion;++rangeVersion;cancelMotion();}
$("prev-window").onclick=()=>{userView();setView(view.start-view.span,view.span);loadRange()};$("next-window").onclick=()=>{userView();setView(view.start+view.span,view.span);loadRange()};
$("auto-fit").onclick=fit;$("now").onclick=()=>{userView();setView(Date.now(),view.span);loadRange()};$("zoom-in").onclick=()=>{userView();zoomBy(.5);loadRange()};$("zoom-out").onclick=()=>{userView();zoomBy(2);loadRange()};
$("zoom").onchange=()=>{userView();zoomBy(Number($("zoom").value)/view.span);loadRange()};
$("jump").onclick=()=>{const v=$("range-start").value,m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(v);if(!m)return;const [y,mo,d,h,mi]=m.slice(1).map(Number),wall=Date.UTC(y,mo-1,d,h,mi),offsets=new Set([-2,-1,0,1,2].map(n=>E.offset(wall+n*DAY,zone)));const choices=[...offsets].map(o=>wall-o).filter(ms=>localInput(ms)===v).sort((a,b)=>a-b);if(!choices.length){$("timeline-status").textContent=t("This local time does not exist.","该当地时间不存在。");return;}userView();setView(choices[0],view.span);loadRange()};
function preview(){if(!panFrame)panFrame=requestAnimationFrame(()=>{panFrame=0;draw();renderWindowLabel()})}
function startGesture(){const a=[...pointers.values()];gesture={start:view.start,span:view.span,x:a[0].x,samples:[{x:a[0].x,ts:a[0].ts}],distance:a.length===2?Math.abs(a[1].x-a[0].x):0,mid:a.length===2?(a[0].x+a[1].x)/2:0};}
wrap.addEventListener("pointerdown",ev=>{if(ev.button!==0||pointers.size>=2)return;ev.preventDefault();if(!pointers.size){userView();$("timeline-status").textContent=t("Moving timeline…","正在移动时间轴…");}wrap.setPointerCapture(ev.pointerId);pointers.set(ev.pointerId,{x:ev.clientX,ts:ev.timeStamp});startGesture();$("chart-tip").hidden=true;});
wrap.addEventListener("pointermove",ev=>{if(!pointers.has(ev.pointerId)||!gesture)return;const rect=wrap.getBoundingClientRect(),width=Math.max(1,rect.width);pointers.set(ev.pointerId,{x:ev.clientX,ts:ev.timeStamp});const a=[...pointers.values()],g=gesture;
 if(a.length===2){const dist=Math.max(8,Math.abs(a[1].x-a[0].x)),mid=(a[0].x+a[1].x)/2,span=clamp(g.span*Math.max(8,g.distance)/dist,MIN_SPAN,MAX_SPAN),anchor=g.start+(g.mid-rect.left)/width*g.span;setView(anchor-(mid-rect.left)/width*span,span);}
 else{setView(g.start-(a[0].x-g.x)/width*g.span,g.span);g.samples.push(a[0]);while(g.samples.length>2&&g.samples[1].ts<ev.timeStamp-100)g.samples.shift();}
 preview();
});
function finishPan(ev,cancel=false){if(!pointers.has(ev.pointerId)||!gesture)return;const g=gesture;pointers.delete(ev.pointerId);if(pointers.size){startGesture();return;}gesture=null;const last=g.samples[g.samples.length-1],first=g.samples[0],dt=last.ts-first.ts,v=!cancel&&dt>=8&&ev.timeStamp-last.ts<90?clamp(-(last.x-first.x)/dt,-3,3):0;
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||Math.abs(v)<.05){loadRange();return;}
 const start=view.start,span=view.span,distance=v*240/Math.max(1,wrap.clientWidth)*span,duration=Math.min(900,Math.max(220,Math.abs(v)*280));let began=null;
 function frame(now){if(began===null)began=now;const p=Math.min(1,(now-began)/duration);setView(start+distance*(1-(1-p)**3),span);preview();if(p<1)motion=requestAnimationFrame(frame);else{motion=0;loadRange();}}motion=requestAnimationFrame(frame);
}
wrap.addEventListener("pointerup",ev=>finishPan(ev));wrap.addEventListener("pointercancel",ev=>finishPan(ev,true));wrap.addEventListener("lostpointercapture",ev=>finishPan(ev,true));
wrap.addEventListener("wheel",ev=>{if(pointers.size||!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&Math.abs(ev.deltaX)<=Math.abs(ev.deltaY))return;ev.preventDefault();autoMode=false;++fitVersion;++rangeVersion;if(motion)cancelAnimationFrame(motion);motion=0;const rect=wrap.getBoundingClientRect();if(ev.ctrlKey||ev.metaKey)zoomBy(Math.exp(clamp(ev.deltaY,-100,100)*.005),clamp((ev.clientX-rect.left)/rect.width,0,1));else setView(view.start+(ev.deltaX||ev.deltaY)/rect.width*view.span,view.span);preview();if(wheelTimer)clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheelTimer=0;loadRange()},150);},{passive:false});
wrap.addEventListener("keydown",ev=>{if(!["ArrowLeft","ArrowRight","+","=","-","Home"].includes(ev.key))return;ev.preventDefault();if(ev.key==="Home"){$("now").click();return;}userView();if(ev.key==="+"||ev.key==="=")zoomBy(.5);else if(ev.key==="-")zoomBy(2);else setView(view.start+(ev.key==="ArrowLeft"?-.25:.25)*view.span,view.span);loadRange()});
wrap.addEventListener("pointermove",ev=>{if(pointers.size||motion||ev.pointerType==="touch")return;const rect=wrap.getBoundingClientRect(),x=ev.clientX-rect.left,y=ev.clientY-rect.top,j=tracks[Math.floor((y-HEAD)/ROW)],tip=$("chart-tip");if(!j){tip.hidden=true;return;}const ms=view.start+x/rect.width*view.span,tolerance=8/rect.width*view.span;let e=data.events.find(q=>q.id===j.id&&ms>=q.start-tolerance&&ms<=q.end+tolerance);if(!e){tip.hidden=true;return;}tip.textContent=label(j)+"\n"+dateFmt(e.start)+(e.end>e.start?"\n"+t("Ends: ","结束：")+dateFmt(e.end):"");tip.style.left=Math.min(Math.max(0,x+9),Math.max(0,rect.width-220))+"px";tip.style.top=Math.max(0,y-60)+"px";tip.hidden=false});wrap.addEventListener("pointerleave",()=>{$("chart-tip").hidden=true});
// Timeline dashboard and navigator. Main and overview results use the same worker and limits.
const TL=CronLensTimeline,overviewCanvas=$("overview-chart"),concurrencyCanvas=$("concurrency-chart");
let mainSeries=null,overview=null,overviewPending=null,overviewVersion=0,navGesture=null,fullScreen=false;
const labelMeasure=document.createElement("canvas").getContext("2d");
function measuredRange(start,end,node,width,minKind="short"){
 const style=getComputedStyle(node);
 labelMeasure.font=[style.fontWeight,style.fontSize,style.fontFamily].join(" ");
 const measure=text=>labelMeasure.measureText(text).width;
 return fitRange(start,end,width,measure,zone,minKind);
}
function renderWindowLabel(){
 const node=$("window-label"),range=measuredRange(view.start,view.start+view.span,node,node.clientWidth);
 node.textContent=range.text;node.title=dateFmt(view.start)+" → "+dateFmt(view.start+view.span);
 $("timeline-zone").textContent=range.year+" · "+(zone==="UTC"?"UTC+00:00":zone);
}
function renderOverviewLabel(bounds){
 const node=$("overview-label"),head=node.parentElement,heading=head.querySelector("h3");
 const gap=parseFloat(getComputedStyle(head).columnGap)||0,available=head.clientWidth-(heading?.getBoundingClientRect().width||0)-gap;
 const a=E.parts(bounds.from,zone),b=E.parts(bounds.to,zone),mainYear=E.parts(view.start,zone).year;
 const minKind=a.year===b.year&&a.year===mainYear?"short":"year2";
 const range=measuredRange(bounds.from,bounds.to,node,available>=140?available:head.clientWidth,minKind);
 node.textContent=range.text;node.title=dateFmt(bounds.from)+" → "+dateFmt(bounds.to);
}
function canvasContext(c,h){const width=Math.max(1,c.clientWidth),dpr=Math.min(2,window.devicePixelRatio||1),pw=Math.round(width*dpr),ph=Math.round(h*dpr);if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph;}const g=c.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,h);return {g,w:width,h};}
function colors(){const s=getComputedStyle(document.documentElement);return {ink:s.getPropertyValue("--ink").trim(),muted:s.getPropertyValue("--muted").trim(),line:s.getPropertyValue("--line").trim(),brand:s.getPropertyValue("--brand").trim()};}
function drawConcurrency(){
 if(!timelinePrefs.concurrency||!concurrencyCanvas.clientWidth)return;
 const {g,w,h}=canvasContext(concurrencyCanvas,108),c=colors(),st=view.start,en=st+view.span,n=Math.max(1,Math.floor(w)),bin=TL.bins(mainSeries,st,en,n),max=Math.max(1,bin.max),top=12,bottom=h-14,y=k=>bottom-(bottom-top)*k/max,x=i=>i*w/n;
 g.font="10px system-ui";g.textBaseline="top";for(const k of [...new Set([0,Math.ceil(max/2),max])]){g.strokeStyle=c.line;g.beginPath();g.moveTo(0,y(k));g.lineTo(w,y(k));g.stroke();g.fillStyle=c.muted;g.fillText(String(k),3,Math.max(0,y(k)-11));}
 g.fillStyle=c.brand;g.globalAlpha=.12;g.beginPath();g.moveTo(0,bottom);for(let i=0;i<n;i++){g.lineTo(x(i),y(bin.active[i]));g.lineTo(x(i+1),y(bin.active[i]));}g.lineTo(w,bottom);g.closePath();g.fill();g.globalAlpha=1;
 g.strokeStyle=c.brand;g.lineWidth=1.5;g.beginPath();for(let i=0;i<n;i++){if(i===0)g.moveTo(0,y(bin.active[i]));else g.lineTo(x(i),y(bin.active[i]));g.lineTo(x(i+1),y(bin.active[i]));}g.stroke();
 for(let i=0;i<n;i++){if(bin.active[i]>=2){g.strokeStyle="#c18b31";g.beginPath();g.moveTo(x(i),y(bin.active[i]));g.lineTo(x(i+1),y(bin.active[i]));g.stroke();}if(bin.points[i]){g.fillStyle=bin.points[i]>=2?"#c18b31":c.brand;g.beginPath();g.arc(x(i)+.5,y(bin.points[i]),2,0,Math.PI*2);g.fill();}}
 g.fillStyle="#8291a525";if(!mainSeries)g.fillRect(0,0,w,h);else{if(st<mainSeries.from)g.fillRect(0,0,clamp((mainSeries.from-st)/view.span*w,0,w),h);if(en>mainSeries.to){const px=clamp((mainSeries.to-st)/view.span*w,0,w);g.fillRect(px,0,w-px,h);}}
}
function overviewKey(){return JSON.stringify([zone,activeJobs()]);}
function overviewBounds(){if(navGesture)return navGesture.bounds;const st=view.start,en=st+view.span;if(overview&&st>=overview.from&&en<=overview.to)return overview;const span=Math.min(MAX_DATE-MIN_DATE,view.span*4),from=clamp(st-(span-view.span)/2,MIN_DATE,MAX_DATE-span);return {from:Math.floor(from),to:Math.ceil(from+span)};}
async function refreshOverview(){
 if(!timelinePrefs.overview)return;const key=overviewKey(),bounds=overviewBounds(),span=bounds.to-bounds.from;
 if(overview?.key===key&&view.start>=overview.from&&view.start+view.span<=overview.to&&span/view.span>=1.5&&span/view.span<=16){drawOverview();return;}
 const wantedSpan=Math.min(MAX_DATE-MIN_DATE,view.span*4),from=Math.floor(clamp(view.start-(wantedSpan-view.span)/2,MIN_DATE,MAX_DATE-wantedSpan)),to=Math.ceil(from+wantedSpan),pendingKey=JSON.stringify([key,from,to]);
 if(overviewPending===pendingKey)return;
 overviewPending=pendingKey;const token=++overviewVersion;$("overview-status").textContent=t("Loading overview…","正在计算导航范围…");drawOverview();
 try{const r=await work("range",{jobs:activeJobs(),from,to,zone});if(token!==overviewVersion)return;overviewPending=null;if(key!==overviewKey())return;overview={key,from,to,series:TL.series(r.events,from,to),truncated:r.truncated.length>0};$("overview-status").textContent=overview.truncated?t("Dense overview: sampled lower bounds.","导航范围内任务过密，图中数值为下限。"):"";drawOverview();}
 catch(e){if(token===overviewVersion){overviewPending=null;$("overview-status").textContent=t("Overview unavailable; timeline still works.","导航数据暂不可用，时间轴仍可使用。");}}
}
function drawOverview(){
 if(!timelinePrefs.overview||!overviewCanvas.clientWidth)return;
 const {g,w}=canvasContext(overviewCanvas,88),h=54,c=colors(),bounds=overviewBounds(),span=bounds.to-bounds.from,x=ms=>(ms-bounds.from)/span*w;
 const valid=overview&&overview.key===overviewKey()&&overview.from===bounds.from&&overview.to===bounds.to;
 const bin=TL.bins(valid?overview.series:null,bounds.from,bounds.to,Math.max(1,Math.floor(w))),max=Math.max(1,bin.max);
 g.fillStyle=c.brand;g.globalAlpha=.38;for(let i=0;i<bin.active.length;i++){const v=Math.max(bin.active[i],bin.points[i]);if(v)g.fillRect(i,h-3-v/max*(h-6),1,v/max*(h-6));}g.globalAlpha=1;
 const l=clamp(x(view.start),0,w),r=clamp(x(view.start+view.span),0,w);g.fillStyle="#8291a52a";g.fillRect(0,0,l,h);g.fillRect(r,0,w-r,h);
 g.strokeStyle=c.brand;g.lineWidth=1.5;g.strokeRect(l+.75,.75,Math.max(1,r-l-1.5),h-1.5);g.fillStyle=c.brand;g.globalAlpha=.8;g.fillRect(l, h/2-9, Math.min(4,r-l),18);g.fillRect(Math.max(l,r-4),h/2-9,Math.min(4,r-l),18);g.globalAlpha=1;
 drawTimeAxis(g,bounds.from,bounds.to,w,h,h,"bottom");
 renderOverviewLabel(bounds);
 overviewCanvas.setAttribute("aria-valuenow",String(Math.round((view.start-bounds.from)/span*100)));overviewCanvas.setAttribute("aria-valuetext",dateFmt(view.start)+" → "+dateFmt(view.start+view.span));
}
function drawAnalysis(){drawConcurrency();drawOverview();}
function navPosition(ev){const r=overviewCanvas.getBoundingClientRect();return clamp((ev.clientX-r.left)/Math.max(1,r.width),0,1);}
overviewCanvas.addEventListener("pointerdown",ev=>{
 if(ev.button!==0||navGesture)return;ev.preventDefault();const bounds=overviewBounds(),span=bounds.to-bounds.from,p=navPosition(ev),at=bounds.from+p*span,l=(view.start-bounds.from)/span,r=(view.start+view.span-bounds.from)/span,tol=Math.min(10/Math.max(1,overviewCanvas.clientWidth),(r-l)/3);
 userView();let kind=Math.abs(p-l)<=tol?"left":Math.abs(p-r)<=tol?"right":"move";if(p<l-tol||p>r+tol){setView(clamp(at-view.span/2,bounds.from,bounds.to-view.span),view.span);kind="move";}
 navGesture={id:ev.pointerId,bounds,at,start:view.start,end:view.start+view.span,kind};overviewCanvas.setPointerCapture(ev.pointerId);preview();
});
overviewCanvas.addEventListener("pointermove",ev=>{const n=navGesture;if(!n||n.id!==ev.pointerId)return;const at=n.bounds.from+navPosition(ev)*(n.bounds.to-n.bounds.from),delta=at-n.at;
 if(n.kind==="left"){const st=clamp(n.start+delta,Math.max(n.bounds.from,n.end-MAX_SPAN),n.end-MIN_SPAN);setView(st,n.end-st);}
 else if(n.kind==="right"){const en=clamp(n.end+delta,n.start+MIN_SPAN,Math.min(n.bounds.to,n.start+MAX_SPAN));setView(n.start,en-n.start);}
 else setView(clamp(n.start+delta,n.bounds.from,n.bounds.to-(n.end-n.start)),n.end-n.start);preview();
});
function finishNavigator(ev){if(navGesture?.id!==ev.pointerId)return;navGesture=null;loadRange();}
overviewCanvas.addEventListener("pointerup",finishNavigator);overviewCanvas.addEventListener("pointercancel",finishNavigator);overviewCanvas.addEventListener("lostpointercapture",finishNavigator);
overviewCanvas.addEventListener("keydown",ev=>{if(!["ArrowLeft","ArrowRight","+","=","-"].includes(ev.key))return;ev.preventDefault();userView();if(ev.key==="+"||ev.key==="=")zoomBy(.5);else if(ev.key==="-")zoomBy(2);else setView(view.start+(ev.key==="ArrowLeft"?-.25:.25)*view.span,view.span);loadRange();});
function renderTimelineOptions(){
 $("show-concurrency").checked=timelinePrefs.concurrency;$("concurrency-pane").hidden=!timelinePrefs.concurrency;$("show-overview").checked=timelinePrefs.overview;$("overview-pane").hidden=!timelinePrefs.overview;$("show-grid").checked=timelinePrefs.grid;
 $("row-density").replaceChildren(...[[32,t("Compact","紧凑")],[48,t("Normal","标准")],[64,t("Spacious","宽松")]].map(([v,name])=>{const o=el("option","",name);o.value=String(v);return o}));$("row-density").value=String(ROW);$("timeline-panel").style.setProperty("--cl-track-height",ROW+"px");
 setLabel($("prev-window"),"Previous Window","上一时间窗口");setLabel($("next-window"),"Next Window","下一时间窗口");setLabel($("zoom"),"Window","时间窗口");setLabel($("zoom-in"),"Zoom In","放大");setLabel($("zoom-out"),"Zoom Out","缩小");setLabel(concurrencyCanvas,"Concurrent Executions","同时执行数");setLabel(overviewCanvas,"Visible Time Range","可见时间范围");
 const full=$("timeline-fullscreen"),title=fullScreen?t("Exit Full Screen","退出全屏"):t("Full Screen","全屏");full.setAttribute("aria-label",title);full.title=title;full.querySelector("path").setAttribute("d",fullScreen?"M4 8h4V4m12 4h-4V4M8 20v-4H4m12 4v-4h4":"M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4");setLabel($("timeline-settings"),"Timeline Settings","时间轴设置");$("timeline-settings").title=t("Timeline Settings","时间轴设置");
}
$("show-concurrency").onchange=()=>{timelinePrefs.concurrency=$("show-concurrency").checked;renderTimelineOptions();save();draw()};
$("show-overview").onchange=()=>{timelinePrefs.overview=$("show-overview").checked;renderTimelineOptions();save();if(timelinePrefs.overview)refreshOverview();draw()};
$("show-grid").onchange=()=>{timelinePrefs.grid=$("show-grid").checked;save();draw()};
$("row-density").onchange=()=>{ROW=Number($("row-density").value);timelinePrefs.row=ROW;renderTimelineOptions();save();resize()};
function toggleFullscreen(value){fullScreen=value;$("timeline-panel").classList.toggle("cl-fullscreen",value);document.body.classList.toggle("cl-timeline-fullscreen",value);$("timeline-fullscreen").setAttribute("aria-pressed",String(value));renderTimelineOptions();requestAnimationFrame(resize);}
$("timeline-fullscreen").onclick=()=>toggleFullscreen(!fullScreen);
$("timeline-settings").onclick=()=>CronLensDialogs.open($("timeline-settings-dialog"));$("timeline-settings-close").onclick=()=>$("timeline-settings-dialog").close();
document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&fullScreen&&!$("timeline-settings-dialog").open)toggleFullscreen(false)});
new MutationObserver(()=>draw()).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
let schedule=null,scheduleVersion=0;
function openSchedule(j){schedule={job:{...j},pages:[],index:0,after:Date.now(),zone};$("schedule-expr").textContent=j.expr;$("schedule-zone").textContent=zone+" · "+dialectName(validate(j).cron.mode);CronLensDialogs.open($("schedule-dialog"));loadSchedule(0);}
async function loadSchedule(i){
 const s=schedule,v=++scheduleVersion;if(!s||i<0)return;
 if(s.pages[i]){s.index=i;renderSchedule();return;}
 $("schedule-next").disabled=$("schedule-prev").disabled=true;$("schedule-note").textContent=t("Calculating…","正在计算…");
 try{const after=i===0?s.after:s.pages[i-1].at(-1);const r=await work("next",{job:s.job,after,zone:s.zone});if(v!==scheduleVersion||schedule!==s)return;s.pages[i]=r.times;s.index=i;renderSchedule()}catch(e){if(v===scheduleVersion)$("schedule-note").textContent=zh()?e.zh||e.message:e.message}
}
function renderSchedule(){const s=schedule,a=s.pages[s.index]||[];$("schedule-list").replaceChildren(...a.map(ms=>{const li=el("li","",dateFmt(ms,true,s.zone));const off=E.offset(ms,s.zone)/60000,sign=off<0?"−":"+",n=Math.abs(off);li.append(el("small","",s.zone+" · UTC"+sign+String(Math.floor(n/60)).padStart(2,"0")+":"+String(Math.floor(n%60)).padStart(2,"0")));return li}));$("schedule-list").start=s.index*10+1;$("schedule-page").textContent=t("Page ","第 ")+(s.index+1)+t(""," 页");$("schedule-prev").disabled=s.index===0;$("schedule-next").disabled=a.length<10;$("schedule-note").textContent=a.length===0?t("No more matching dates in the supported calendar range.","在支持的日历范围内没有更多匹配日期。"):a.length<10?t("End of matching dates in the supported calendar range.","已到支持日历范围内的最后一次触发。"):"";}
$("schedule-prev").onclick=()=>loadSchedule(schedule.index-1);$("schedule-next").onclick=()=>loadSchedule(schedule.index+1);$("schedule-close").onclick=()=>{scheduleVersion++;$("schedule-dialog").close()};
function describe(f,c){
 const a=f.raw;
 if(a==="?")return t("No specific value; the other day field controls matching.","不指定值；由另一个日期字段控制。");
 if(a==="*")return t("Every allowed value ("+f.min+"–"+f.max+").","所有允许值（"+f.min+"–"+f.max+"）。");
 const parts=[];if(f.values.length){const sample=f.values.slice(0,10).map(v=>f.key==="dow"?t(["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][v],["日","一","二","三","四","五","六"][v]):v).join(", ");parts.push(t("Values: ","取值：")+sample+(f.values.length>10?" … ("+f.values.length+")":""));}
 for(const s of f.special){const dow=t(["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][s.n]||"",["周日","周一","周二","周三","周四","周五","周六"][s.n]||"");
  if(s.type==="lastDay")parts.push(s.n?t(s.n+" days before month end","月末前 "+s.n+" 天"):t("Last day of month","月末最后一天"));
  else if(s.type==="lastWeekday")parts.push(t("Last weekday"+(s.n?" at/before day "+s.n+" before month end":""),s.n?"月末前 "+s.n+" 天附近工作日":"月末最后一个工作日"));
  else if(s.type==="weekday")parts.push(t("Weekday nearest day "+s.n,"距离 "+s.n+" 日最近的工作日"));
  else if(s.type==="lastDow")parts.push(t("Last "+dow+" of month","当月最后一个"+dow));
  else if(s.type==="nthDow")parts.push(t("Occurrence "+s.nth+" of "+dow,"当月第 "+s.nth+" 个"+dow));
 }
 for(const token of a.split(",").filter(x=>x.includes("/")))parts.unshift(t("Step: "+token,"步长："+token));return parts.join(" · ");
}
let explainJob=null;
function renderExplain(){const j=explainJob,c=j&&validate(j).cron;if(!c)return;$("explain-dialect").textContent=dialectName(c.mode)+(c.macro?" · "+c.macro+" → "+c.expression:"");const grid=el("div","cl-field-grid");grid.style.setProperty("--fields",String(c.fields.length));for(const f of c.fields){const card=el("div","cl-field-card");card.append(el("div","cl-field-token",f.raw),el("div","cl-connector"),el("div","cl-field-name",E.names[f.key][zh()?1:0]),el("div","cl-field-desc",describe(f,c)));grid.append(card)}$("explain-fields").replaceChildren(grid);$("explain-note").textContent=c.mode==="linux"?t("Linux uses OR when both day fields are restricted; otherwise both applicable conditions must match. Seconds = 0.","Linux 的两个日期字段均受限时按 OR 匹配；否则满足适用的两个条件。秒固定为 0。"):c.mode==="quartz"?t("Quartz weekdays: 1 = Sunday, 7 = Saturday. Exactly one day field is '?'. Year range: 1970–2099.","Quartz 星期编号：1 为周日，7 为周六。恰好一个日期字段使用 ?。年份范围 1970–2099。"):t("Spring weekdays: 0 or 7 = Sunday; 1 = Monday. Day fields both match.","Spring 星期编号：0 或 7 为周日，1 为周一。两个日期字段同时匹配。");}
function openExplain(j){explainJob=j;renderExplain();CronLensDialogs.open($("explain-dialog"))}$("explain-close").onclick=()=>$("explain-dialog").close();
function renderHeadingActions(){for(const [id,en,cn] of [["add-many","Bulk Add","批量添加"],["export-jobs","Export","导出"],["add-one","Add Job","添加任务"],["reset-jobs","Reset","重置"],["add-mutex","Add Group","添加互斥组"]]){const b=$(id),name=t(en,cn);b.title=name;b.setAttribute("aria-label",name);}}
window.addEventListener("dwk-language",()=>{renderHeadingActions();renderTimelineOptions();renderZones();renderJobs();refreshTracks();renderZoom();updateSummary();if($("schedule-dialog").open&&schedule?.pages[schedule.index])renderSchedule();if($("explain-dialog").open)renderExplain();});
new ResizeObserver(resize).observe(wrap);
renderHeadingActions();renderTimelineOptions();renderZones();renderJobs();refreshTracks();renderZoom();fit();
})();
