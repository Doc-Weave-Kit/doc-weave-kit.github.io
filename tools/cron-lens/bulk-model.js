(function(root){"use strict";
const E=root.CronLensEngine, units={s:1000,m:60000,h:3600000,d:86400000},limit=365*units.d,fields=["dialect","duration","reentrant"];
const fail=(field,en,zh)=>{const e=new Error(en);e.field=field;e.zh=zh;throw e;};
function split(line){
 let rest=line.trim(),name;
 if(rest.startsWith('"')){
  let end=-1,escape=false;
  for(let i=1;i<rest.length;i++){const c=rest[i];if(escape){escape=false;continue;}if(c==="\\"){escape=true;continue;}if(c==='"'){end=i;break;}}
  if(end<0)fail("name","Unclosed quoted name.","任务名称的引号未闭合。");
  try{name=JSON.parse(rest.slice(0,end+1));}catch{fail("name","Invalid JSON-quoted name.","JSON 引号名称无效。");}
  rest=rest.slice(end+1).trimStart();if(!rest.startsWith("|"))fail("cron","Expected | after the name.","任务名称后需要 |。");
  return [name,...rest.slice(1).split("|").map(s=>s.trim())];
 }
 return rest.split("|").map(s=>s.trim());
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
 return {name,expr,mode,...d,reentrant:flag==="true",resolvedMode:parsed.mode,ambiguous:!!parsed.ambiguous};
}
function parse(text,capacity=50){
 const rows=[],errors=[],jobs=[];let count=0;const lines=String(text).split(/\r\n|\n|\r/),cache=new Map();
 for(let i=0;i<lines.length;i++){const raw=lines[i].trim();if(!raw||raw.startsWith("#"))continue;count++;
  if(count>50)continue;
  try{let job=cache.get(raw);if(!job){job=parseLine(raw);cache.set(raw,job);}const item={...job};jobs.push(item);rows.push({line:i+1,job:item});}
  catch(e){const error={line:i+1,field:e.field||"cron",message:e.message,zh:e.zh||e.message};errors.push(error);rows.push({line:i+1,error});}
 }
 if(count>capacity)errors.push({line:null,field:"capacity",message:"Only "+Math.max(0,capacity)+" more jobs can be added (50 total).",zh:"最多还能添加 "+Math.max(0,capacity)+" 个任务（总上限 50 个）。"});
 return {count,rows,errors,jobs,valid:count>0&&errors.length===0};
}
function quoteName(name){const s=String(name);return /[|"\r\n]/.test(s)||s.startsWith("#")||s!==s.trim()?JSON.stringify(s):s;}
function serialize(jobs){return jobs.map(j=>quoteName(j.name)+" | "+j.expr+" | "+j.mode+" | "+(Number(j.duration)===0?"0":String(j.duration)+j.unit)+" | "+String(j.reentrant!==false)).join("\n");}
root.CronLensBulk={parse,parseLine,duration,serialize};
})(globalThis);