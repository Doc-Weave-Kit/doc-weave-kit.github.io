(function(root){"use strict";
const E=root.CronLensEngine;
const modes=["spring","quartz","linux"],days=["SUN","MON","TUE","WED","THU","FRI","SAT"],months=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
const valuePattern="(?:\\d+|[A-Z]{3})";
function keys(mode,year=false){return [...(mode==="linux"?[]:["second"]),"minute","hour","dom","month","dow",...(mode==="quartz"&&year?["year"]:[])];}
function bounds(key,mode){return {second:[0,59],minute:[0,59],hour:[0,23],dom:[1,31],month:[1,12],dow:[mode==="quartz"?1:0,7],year:[1970,2099]}[key];}
function options(key,mode){const out=["every","exact","list","range","step","startStep","rangeStep"];
 if(mode!=="linux"&&["dom","dow"].includes(key))out.push("none");
 if(mode!=="linux"&&key==="dom"){out.push("last","lastOffset","lastWeekday","nearest");if(mode==="spring")out.push("lastOffsetWeekday");}
 if(mode!=="linux"&&key==="dow")out.push("nth","lastDow");
 out.push("custom");return out;
}
function rule(type,a="",b="",c=""){return {type,a:String(a),b:String(b),c:String(c)};}
function decode(raw,key,mode){
 const original=String(raw??""),v=original.toUpperCase();let m,r;
 if(v==="*")r=rule("every");else if(v==="?")r=rule("none");
 else if(v==="L"&&key==="dom")r=rule("last");else if(v==="LW")r=rule("lastWeekday");
 else if((m=/^L-(\d+)(W)?$/.exec(v)))r=rule(m[2]?"lastOffsetWeekday":"lastOffset",m[1]);
 else if((m=/^(\d+)W$/.exec(v)))r=rule("nearest",m[1]);
 else if((m=new RegExp("^("+valuePattern+")#([1-5])$").exec(v)))r=rule("nth",m[1],m[2]);
 else if((m=new RegExp("^("+valuePattern+")L$").exec(v)))r=rule("lastDow",m[1]);
 else if((m=/^\*\/(\d+)$/.exec(v)))r=rule("step",m[1]);
 else if((m=new RegExp("^("+valuePattern+")-("+valuePattern+")/(\\d+)$").exec(v)))r=rule("rangeStep",m[1],m[2],m[3]);
 else if((m=new RegExp("^("+valuePattern+")/(\\d+)$").exec(v)))r=rule("startStep",m[1],m[2]);
 else if((m=new RegExp("^("+valuePattern+")-("+valuePattern+")$").exec(v)))r=rule("range",m[1],m[2]);
 else if(new RegExp("^"+valuePattern+"(?:,"+valuePattern+")+$").test(v))r=rule("list",v);
 else if(new RegExp("^"+valuePattern+"$").test(v))r=rule("exact",v);
 else r=rule("custom",original);
 if(!options(key,mode).includes(r.type))r=rule("custom",original);
 return r;
}
function encode(r){switch(r.type){case "every":return "*";case "none":return "?";case "last":return "L";case "lastWeekday":return "LW";case "lastOffset":return "L-"+r.a;case "lastOffsetWeekday":return "L-"+r.a+"W";case "nearest":return r.a+"W";case "nth":return r.a+"#"+r.b;case "lastDow":return r.a+"L";case "step":return "*/"+r.a;case "startStep":return r.a+"/"+r.b;case "rangeStep":return r.a+"-"+r.b+"/"+r.c;case "range":return r.a+"-"+r.b;default:return r.a;}}
function defaults(mode){return fromExpression(mode==="linux"?"0 0 * * *":mode==="quartz"?"0 0 0 * * ?":"0 0 0 * * *",mode);}
function fromExpression(expression,choice){
 const original=String(expression??"").trim(),mode=E.dialect(original,choice);
 if(!original){const d=defaults(mode);return {...d,original:"",originalChoice:choice,dirty:true};}
 let parsed=null;try{parsed=E.parse(original,mode)}catch{}
 const expanded=parsed?.expression||original,tokens=expanded.trim().split(/\s+/),year=mode==="quartz"&&tokens.length===7,ks=keys(mode,year),rules={};
 if(tokens.length!==ks.length){const d=defaults(mode);return {...d,original,originalChoice:choice,raw:original,dirty:false};}
 ks.forEach((key,i)=>rules[key]=decode(tokens[i],key,mode));
 return {mode,year,rules,original,originalChoice:choice,dirty:false,raw:null};
}
function generate(s){if(s.raw!==null)return s.raw;if(!s.dirty&&s.original)return s.original;return keys(s.mode,s.year).map(k=>encode(s.rules[k]||rule("every"))).join(" ");}
function validate(s){const expr=generate(s);try{return {expr,parsed:E.parse(expr,s.mode),error:null}}catch(error){return {expr,parsed:null,error}}}
function initialRule(type,key,mode){const [min,max]=bounds(key,mode),v=key==="dow"?"MON":key==="month"?"JAN":String(min),end=key==="dow"?"FRI":key==="month"?"DEC":String(max);
 switch(type){case "exact":return rule(type,v);case "list":return rule(type,v);case "range":return rule(type,v,end);case "step":return rule(type,"5");case "startStep":return rule(type,v,"2");case "rangeStep":return rule(type,v,end,"2");case "lastOffset":case "lastOffsetWeekday":return rule(type,"1");case "nearest":return rule(type,"15");case "nth":return rule(type,"MON","1");case "lastDow":return rule(type,"FRI");case "custom":return rule(type,"*");default:return rule(type);}}
function setRule(s,key,r){s.rules[key]=r;s.dirty=true;s.raw=null;
 if(s.mode==="quartz"&&(key==="dom"||key==="dow")){
 const other=key==="dom"?"dow":"dom";
 if(r.type==="none"&&encode(s.rules[other])==="?")s.rules[other]=rule("every");
 else if(encode(r)!=="?"&&encode(s.rules[other])!=="?")s.rules[other]=rule("none");
 }}
function yearEnabled(s,on){s.year=on;s.dirty=true;if(on&&!s.rules.year)s.rules.year=rule("every");}
function presets(mode){
 const rows=[
 ["minute","Every Minute","每分钟","* * * * *"],
 ["five","Every 5 Minutes","每 5 分钟","*/5 * * * *"],
 ["hour","Every Hour","每小时","0 * * * *"],
 ["twohours","Every 2 Hours","每 2 小时","0 */2 * * *"],
 ["midnight","Every Day at Midnight","每天午夜","0 0 * * *"],
 ["daily8","Every Day at 8 AM","每天上午 8 点","0 8 * * *"],
 ["weekday","Weekdays at 9 AM","工作日上午 9 点","0 9 * * MON-FRI"],
 ["monday","Every Monday","每周一","0 0 * * MON"],
 ["first","First Day of Every Month","每月第一天","0 0 1 * *"],
 ["first9","First Day of Every Month at 9 AM","每月 1 日上午 9 点","0 9 1 * *"],
 ["last","Last Day of Every Month","每月最后一天","0 0 L * *"]];
 return rows.filter(r=>mode!=="linux"||r[0]!=="last").map(([id,en,zh,expr])=>{const f=expr.split(" ");if(mode==="quartz"){if(f[4]!=="*")f[2]="?";else f[4]="?";}return {id,en,zh,expr:(mode==="linux"?"":"0 ")+f.join(" ")};});
}
function choices(key,mode){if(key==="dow")return days.map((v,i)=>({value:v,en:v,zh:"日一二三四五六"[i]}));if(key==="month")return months.map((v,i)=>({value:v,en:v,zh:(i+1)+"月"}));if(key==="dom")return Array.from({length:31},(_,i)=>({value:String(i+1),en:String(i+1),zh:String(i+1)}));return [];}
function normalizedChoice(key,mode,value){const u=String(value).toUpperCase();if(/^\d+$/.test(u)){const n=+u;if(key==="dow"&&n>=bounds(key,mode)[0]&&n<=7)return days[mode==="quartz"?n-1:n%7];if(key==="month"&&n>=1&&n<=12)return months[n-1];if(key==="dom"&&n>=1&&n<=31)return String(n);}return u;}
root.CronLensBuilderModel={modes,keys,bounds,options,rule,decode,encode,defaults,fromExpression,generate,validate,initialRule,setRule,yearEnabled,presets,choices,normalizedChoice};
})(globalThis);