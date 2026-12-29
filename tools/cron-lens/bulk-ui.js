(function(root){"use strict";
const M=root.CronLensBulk,$=id=>document.getElementById(id),t=(a,b)=>document.documentElement.lang==="zh-CN"?b:a;
const example="Data Sync | 0 0 2 * * ? | quartz | 1h | false | [Database] [Maintenance]\nRefreshing Cache | 0 0 0/2 * * ? | duration=2m | [Database]\nDaily Report | 0 0 8 * * ? | [Maintenance]";
const dialect=x=>({linux:"Linux",spring:"Spring",quartz:"Quartz",auto:"Auto"})[x]||x;
function el(tag,cls="",text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function bind(config){
 let timer=0;
 const dialog=$("bulk-dialog"),input=$("bulk-input"),apply=$("bulk-apply"),preview=$("bulk-preview"),status=$("bulk-status");
 function render(){
  clearTimeout(timer);const r=M.parse(input.value,config.capacity(),config.groups(),config.maxGroups);apply.disabled=!r.valid;
  $("bulk-count").textContent=t(r.count+" jobs · "+Math.max(0,config.capacity())+" available · "+r.newGroups.length+" new groups",r.count+" 个任务 · 可添加 "+Math.max(0,config.capacity())+" 个 · "+r.newGroups.length+" 个新组");
  preview.replaceChildren();status.classList.toggle("cl-error",!!r.errors.length);
  if(!r.count){status.textContent=t("Enter job definitions to preview.","输入任务定义以预览。");return r;}
  const table=el("table"),thead=el("thead"),head=el("tr");for(const s of [t("Line","行"),t("Job / Cron","任务 / Cron"),t("Dialect","方言"),t("Duration","时长"),t("Reentrant","可重入"),t("Mutex Groups","互斥组")])head.append(el("th","",s));thead.append(head);table.append(thead);
  const tbody=el("tbody");
  for(const row of r.rows){const tr=el("tr");tr.append(el("td","",String(row.line)));
   if(row.error){const td=el("td","cl-error");td.colSpan=5;td.textContent=row.error.field+": "+t(row.error.message,row.error.zh);tr.append(td);}
   else {const j=row.job,info=el("td"),name=el("strong","",j.name),code=el("code","cl-bulk-cron",j.expr);info.append(name,code);const mode=el("td","",j.mode==="auto"?"Auto → "+dialect(j.resolvedMode):dialect(j.mode));if(j.ambiguous){const note=el("small","cl-bulk-warning",t("Auto Guess","自动推断"));mode.append(note);}const groups=el("td","cl-bulk-groups");for(const g of j.groups){const item=el("span","cl-bulk-group"+(r.newGroups.includes(g)?" cl-bulk-group-new":""),g);if(r.newGroups.includes(g))item.append(el("small","",t("New","新建")));groups.append(item);}if(!j.groups.length)groups.textContent="—";tr.append(info,mode,el("td","",j.duration?String(j.duration)+j.unit:"0"),el("td","",j.reentrant?t("Yes","是"):t("No","否")),groups);}
   tbody.append(tr);
  }
  table.append(tbody);preview.append(table);
  const capacity=r.errors.find(e=>e.field==="capacity"||e.field==="group-capacity");
  status.textContent=capacity?t(capacity.message,capacity.zh):r.errors.length?t(r.errors.length+" errors. No jobs or groups will be added.",r.errors.length+" 个错误，不会添加任何任务或互斥组。"):t("All jobs are valid. Existing jobs and groups will be kept. "+r.newGroups.length+" new groups will be created.","全部任务有效，保留现有任务和组，将创建 "+r.newGroups.length+" 个新组。");
  return r;
 }
 function queue(){apply.disabled=true;clearTimeout(timer);timer=setTimeout(render,180);}
 $("add-many").onclick=()=>{input.value="";dialog.showModal();render();input.focus();};
 input.addEventListener("input",queue);
 $("bulk-example").onclick=()=>{input.value=example;render();input.focus();};
 $("bulk-clear").onclick=()=>{input.value="";render();input.focus();};
 $("bulk-cancel").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>clearTimeout(timer));
 apply.onclick=()=>{const r=render();if(!r.valid)return;if(config.add(r.jobs))dialog.close();else render();};
 const exportDialog=$("export-dialog"),exportText=$("export-text"),exportStatus=$("export-status");
 $("export-jobs").onclick=()=>{exportText.value="";exportStatus.classList.remove("cl-error");try{const list=config.exportJobs();exportText.value=M.serialize(list);const r=M.parse(exportText.value,50,[],config.maxGroups);exportStatus.textContent=r.errors.length?t("Some existing jobs are invalid. Correct them before re-importing.","部分现有任务无效，重新导入前请修正。"):t(list.length+" job definitions.",list.length+" 个任务定义。");$("export-copy").disabled=!list.length;}catch(e){$("export-copy").disabled=true;exportStatus.classList.add("cl-error");exportStatus.textContent=t(e.message,e.zh||e.message);}exportDialog.showModal();};
 $("export-close").onclick=()=>exportDialog.close();
 $("export-copy").onclick=async()=>{exportText.focus();exportText.select();try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(exportText.value);}else if(!document.execCommand("copy"))throw Error("copy");exportStatus.textContent=t("Copied.","已复制。");}catch{exportStatus.textContent=t("Text selected. Copy it manually.","文本已选中，请手动复制。");}};
 window.addEventListener("dwk-language",()=>{if(dialog.open)render();});
}
root.CronLensBulkUI={bind};
})(globalThis);