(function(root){"use strict";
const E=root.CronLensEngine, units={s:1000,m:60000,h:3600000,d:86400000},limit=365*units.d,fields=["dialect","duration","reentrant"];
const fail=(field,en,zh)=>{const e=new Error(en);e.field=field;e.zh=zh;throw e;};
function splitFields(rest){
 const out=[];let value="",escaped=false;
 for(const c of rest){
  if(escaped){value+="\\"+c;escaped=false;continue;}
  if(c==="\\"){escaped=true;continue;}
  if(c==="|"){out.push(value.trim());value="";}else value+=c;
 }
 if(escaped)value+="\\";
 out.push(value.trim());return out;
}
function parseGroups(raw){
 const names=[],seen=new Set();let i=0;
 const invalid=()=>fail("groups","Use [Group A] [Group B] as the final field. Escape literal brackets, pipes or backslashes with a backslash.","互斥组必须在最后一列使用 [A] [B] 格式；名称中的括号、竖线及反斜线需要转义。");
 while(i<raw.length){
  while(i<raw.length&&/\s/.test(raw[i]))i++;
  if(i===raw.length)break;
  if(raw[i++]!=="[")invalid();
  let name="",closed=false;
  while(i<raw.length){
   const c=raw[i++];
   if(c==="\\"){if(i>=raw.length||!"\\[]|".includes(raw[i]))invalid();name+=raw[i++];}
   else if(c==="]"){closed=true;break;}
   else if(c==="["||c==="|")invalid();
   else name+=c;
  }
  if(!closed)invalid();
  name=name.trim();
  if(!name||name.length>100||/[\r\n]/.test(name))fail("groups","Group names must contain 1–100 characters on one line.","互斥组名称必须为 1–100 个字符且不能换行。");
  if(!seen.has(name)){seen.add(name);names.push(name);}
  if(names.length>50)fail("groups","At most 50 distinct groups per job.","每个任务最多加入 50 个不同互斥组。");
 }
 if(!names.length)invalid();
 return names;
}
function groupCatalog(groups){
 const occupied=new Set(groups.map(g=>String(g.name||"").trim()).filter(Boolean));
 return groups.map((g,i)=>{let name=String(g.name||"").trim();if(!name){const stem="Group "+(i+1);name=stem;let suffix=2;while(occupied.has(name))name=stem+" ("+(suffix++)+")";occupied.add(name);}return {id:g.id,name,members:g.members||[]};});
}
function groupPlan(jobs,groups,maxGroups=50){
 const catalog=groupCatalog(groups),byName=new Map(),newNames=new Set(),errors=[];
 for(const g of catalog){const a=byName.get(g.name)||[];a.push(g.id);byName.set(g.name,a);}
 for(const job of jobs)for(const name of job.groups||[]){
  const found=byName.get(name)||[];
  if(found.length>1)errors.push({job,field:"groups",message:"Ambiguous group name: "+name,zh:"互斥组名称有歧义："+name});
  else if(!found.length)newNames.add(name);
 }
 if(groups.length+newNames.size>maxGroups)errors.push({job:null,field:"group-capacity",message:"Only "+Math.max(0,maxGroups-groups.length)+" more groups can be created ("+maxGroups+" total).",zh:"最多还能创建 "+Math.max(0,maxGroups-groups.length)+" 个互斥组（总上限 "+maxGroups+" 个）。"});
 return {newNames:[...newNames],existing:catalog,errors};
}
function exportDefinitions(jobs,groups){
 const catalog=groupCatalog(groups),counts=new Map();
 for(const g of catalog)counts.set(g.name,(counts.get(g.name)||0)+1);
 const definitions=jobs.map(j=>({...j,groups:catalog.filter(g=>g.members.includes(j.id)).map(g=>g.name)}));
 for(const j of definitions)for(const name of j.groups)if(counts.get(name)>1)fail("groups","Cannot export ambiguous group name: "+name+". Rename the groups first.","无法导出同名互斥组："+name+"。请先重命名。");
 return definitions;
}
function encodeGroup(name){return "["+String(name).replace(/[\\[\]|]/g,c=>"\\"+c)+"]";}
function split(line){
 let rest=line.trim(),name;
 if(rest.startsWith('"')){
  let end=-1,escape=false;
  for(let i=1;i<rest.length;i++){const c=rest[i];if(escape){escape=false;continue;}if(c==="\\"){escape=true;continue;}if(c==='"'){end=i;break;}}
  if(end<0)fail("name","Unclosed quoted name.","任务名称的引号未闭合。");
  try{name=JSON.parse(rest.slice(0,end+1));}catch{fail("name","Invalid JSON-quoted name.","JSON 引号名称无效。");}
  rest=rest.slice(end+1).trimStart();if(!rest.startsWith("|"))fail("cron","Expected | after the name.","任务名称后需要 |。");
  return [name,...splitFields(rest.slice(1))];
 }
 const delimiter=rest.indexOf("|");return delimiter<0?[rest]:[rest.slice(0,delimiter).trim(),...splitFields(rest.slice(delimiter+1))];
}
function duration(raw){
 const s=raw.trim().toLowerCase();if(!s||s==="0")return {duration:0,unit:"m"};
 // Decimal and scientific notation are supported so numeric input can round-trip.
 const re=/(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)([smhd])/gy;
 let pos=0,ms=0,parts=[],seen=new Set();
 while(pos<s.length){re.lastIndex=pos;const m=re.exec(s);if(!m||seen.has(m[2]))fail("duration","Use a nonnegative duration such as 30s, 2m, 1.5h or 1h30m.","请输入非负时长，如 30s、2m、1.5h 或 1h30m。");
  const n=Number(m[1]);if(!Number.isFinite(n))fail("duration","Duration is not finite.","时长必须是有限数值。");
  seen.add(m[2]);parts.push({duration:n,unit:m[2]});ms+=n*units[m[2]];pos=re.lastIndex;
 }
 if(!Number.isFinite(ms)||ms>limit)fail("duration","Duration must not exceed 365 days.","时长不得超过 365 天。");
 if(parts.length===1)return parts[0];
 for(const unit of ["d","h","m","s"])if(Number.isInteger(ms/units[unit]))return {duration:ms/units[unit],unit};
 return {duration:ms/units.s,unit:"s"};
}
function parseLine(line){
 const [name,expr,...options]=split(line);
 if(typeof name!=="string"||!name.trim())fail("name","Job name is required.","任务名称必填。");
 if(name.length>100||/[\r\n]/.test(name))fail("name","Name must be at most 100 characters and on one line.","任务名称最多 100 个字符且不能换行。");
 if(!expr)fail("cron","Cron expression is required.","Cron 表达式必填。");
 if(expr.length>512)fail("cron","Cron expression exceeds 512 characters.","Cron 表达式超过 512 个字符。");
 let groups=[];
 const groupIndex=options.findIndex(x=>x.includes("[")||x.includes("]"));
 if(groupIndex>=0){if(groupIndex!==options.length-1)fail("groups","Group declarations must be the final field.","互斥组声明必须在最后一列。");groups=parseGroups(options.pop());}
 const named=options.some(x=>x.includes("=")),values={};
 if(named){
  for(const item of options){const m=/^([a-z]+)\s*=\s*(.*)$/i.exec(item);if(!m)fail("options","Do not mix named and positional options.","同一行不能混用命名参数和位置参数。");
   const key=m[1].toLowerCase();if(!fields.includes(key))fail("options","Unknown option: "+m[1],"未知参数："+m[1]);if(Object.hasOwn(values,key))fail(key,"Duplicate option: "+key,"重复参数："+key);if(!m[2].trim())fail(key,"Option value is required: "+key,"参数值必填："+key);values[key]=m[2].trim();
  }
 }else{if(options.length>3)fail("options","Expected at most five fields.","最多允许五个字段。");options.forEach((x,i)=>values[fields[i]]=x);}
 const mode=(values.dialect||"auto").toLowerCase();if(!["auto","linux","spring","quartz"].includes(mode))fail("dialect","Dialect must be auto, linux, spring or quartz.","方言必须为 auto、linux、spring 或 quartz。");
 const flag=(values.reentrant||"true").toLowerCase();if(!["true","false"].includes(flag))fail("reentrant","Reentrant must be true or false.","可重入必须为 true 或 false。");
 const d=duration(values.duration||"");let parsed;
 try{parsed=E.parse(expr,mode);}catch(e){const err=new Error(e.message);err.zh=e.zh||e.message;err.field=e.field?"cron."+e.field:"cron";throw err;}
 return {name,expr,mode,...d,reentrant:flag==="true",groups,resolvedMode:parsed.mode,ambiguous:!!parsed.ambiguous};
}
function parse(text,capacity=50,groups=[],maxGroups=50){
 const rows=[],errors=[],jobs=[];let count=0;const lines=String(text).split(/\r\n|\n|\r/),cache=new Map();
 for(let i=0;i<lines.length;i++){const raw=lines[i].trim();if(!raw||raw.startsWith("#"))continue;count++;
  if(count>50)continue;
  try{let job=cache.get(raw);if(!job){job=parseLine(raw);cache.set(raw,job);}const item={...job,groups:[...job.groups]};jobs.push(item);rows.push({line:i+1,job:item});}
  catch(e){const error={line:i+1,field:e.field||"cron",message:e.message,zh:e.zh||e.message};errors.push(error);rows.push({line:i+1,error});}
 }
 if(count>capacity)errors.push({line:null,field:"capacity",message:"Only "+Math.max(0,capacity)+" more jobs can be added (50 total).",zh:"最多还能添加 "+Math.max(0,capacity)+" 个任务（总上限 50 个）。"});
 const plan=groupPlan(jobs,groups,maxGroups);
 for(const e of plan.errors){const row=e.job?rows.find(r=>r.job===e.job):null,error={line:row?.line??null,field:e.field,message:e.message,zh:e.zh};errors.push(error);if(row&&!row.error)row.error=error;}
 return {count,rows,errors,jobs,newGroups:plan.newNames,valid:count>0&&errors.length===0};
}
function quoteName(name){const s=String(name);return /[|"\r\n]/.test(s)||s.startsWith("#")||s!==s.trim()?JSON.stringify(s):s;}
function serialize(jobs){return jobs.map(j=>quoteName(j.name)+" | "+j.expr+" | "+j.mode+" | "+(Number(j.duration)===0?"0":String(j.duration)+j.unit)+" | "+String(j.reentrant!==false)+((j.groups||[]).length?" | "+[...new Set(j.groups)].map(encodeGroup).join(" "):"")).join("\n");}
root.CronLensBulk={parse,parseLine,duration,serialize,parseGroups,groupCatalog,groupPlan,exportDefinitions};
})(globalThis);