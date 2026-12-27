/* SQL Server ShowPlan adapter. Native XML DOM; no external entities, no uploads.
   Reference: Microsoft SQL Server Showplan operator reference and STATISTICS XML.
   Runtime counters are reported as captured, not inferred from estimates. */
(function(root){"use strict";
const E=root.PlanLens,NS="http://schemas.microsoft.com/sqlserver/2004/07/showplan";
const name=n=>n.localName||n.nodeName?.split(":").at(-1);
const children=n=>Array.from(n?.children||[]);
const direct=(n,k)=>children(n).filter(x=>name(x)===k);
const first=(n,k)=>direct(n,k)[0];
const attr=(n,k)=>n?.hasAttribute(k)?n.getAttribute(k):null;
const num=(n,k)=>{const v=attr(n,k);return v!==null&&v.trim()!==""&&Number.isFinite(Number(v))?Number(v):null;};
const attrs=n=>Object.fromEntries(Array.from(n?.attributes||[]).map(a=>[a.name,a.value]));
const sum=(a,k)=>a.length&&a.every(x=>num(x,k)!==null)?a.reduce((s,x)=>s+num(x,k),0):null;
const max=(a,k)=>a.length&&a.every(x=>num(x,k)!==null)?Math.max(...a.map(x=>num(x,k))):null;
// Walk only within an operator's own scope; never absorb a child operator's metrics.
function owned(n,stop=new Set(["RelOp","QueryPlan"])){const out=[],stack=children(n).reverse();while(stack.length){const x=stack.pop();if(stop.has(name(x)))continue;out.push(x);const c=children(x);for(let i=c.length-1;i>=0;i--)stack.push(c[i]);}return out;}
function nearest(n,key,barriers=new Set()){const result=[],stack=children(n).reverse();while(stack.length){const x=stack.pop(),k=name(x);if(k===key){result.push(x);continue;}if(barriers.has(k))continue;const c=children(x);for(let i=c.length-1;i>=0;i--)stack.push(c[i]);}return result;}
function detail(n,limit=350){const list=[],stack=children(n).reverse().map(x=>[x,0]);let clipped=false;while(stack.length){const [x,d]=stack.pop();if(["RelOp","QueryPlan"].includes(name(x)))continue;if(list.length>=limit){clipped=true;break;}list.push({name:name(x),depth:d,attributes:attrs(x),text:children(x).length?"":(x.textContent||"").slice(0,1000)});const c=children(x);for(let i=c.length-1;i>=0;i--)stack.push([c[i],d+1]);}return {items:list,clipped};}
function warning(x){const k=name(x),a=attrs(x);return {code:k,severity:/Spill|NoJoinPredicate|PlanAffectingConvert|MemoryGrantWarning|ColumnsWithNoStatistics|Wait/i.test(k)?"warning":"notice",attributes:a};}
function warnings(n){const w=first(n,"Warnings");if(!w)return [];const a=attrs(w),res=children(w).map(warning);for(const [k,v] of Object.entries(a))if(v!=="false"&&v!=="0")res.push({code:k,severity:"warning",attributes:{value:v}});return res;}
function object(n){if(!n)return null;return {database:attr(n,"Database"),schema:attr(n,"Schema"),table:attr(n,"Table"),index:attr(n,"Index"),alias:attr(n,"Alias"),storage:attr(n,"Storage"),indexKind:attr(n,"IndexKind")};}
function node(rel,key,counter,depth=0){
 if(depth>200||++counter.count>2500)throw Error("TOO_MANY_NODES");
 const physical=attr(rel,"PhysicalOp")||"Unknown operator",logical=attr(rel,"LogicalOp");
 const scope=owned(rel),rt=first(rel,"RunTimeInformation"),threads=direct(rt,"RunTimeCountersPerThread");
 const objects=scope.filter(x=>name(x)==="Object").map(object),obj=objects[0]||null;
 const actualExecutions=sum(threads,"ActualExecutions"),m={
  estimatedRows:num(rel,"EstimateRows"),estimatedRowsRead:num(rel,"EstimatedRowsRead"),
  estimatedCPU:num(rel,"EstimateCPU"),estimatedIO:num(rel,"EstimateIO"),estimatedSubtreeCost:num(rel,"EstimatedTotalSubtreeCost"),
  estimatedRebinds:num(rel,"EstimateRebinds"),estimatedRewinds:num(rel,"EstimateRewinds"),estimatedRowSize:num(rel,"AvgRowSize"),
  actualRows:sum(threads,"ActualRows"),actualRowsRead:sum(threads,"ActualRowsRead"),actualExecutions,
  comparableExecutions:threads.length===1?actualExecutions:null,
  cpuMs:sum(threads,"ActualCPUms"),elapsedMs:max(threads,"ActualElapsedms"),
  logicalReads:sum(threads,"ActualLogicalReads"),physicalReads:sum(threads,"ActualPhysicalReads"),
  readAheads:sum(threads,"ActualReadAheads"),lobLogicalReads:sum(threads,"ActualLobLogicalReads"),
  segmentReads:sum(threads,"ActualSegmentReads"),segmentSkips:sum(threads,"ActualSegmentSkips")
 };
 const executionModes=[...new Set(threads.map(x=>attr(x,"ActualExecutionMode")).filter(Boolean))];
 const predicates=scope.filter(x=>name(x)==="ScalarOperator"&&attr(x,"ScalarString")!==null).map(x=>attr(x,"ScalarString")).filter((x,i,a)=>a.indexOf(x)===i).slice(0,80);
 const child=nearest(rel,"RelOp",new Set(["QueryPlan"]));
 return {key,sourceId:attr(rel,"NodeId"),label:physical,kind:physical,logical,object:obj,objects,metrics:m,warnings:warnings(rel),mode:executionModes.join(" / ")||attr(rel,"EstimatedExecutionMode"),parallel:attr(rel,"Parallel"),predicates,properties:{attributes:attrs(rel),threads:threads.map(attrs),detail:detail(rel)},children:child.map((n,i)=>node(n,key+"."+i,counter,depth+1))};
}
function parse(input){
 if(/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(input))throw Error("UNSAFE_XML");
 const xml=new DOMParser().parseFromString(input,"application/xml"),r=xml.documentElement;
 if(!r||name(r)==="parsererror"||xml.getElementsByTagNameNS("*","parsererror").length)throw Error("INVALID_XML");
 if(name(r)!=="ShowPlanXML"||r.namespaceURI!==NS)throw Error("UNSUPPORTED_FORMAT");
 const queryPlans=Array.from(r.getElementsByTagNameNS(NS,"QueryPlan"));
 const statements=[],counter={count:0};
 for(const qp of queryPlans){
  const roots=nearest(qp,"RelOp",new Set(["QueryPlan"]));if(!roots.length)continue;
  let stmt=qp.parentElement;while(stmt&&stmt!==r&&!/^Stmt/.test(name(stmt)))stmt=stmt.parentElement;
  if(!stmt||stmt===r)stmt=null;
  const i=statements.length,qt=first(qp,"QueryTimeStats"),mg=first(qp,"MemoryGrantInfo");
  const missing=first(qp,"MissingIndexes"),warn=warnings(qp);
  if(missing)for(const group of direct(missing,"MissingIndexGroup"))warn.push({code:"MissingIndex",severity:"notice",attributes:attrs(group),details:detail(group,100)});
  const m={estimatedCost:num(stmt,"StatementSubTreeCost"),elapsedMs:num(qt,"ElapsedTime"),cpuMs:num(qt,"CpuTime"),grantedKB:num(mg,"GrantedMemory"),usedKB:num(mg,"MaxUsedMemory"),requestedKB:num(mg,"RequestedMemory"),dop:num(qp,"DegreeOfParallelism")};
  if(m.estimatedCost===null&&roots.length===1)m.estimatedCost=num(roots[0],"EstimatedTotalSubtreeCost");
  statements.push({key:"s"+i,sourceId:attr(stmt,"StatementId"),label:attr(stmt,"StatementType")||"Query plan",text:attr(stmt,"StatementText")||"",queryHash:attr(stmt,"QueryHash"),planHash:attr(stmt,"QueryPlanHash"),metrics:m,warnings:warn,properties:{statement:attrs(stmt),queryPlan:attrs(qp),memory:attrs(mg),time:attrs(qt),detail:detail(qp,300)},roots:roots.map((x,j)=>node(x,"s"+i+"."+j,counter))});
 }
 if(!statements.length)throw Error("NO_PLAN");
 return {dialect:"sqlserver",version:attr(r,"Version"),build:attr(r,"Build"),statements,notes:["Runtime values are optional; estimates are not elapsed time. CPU is the sum of captured thread CPU; elapsed is the maximum reported thread elapsed. Cardinality ratios are shown only for comparable single-counter operators."]};
}
E.register({id:"sqlserver",label:"SQL Server",detect:s=>/<(?:[\w.-]+:)?ShowPlanXML(?:\s|>)/.test(s),parse});
})(globalThis);
