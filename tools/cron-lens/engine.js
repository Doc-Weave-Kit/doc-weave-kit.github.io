/* CronLens: independent calendar evaluator for Vixie-style Linux cron,
 * Spring 5.3+ CronExpression and common Quartz CronTrigger syntax.
 * Calendar projections use browser IANA timezone data, not server misfire rules.
 */
(function(root){"use strict";
const SEC=1000,DAY=86400000,MONTHS="JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" "),DAYS="SUN MON TUE WED THU FRI SAT".split(" ");
const MACROS={"@yearly":"0 0 1 1 *","@annually":"0 0 1 1 *","@monthly":"0 0 1 * *","@weekly":"0 0 * * 0","@daily":"0 0 * * *","@midnight":"0 0 * * *","@hourly":"0 * * * *"};
const names={second:["Second","秒"],minute:["Minute","分钟"],hour:["Hour","小时"],dom:["Day of Month","月内日期"],month:["Month","月份"],dow:["Day of Week","星期"],year:["Year","年份"]};
const fail=(en,zh,field=null)=>{const e=new Error(en);e.zh=zh;e.field=field;throw e;};
function dialect(input,choice){
 if(!["linux","spring","quartz"].includes(choice))fail("Select an explicit Cron Dialect: Linux, Spring or Quartz.","请选择明确的 Cron 方言：Linux、Spring 或 Quartz。","dialect");
 return choice;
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
    const n=m[1]?Number(m[1]):0;if(n>30)fail("Unsupported last-day offset: "+token,"不支持的月末偏移："+token,key);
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
  if(base==="*"){start=mode==="spring"&&key==="dow"?1:min;end=max;}
  else if(base.includes("-")){const a=base.split("-");if(a.length!==2)fail("Invalid range: "+base,"无效范围："+base,key);start=number(a[0]);end=number(a[1]);
   if(mode==="spring"&&key==="dow"){
    if(a[1]==="SUN")end=7;
    if(a[0]==="SUN"&&end===7&&a[1]==="SUN")start=7;
    if(start===7&&end!==7)start=0;
   }}
  else{start=number(base);end=chunks.length===2?max:start;}
  if(end<start&&(!quartz||key==="year"))fail(names[key][0]+": descending ranges are not supported in this dialect.",names[key][1]+"：该方言不支持逆序范围。",key);
  const width=max-min+1, count=end>=start?end-start:end+width-start;
  for(let i=0;i<=count;i+=step)set.add(normal(min+(start-min+i)%width));
 }
 if(quartz&&key==="dow"&&raw.includes(",")&&(result.special.length||raw.split(",").includes("L")))fail("Quartz does not support lists with L or # in day-of-week.","Quartz 星期字段的 L 或 # 不支持列表。",key);
 if(quartz&&key==="dom"&&result.special.some(x=>x.type==="weekday"||x.type==="lastWeekday")&&raw.includes(","))fail("Quartz W/LW must be a single day expression.","Quartz 的 W/LW 必须是单一日期表达式。",key);
 result.values=[...set].sort((a,b)=>a-b);result.set=set;
 return result;
}
const clocks=new Map();
function parse(input,choice){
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
 const seconds=f.second?.values||[0],key=[f.hour.values,f.minute.values,seconds].join("|");
 let times=clocks.get(key);
 if(!times){
  times=new Uint32Array(f.hour.values.length*f.minute.values.length*seconds.length);
  let i=0;
  for(const h of f.hour.values)for(const m of f.minute.values)for(const s of seconds)times[i++]=h*3600+m*60+s;
  if(clocks.size>=16)clocks.clear();
  clocks.set(key,times);
 }
 const step=times.length>1?times[1]-times[0]:86400;
 const period=times.every((v,i)=>v===times[0]+step*i)?step*SEC:0;
 return {original,expression,mode,macro,fields,f,times,period};
}
const date=(y,m,d)=>Date.UTC(y,m-1,d);
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const weekday=(y,m,d)=>new Date(date(y,m,d)).getUTCDay();
function nearest(y,m,n){const last=lastDay(y,m);if(n<1||n>last)return -1;const w=weekday(y,m,n);return w===6?(n===1?3:n-1):w===0?(n===last?n-2:n+1):n;}
function dayMatches(cron,y,m,d){
 const f=cron.f;if(cron.mode==="quartz"&&(y<1970||y>2099))return false;
 if(f.year&&!f.year.set.has(y)||!f.month.set.has(m))return false;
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
 if(!f){f=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});if(formatters.size>=32)formatters.clear();formatters.set(zone,f);}
 const p={};for(const v of f.formatToParts(ms))if(v.type!=="literal")p[v.type]=+v.value;return p;
}
function offset(ms,zone){const fixed=fixedOffset(zone);if(fixed!==null)return fixed;const p=parts(ms,zone);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(ms/SEC)*SEC;}
// Traverse UTC in order. Intersect each constant-offset interval with its
// local dates, so a repeated hour yields two disjoint UTC slices.
function utcDaySlices(day,zone){
 const fixed=zone==="UTC"?0:fixedOffset(zone);
 if(fixed!==null)return [[day,day+DAY,fixed]];
 const key=zone+"|"+day;
 if(offsetCache.has(key))return offsetCache.get(key);
 const result=[];
 let a=day,o=offset(a,zone);
 for(let b=day+3600000;b<=day+DAY;b+=3600000){
  const next=offset(b,zone);
  if(o===next)continue;
  let lo=b-3600000,hi=b;
  while(hi-lo>SEC){
   const mid=lo+Math.floor((hi-lo)/(2*SEC))*SEC;
   if(offset(mid,zone)===o)lo=mid;else hi=mid;
  }
  result.push([a,hi,o]);a=hi;o=next;
 }
 if(a<day+DAY)result.push([a,day+DAY,o]);
 if(offsetCache.size>=4096)offsetCache.clear();
 offsetCache.set(key,result);
 return result;
}
function lower(a,v){let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(a[m]<v)l=m+1;else r=m;}return l;}
function wallInstants(wall,zone){
 const local=Math.floor(wall/DAY)*DAY,choices=[];
 for(let day=local-DAY;day<=local+DAY;day+=DAY){
  for(const [a,b,o] of utcDaySlices(day,zone)){
   const ms=wall-o;
   if(a<=ms&&ms<b)choices.push(ms);
  }
 }
 return choices;
}
function* blocks(cron,from,to,zone){
 const values=cron.times;
 for(let day=Math.floor(from/DAY)*DAY;day<to;day+=DAY){
  for(const [a,b,o] of utcDaySlices(day,zone)){
   const start=Math.max(a,from),end=Math.min(b,to);
   for(let local=Math.floor((start+o)/DAY)*DAY;local<end+o;local+=DAY){
    const d=new Date(local),y=d.getUTCFullYear();
    if(!dayMatches(cron,y,d.getUTCMonth()+1,d.getUTCDate()))continue;
    const base=local-o,lo=lower(values,(start-base)/SEC),hi=lower(values,(end-base)/SEC);
    if(lo<hi)yield {base,lo,hi,values};
   }
  }
 }
}
function getOccurrences(cron,from,to,zone,limit=1000){
 const times=[];
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from||limit<=0)return {times,truncated:false};
 for(const {base,lo,hi,values} of blocks(cron,from,to,zone)){
  for(let i=lo;i<hi;i++){
   if(times.length>=limit)return {times,truncated:true};
   times.push(base+values[i]*SEC);
  }
 }
 return {times,truncated:false};
}
function next(cron,after,zone,count=10){
 if(!Number.isSafeInteger(after)||!Number.isSafeInteger(count)||count<1||count>1000)return [];
 const from=Math.floor(after/SEC)*SEC+SEC,p=parts(from,zone),result=[];
 const cap=cron.mode==="quartz"?Date.UTC(2100,0,2):Date.UTC(p.year+400,p.month-1,p.day)+2*DAY;
 // Prefilter local dates before consulting Intl. Each matching local date
 // can only touch the preceding, same or following UTC day. Union in order.
 let cursor=from;
 for(let local=Math.floor(from/DAY)*DAY-DAY;local<cap+DAY;local+=DAY){
  const d=new Date(local),y=d.getUTCFullYear(),m=d.getUTCMonth()+1;
  if(!cron.f.month.set.has(m)||cron.f.year&&!cron.f.year.set.has(y)){
   local=Date.UTC(y,m,1)-DAY;continue;
  }
  if(!dayMatches(cron,y,m,d.getUTCDate()))continue;
  const end=Math.min(cap,local+2*DAY),start=Math.max(cursor,local-DAY);
  if(end<=start)continue;
  result.push(...getOccurrences(cron,start,end,zone,count-result.length).times);
  if(result.length===count)break;
  cursor=end;
 }
 return result;
}
root.CronLensEngine={parse,dialect,dayMatches,parts,offset,fixedOffset,wallInstants,blocks,getOccurrences,next,names,DAY,SEC};
})(globalThis);
