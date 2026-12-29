/* CronLens: independent calendar evaluator for Vixie-style Linux cron,
 * Spring 5.3+ CronExpression and common Quartz CronTrigger syntax.
 * Calendar projections use browser IANA timezone data, not server misfire rules.
 */
(function(root){"use strict";
const SEC=1000,DAY=86400000,MONTHS="JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" "),DAYS="SUN MON TUE WED THU FRI SAT".split(" ");
const MACROS={"@yearly":"0 0 1 1 *","@annually":"0 0 1 1 *","@monthly":"0 0 1 * *","@weekly":"0 0 * * 0","@daily":"0 0 * * *","@midnight":"0 0 * * *","@hourly":"0 * * * *"};
const names={second:["Second","秒"],minute:["Minute","分钟"],hour:["Hour","小时"],dom:["Day of month","月内日期"],month:["Month","月份"],dow:["Day of week","星期"],year:["Year","年份"]};
const fail=(en,zh,field=null)=>{const e=new Error(en);e.zh=zh;e.field=field;throw e;};
function dialect(input,choice="auto"){
 if(choice!=="auto")return choice;
 const s=input.trim().toUpperCase(),n=s.split(/\s+/).length;
 if(s.startsWith("@")||n===5)return "linux";
 if(n===7)return "quartz";
 if(n===6){const f=s.split(/\s+/);return f[3]==="?"||f[5]==="?"?"quartz":"spring";}
 return "linux";
}
function int(s,min,max,aliases,key){
 const value=aliases&&Object.prototype.hasOwnProperty.call(aliases,s)?aliases[s]:/^\d+$/.test(s)?Number(s):NaN;
 if(!Number.isInteger(value)||value<min||value>max)fail(names[key][0]+": '"+s+"' must be in "+min+"–"+max+".",names[key][1]+"：“"+s+"”必须在 "+min+"–"+max+" 范围内。",key);
 return value;
}
function parseField(raw,key,mode){
 const quartz=mode==="quartz",advanced=mode!=="linux";
 const ranges={second:[0,59],minute:[0,59],hour:[0,23],dom:[1,31],month:[1,12],dow:[quartz?1:0,7],year:[1970,2099]};
 const [min,max]=ranges[key], aliases=key==="month"?Object.fromEntries(MONTHS.map((v,i)=>[v,i+1])):key==="dow"?Object.fromEntries(DAYS.map((v,i)=>[v,i+(quartz?1:0)])):null;
 const number=s=>int(s,min,max,aliases,key), normal=n=>key==="dow"?(quartz?n-1:n%7):n;
 const result={raw,key,min,max,values:[],special:[],any:raw==="*"||raw==="?",star:raw.startsWith("*"),question:raw==="?"};
 if(raw==="?"){if(!advanced||!["dom","dow"].includes(key))fail(names[key][0]+": '?' is only allowed in the day fields of Spring/Quartz.",names[key][1]+"：? 仅用于 Spring/Quartz 的日期或星期字段。",key);return result;}
 const set=new Set();
 for(const token of raw.split(",")){
  if(!token)fail(names[key][0]+": empty list item.",names[key][1]+"：列表中有空元素。",key);
  let m;
  if(advanced&&key==="dom"){
   if((m=/^L(?:-(\d+))?(W)?$/.exec(token))){
    const n=m[1]?Number(m[1]):0;if(n>30||m[2]&&quartz&&n)fail("Unsupported last-day offset: "+token,"不支持的月末偏移："+token,key);
    result.special.push({type:m[2]?"lastWeekday":"lastDay",n});continue;
   }
   if((m=/^(\d+)W$/.exec(token))){result.special.push({type:"weekday",n:number(m[1])});continue;}
  }
  if(advanced&&key==="dow"){
   if(token==="L"&&quartz){set.add(6);continue;}
   if((m=/^([A-Z]{3}|\d+)L$/.exec(token))){result.special.push({type:"lastDow",n:normal(number(m[1]))});continue;}
   if((m=/^([A-Z]{3}|\d+)#([1-5])$/.exec(token))){result.special.push({type:"nthDow",n:normal(number(m[1])),nth:+m[2]});continue;}
  }
  if(/[?LW#]/.test(token.replace(/JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|SUN|MON|TUE|WED|THU|FRI|SAT/g,"")))fail(names[key][0]+": unsupported special syntax '"+token+"'.",names[key][1]+"：不支持的特殊语法“"+token+"”。",key);
  const chunks=token.split("/");
  if(chunks.length>2||chunks.length===2&&(!/^\d+$/.test(chunks[1])||+chunks[1]<1||+chunks[1]>max-min+1))fail(names[key][0]+": invalid step '"+token+"'.",names[key][1]+"：无效步长“"+token+"”。",key);
  const step=chunks.length===2?+chunks[1]:1, base=chunks[0];
  let start,end;
  if(base==="*"){start=min;end=max;}
  else if(base.includes("-")){const a=base.split("-");if(a.length!==2)fail("Invalid range: "+base,"无效范围："+base,key);start=number(a[0]);end=number(a[1]);}
  else{start=number(base);end=chunks.length===2?max:start;}
  if(end<start&&!quartz)fail(names[key][0]+": descending ranges are not supported in this dialect.",names[key][1]+"：该方言不支持逆序范围。",key);
  const width=max-min+1, count=end>=start?end-start:end+width-start;
  for(let i=0;i<=count;i+=step)set.add(normal(min+(start-min+i)%width));
 }
 if(quartz&&key==="dow"&&result.special.length&&(raw.includes(",")||result.special.length!==1))fail("Quartz does not support lists with L or # in day-of-week.","Quartz 星期字段的 L 或 # 不支持列表。",key);
 if(quartz&&key==="dom"&&result.special.some(x=>x.type==="weekday"||x.type==="lastWeekday")&&raw.includes(","))fail("Quartz W/LW must be a single day expression.","Quartz 的 W/LW 必须是单一日期表达式。",key);
 result.values=[...set].sort((a,b)=>a-b);result.set=set;
 return result;
}
function parse(input,choice="auto"){
 const original=String(input).trim(),mode=dialect(original,choice);
 if(!["linux","spring","quartz"].includes(mode))fail("Unknown dialect.","未知方言。");
 if(!original)fail("Enter a cron expression.","请输入 Cron 表达式。");
 let expression=original.toUpperCase(),macro=null;
 if(expression.startsWith("@")){
  macro=original.toLowerCase();if(mode==="quartz"||!MACROS[macro])fail("Unsupported macro: "+original+". @reboot has no calendar schedule.","不支持的宏："+original+"。@reboot 没有固定日历计划。");
  expression=(mode==="spring"?"0 ":"")+MACROS[macro];
  if(mode==="spring"&&macro==="@weekly")expression="0 0 0 * * 0";
 }
 const tokens=expression.split(/\s+/), keys=mode==="linux"?["minute","hour","dom","month","dow"]:["second","minute","hour","dom","month","dow"];
 if(mode==="quartz"&&tokens.length===7)keys.push("year");
 if(tokens.length!==keys.length)fail((mode==="linux"?"Linux needs 5":mode==="spring"?"Spring needs 6":"Quartz needs 6 or 7")+" fields; got "+tokens.length+".","字段数量错误："+(mode==="linux"?"Linux 需要 5 个":mode==="spring"?"Spring 需要 6 个":"Quartz 需要 6 或 7 个")+"字段，实际 "+tokens.length+" 个。");
 const fields=keys.map((key,i)=>parseField(tokens[i],key,mode)), f=Object.fromEntries(fields.map(x=>[x.key,x]));
 if(mode==="quartz"&&f.dom.question===f.dow.question)fail("Quartz requires exactly one '?' in day-of-month or day-of-week.","Quartz 要求月内日期和星期字段恰好有一个使用 ?。","dom");
 const times=[];for(const h of f.hour.values)for(const m of f.minute.values)for(const s of f.second?.values||[0])times.push(h*3600+m*60+s);
 return {original,expression,mode,macro,fields,f,times,ambiguous:choice==="auto"&&tokens.length===6&&!macro};
}
const date=(y,m,d)=>Date.UTC(y,m-1,d);
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const weekday=(y,m,d)=>new Date(date(y,m,d)).getUTCDay();
function nearest(y,m,n){const last=lastDay(y,m);if(n<1||n>last)return -1;const w=weekday(y,m,n);return w===6?(n===1?3:n-1):w===0?(n===last?n-2:n+1):n;}
function dayMatches(cron,y,m,d){
 const f=cron.f;if(f.year&&!f.year.set.has(y)||!f.month.set.has(m))return false;
 const w=weekday(y,m,d),last=lastDay(y,m);
 const dom=f.dom.any||f.dom.set?.has(d)||f.dom.special.some(s=>s.type==="lastDay"?d===last-s.n:s.type==="lastWeekday"?d===nearest(y,m,last-s.n):d===nearest(y,m,s.n));
 const dow=f.dow.any||f.dow.set?.has(w)||f.dow.special.some(s=>s.n===w&&(s.type==="lastDow"?d+7>last:Math.ceil(d/7)===s.nth));
 if(cron.mode==="linux")return f.dom.star||f.dow.star?dom&&dow:dom||dow;
 return dom&&dow;
}
const formatters=new Map(), offsetCache=new Map();
function fixedOffset(zone){
 const m=/^UTC([+-])(\d{2}):(\d{2})$/.exec(zone);if(!m)return null;
 const h=+m[2],min=+m[3],n=h*60+min;if(min>=60||n>(m[1]==="-"?720:840))return null;
 return (m[1]==="-"?-1:1)*n*60000;
}
function parts(ms,zone){
 const fixed=fixedOffset(zone);if(fixed!==null){const d=new Date(ms+fixed);return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:d.getUTCHours(),minute:d.getUTCMinutes(),second:d.getUTCSeconds()};}
 let f=formatters.get(zone);
 if(!f){f=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});formatters.set(zone,f);}
 const p={};for(const v of f.formatToParts(ms))if(v.type!=="literal")p[v.type]=+v.value;return p;
}
function offset(ms,zone){const fixed=fixedOffset(zone);if(fixed!==null)return fixed;const p=parts(ms,zone);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(ms/SEC)*SEC;}
function dayOffsets(day,zone){
 const fixed=fixedOffset(zone);if(fixed!==null)return [fixed];
 const key=zone+"|"+day;let a=offsetCache.get(key);if(a)return a;
 // Probe across the full UTC range of a local day including large offsets.
 const set=new Set();for(let h=-36;h<=48;h+=6)set.add(offset(day+h*3600000,zone));a=[...set];
 if(offsetCache.size>4096)offsetCache.clear();offsetCache.set(key,a);return a;
}
function lower(a,v){let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(a[m]<v)l=m+1;else r=m;}return l;}
function getOccurrences(cron,from,to,zone,limit=1000){
 if(!(Number.isFinite(from)&&Number.isFinite(to)&&to>from&&limit>0))return {times:[],truncated:false};
 const start=parts(from,zone),end=parts(to-1,zone);let day=date(start.year,start.month,start.day),last=date(end.year,end.month,end.day),result=[];
 // Iterate local calendar dates, not individual seconds/minutes. The matching
 // seconds-of-day array is searched by binary search and merged across offsets.
 for(;day<=last;day+=DAY){
  const d=new Date(day),y=d.getUTCFullYear(),m=d.getUTCMonth()+1,n=d.getUTCDate();
  if(cron.mode==="quartz"&&y>2099)break;
  if(!dayMatches(cron,y,m,n))continue;
  const offsets=dayOffsets(day,zone),streams=[];
  for(const o of offsets){const low=lower(cron.times,Math.ceil((from-day+o)/SEC));const high=lower(cron.times,Math.ceil((to-day+o)/SEC));if(low<high)streams.push({o,i:low,high});}
  while(streams.length){
   let idx=0,ms=Infinity;
   for(let j=0;j<streams.length;j++){const s=streams[j],v=day+cron.times[s.i]*SEC-s.o;if(v<ms){ms=v;idx=j;}}
   const stream=streams[idx];stream.i++;if(stream.i>=stream.high)streams.splice(idx,1);
   if(offsets.length>1&&offset(ms,zone)!==stream.o)continue; // skip nonexistent local times; repeat valid ambiguous instants
   if(result[result.length-1]!==ms)result.push(ms);
   if(result.length>limit)return {times:result.slice(0,limit),truncated:true};
  }
 }
 return {times:result,truncated:false};
}
function next(cron,after,zone,count=10){
 const from=Math.floor(after/SEC)*SEC+SEC;
 // Exponential search avoids looking centuries ahead for ordinary schedules.
 const p=parts(from,zone), cap=cron.mode==="quartz"?Date.UTC(2100,0,2):Date.UTC(p.year+400,p.month-1,p.day)+2*DAY;
 let span=DAY,result=[];
 while(from<cap){const end=Math.min(cap,from+span),r=getOccurrences(cron,from,end,zone,count);result=r.times;if(result.length>=count||end===cap)break;span*=4;}
 return result;
}
function overlap(events){
 // Half-open intervals [start,end), instantaneous triggers are zero duration.
 // Count simultaneous triggers and active executions, including self-overlap.
 const map=new Map(),at=t=>{let x=map.get(t);if(!x){x={start:0,end:0,point:0};map.set(t,x);}return x;};
 for(const e of events){if(e.end>e.start){at(e.start).start++;at(e.end).end++;}else at(e.start).point++;}
 const times=[...map.keys()].sort((a,b)=>a-b),regions=[],points=[];let active=0,max=0;
 for(let i=0;i<times.length;i++){const t=times[i],x=map.get(t);active-=x.end;active+=x.start;const count=active+x.point;max=Math.max(max,count);
  if(x.point&&count>=2)points.push({time:t,count});
  if(active>=2&&i+1<times.length){const end=times[i+1],last=regions[regions.length-1];if(last&&last.end===t&&last.count===active)last.end=end;else regions.push({start:t,end,count:active});}
 }
 return {regions,points,max};
}
root.CronLensEngine={parse,dialect,dayMatches,parts,offset,fixedOffset,getOccurrences,next,overlap,names,DAY,SEC};
})(globalThis);
