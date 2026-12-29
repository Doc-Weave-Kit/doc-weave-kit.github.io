(function(root){"use strict";
const M=root.CronLensBuilderModel,E=root.CronLensEngine,$=id=>document.getElementById(id),t=(a,b)=>document.documentElement.lang==="zh-CN"?b:a;
let state=null,config=null,drafts=new Map(),timer=0,request=0,controls=null;
const modeNames={linux:"Linux",spring:"Spring",quartz:"Quartz"};
const labels={every:["Every (*)","任意 (*)"],exact:["Specific Value","指定值"],list:["Multiple Values","多个值"],range:["Range","范围"],step:["Every N","每隔 N 个"],startStep:["Start / Step","起始值 / 步长"],rangeStep:["Range / Step","范围 / 步长"],none:["Unspecified (?)","不指定 (?)"],last:["Last Day (L)","最后一天 (L)"],lastOffset:["Days Before Month End","月末前 N 天"],lastWeekday:["Last Weekday (LW)","最后一个工作日 (LW)"],lastOffsetWeekday:["Weekday Before Month End","月末偏移工作日"],nearest:["Nearest Weekday (W)","最近工作日 (W)"],nth:["Nth Weekday (#)","第 N 个星期几 (#)"],lastDow:["Last Occurrence (L)","最后一个星期几 (L)"],custom:["Custom Expression","自定义表达式"]};
function el(tag,cls="",text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function btn(text,fn,cls="cl-btn"){const b=el("button",cls,text);b.type="button";b.onclick=fn;return b;}
function select(items,value){const n=el("select");for(const [id,label] of items){const o=el("option","",label);o.value=id;n.append(o);}n.value=value;return n;}
function aria(n,label){n.setAttribute("aria-label",label);return n;}
function icon(){const ns="http://www.w3.org/2000/svg",s=document.createElementNS(ns,"svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");const p=document.createElementNS(ns,"path");p.setAttribute("d","M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M8 15v6");s.append(p);return s;}
function changeMode(mode){drafts.set(state.mode,state);state=drafts.get(mode)||M.defaults(mode);render();}
function controlRow(key){
 const r=state.rules[key]||M.rule("every"),row=el("div","cb-field"),head=el("div","cb-field-head"),name=t(...E.names[key]),[min,max]=M.bounds(key,state.mode);
 head.append(el("strong","",name),el("span","cb-bounds",min+"–"+max));
 const line=el("div","cb-field-line"),mode=aria(select(M.options(key,state.mode).map(x=>[x,t(...labels[x])]),r.type),name+" "+t("Rule","规则"));
 mode.onchange=()=>{const next=mode.value==="custom"?M.rule("custom",M.encode(r)):M.initialRule(mode.value,key,state.mode);M.setRule(state,key,next);renderFields();update();};
 line.append(mode);const values=el("div","cb-values"),chips=el("div","cb-chips"),error=el("p","cb-field-error");error.hidden=true;error.id="cb-error-"+key;row.dataset.key=key;
 function valueInput(prop,kind="value"){
  const label=kind==="step"?t("Step","步长"):kind==="end"?t("End","结束值"):kind==="nth"?t("Occurrence","第几次"):kind==="offset"?t("Offset","偏移量"):t("Value","数值");
  const n=aria(el("input"),name+" "+label);n.type="text";n.spellcheck=false;n.autocomplete="off";n.maxLength=512;n.value=r[prop];n.placeholder=label;
  if(kind!=="value"||!["month","dow"].includes(key)&&r.type!=="list"&&r.type!=="custom")n.inputMode="numeric";
  n.oninput=()=>{r[prop]=n.value;state.dirty=true;renderChips();update();};values.append(n);return n;
 }
 function sep(s){values.append(el("span","cb-separator",s));}
 function renderChips(){
  chips.replaceChildren();if(r.type!=="list")return;
  const choices=M.choices(key,state.mode);if(!choices.length)return;
  const tokens=r.a.split(",").map(x=>x.trim()).filter(Boolean),normalized=new Set(tokens.map(x=>M.normalizedChoice(key,state.mode,x)));
  // Do not discard unsupported/mixed raw tokens when toggling a choice.
  for(const option of choices){const on=normalized.has(option.value),b=btn(t(option.en,option.zh),()=>{const current=r.a.split(",").map(x=>x.trim()).filter(Boolean);r.a=(on?current.filter(x=>M.normalizedChoice(key,state.mode,x)!==option.value):[...current,option.value]).join(",");state.dirty=true;if(values.firstElementChild)values.firstElementChild.value=r.a;renderChips();update();},"cb-chip");b.setAttribute("aria-pressed",String(on));chips.append(b);}
 }
 if(["every","none","last","lastWeekday"].includes(r.type))values.append(el("code","cb-static",M.encode(r)));
 else if(r.type==="range"){valueInput("a");sep("–");valueInput("b","end");}
 else if(r.type==="rangeStep"){valueInput("a");sep("–");valueInput("b","end");sep("/");valueInput("c","step");}
 else if(r.type==="startStep"){valueInput("a");sep("/");valueInput("b","step");}
 else if(r.type==="nth"){valueInput("a");sep("#");valueInput("b","nth");}
 else if(r.type==="step")valueInput("a","step");
 else if(["lastOffset","lastOffsetWeekday"].includes(r.type))valueInput("a","offset");
 else valueInput("a");
 renderChips();line.append(values);row.append(head,line,chips,error);return row;
}
function renderFields(){
 const raw=state.raw!==null;controls.fields.hidden=raw;controls.rawWrap.hidden=!raw;controls.yearWrap.hidden=state.mode!=="quartz"||raw;
 controls.year.checked=state.year;controls.fields.replaceChildren(...M.keys(state.mode,state.year).map(controlRow));
 if(raw)controls.raw.value=state.raw;
 controls.rawToggle.textContent=raw?t("Parse Into Fields","解析为字段"):t("Edit Raw Expression","编辑原始表达式");
}
function update(){
 if(!state||!config||!controls)return;
 clearTimeout(timer);const token=++request,v=M.validate(state),error=v.error;
 controls.preview.textContent=v.expr||"—";controls.apply.disabled=!!error||v.expr.length>512;
 for(const row of controls.fields.children){row.classList.remove("cb-invalid");const e=row.querySelector(".cb-field-error");if(e)e.hidden=true;for(const n of row.querySelectorAll("input,select"))n.removeAttribute("aria-invalid");}
 controls.status.classList.toggle("cb-error",!!error);
 if(error){const message=t(error.message,error.zh||error.message);controls.status.textContent=message;const row=[...controls.fields.children].find(x=>x.dataset.key===error.field);if(row){row.classList.add("cb-invalid");const e=row.querySelector(".cb-field-error");e.textContent=message;e.hidden=false;for(const n of row.querySelectorAll("input,select"))n.setAttribute("aria-invalid","true");}}
 else controls.status.textContent=v.expr.length>512?t("Expression exceeds 512 characters.","表达式超过 512 个字符。"):t("Valid expression","有效表达式");
 controls.times.replaceChildren();if(controls.apply.disabled){controls.previewNote.textContent=t("Correct the expression to preview triggers.","修正表达式后可预览触发时间。");return;}
 controls.previewNote.textContent=t("Calculating…","正在计算…");
 timer=setTimeout(async()=>{try{const times=await config.preview(v.expr,state.mode);if(token!==request||!config||!$("cron-builder-dialog").open)return;
 controls.times.replaceChildren(...times.map(ms=>el("li","",config.format(ms))));
 controls.previewNote.textContent=times.length?(times.length<5?t("No more matching dates in the supported range.","支持范围内没有更多匹配日期。"):""):t("No matching dates in the supported range.","支持范围内没有匹配日期。");
 }catch(e){if(token===request&&config)controls.previewNote.textContent=t(e.message,e.zh||e.message);}},250);
}
function render(){
 const host=$("cb-root");host.replaceChildren();const title=el("h2","","");title.id="cb-title";title.textContent=t("Cron Builder","Cron 构建器");
 const dialects=el("div","cb-dialects");for(const mode of M.modes){const b=btn(modeNames[mode],()=>{if(mode!==state.mode)changeMode(mode)},"cl-btn cb-dialect");b.setAttribute("aria-pressed",String(mode===state.mode));dialects.append(b);}
 const hint=el("p","cl-hint",t("Changing dialect opens a separate draft; it never silently converts weekday numbers. Apply saves the selected dialect.","切换方言使用独立草稿，不会静默转换星期数字。应用时保存所选方言。"));
 const preset=aria(select([["",t("Choose a Preset","选择常用预设")],...M.presets(state.mode).map(p=>[p.id,t(p.en,p.zh)])],""),t("Presets","预设"));
 preset.onchange=()=>{const p=M.presets(state.mode).find(x=>x.id===preset.value);if(p){state=M.fromExpression(p.expr,state.mode);state.dirty=true;render();}};
 const presetWrap=el("label","cb-preset");presetWrap.append(el("span","cl-label",t("Presets","预设")),preset);
 const generated=el("div","cb-generated"),preview=el("code","cb-expression"),status=el("p","cb-status");status.setAttribute("role","status");generated.append(el("span","cl-label",t("Generated Expression","生成的表达式")),preview,status);
 const yearWrap=el("label","cb-year"),year=el("input");year.type="checkbox";year.onchange=()=>{M.yearEnabled(state,year.checked);renderFields();update();};yearWrap.append(year,el("span","",t("Include Optional Year Field","包含可选年份字段")));
 const rawToggle=btn("",()=>{if(state.raw===null){state.raw=M.generate(state);state.dirty=true;}else {const v=M.fromExpression(state.raw,state.mode);if(v.raw!==null){controls.status.textContent=t("Field count does not match this dialect.","字段数量与当前方言不匹配。");return;}state=v;}renderFields();update();},"cl-text-link");
 const rawWrap=el("div","cb-raw"),raw=aria(el("textarea"),t("Raw Expression","原始表达式"));raw.rows=2;raw.maxLength=512;raw.spellcheck=false;raw.oninput=()=>{state.raw=raw.value;state.dirty=true;update();};rawWrap.append(raw);
 const fields=el("div","cb-fields"),upcoming=el("div","cb-upcoming"),times=el("ol","cb-times"),previewNote=el("p","cl-hint");previewNote.setAttribute("role","status");upcoming.append(el("h3","",t("Upcoming Triggers","未来触发时间")),el("p","cl-hint",config.zone),times,previewNote);
 const footer=el("div","cl-actions cb-actions"),apply=btn(t("Apply","应用"),()=>{const v=M.validate(state);if(v.error||v.expr.length>512)return;const callback=config.apply,mode=state.mode;close();callback(v.expr,mode);},"cl-btn primary");
 footer.append(btn(t("Cancel","取消"),close),apply);
 controls={fields,yearWrap,year,rawWrap,raw,rawToggle,preview,status,times,previewNote,apply};
 host.append(title,dialects,hint,presetWrap,generated,yearWrap,rawToggle,rawWrap,fields,upcoming,footer);renderFields();update();
}
function cleanup(){clearTimeout(timer);++request;config=null;state=null;controls=null;drafts.clear();}
function close(){if($("cron-builder-dialog").open)$("cron-builder-dialog").close();cleanup();}
function open(opts){cleanup();config=opts;state=M.fromExpression(opts.expression,opts.mode);$("cron-builder-dialog").showModal();render();}
$("cron-builder-dialog").addEventListener("close",()=>{if(!$("cron-builder-dialog").open)cleanup();});
window.addEventListener("dwk-language",()=>{if(config&&$("cron-builder-dialog").open)render();});
root.CronLensBuilder={open,icon};
})(globalThis);