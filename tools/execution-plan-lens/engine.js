/* Database-independent plan model, analysis, comparison and layout.
   Adapter contract: {id, label, detect(input), parse(input) -> {dialect,version,statements,notes}}.
   Each statement owns roots; each node owns children, object, metrics, warnings, properties.
   Missing metrics MUST be null, never fabricated zero. Units: milliseconds, rows, KB, pages.
   Adapter-specific properties are opaque to the core. */
(function(root){"use strict";
const adapters=new Map();
function register(adapter){if(!adapter||typeof adapter.id!=="string"||typeof adapter.detect!=="function"||typeof adapter.parse!=="function"||adapters.has(adapter.id))throw Error("Invalid or duplicate plan adapter");adapters.set(adapter.id,adapter);}
function parse(input,id="auto"){
 if(typeof input!=="string"||!input.trim())throw Error("EMPTY_INPUT");
 if(input.length>25*1024*1024)throw Error("INPUT_TOO_LARGE");
 const adapter=id==="auto"?[...adapters.values()].find(a=>a.detect(input)):adapters.get(id);
 if(!adapter)throw Error("UNSUPPORTED_FORMAT");
 return adapter.parse(input);
}
function flatten(roots){const out=[],stack=[...roots].reverse();while(stack.length){const n=stack.pop();out.push(n);for(let i=n.children.length-1;i>=0;i--)stack.push(n.children[i]);}return out;}
const known=n=>typeof n==="number"&&Number.isFinite(n);
function ratio(n){
 const m=n.metrics;
 // EstimateRows is per estimated execution. Compare to actual rows per
 // actual execution only when actual execution count is known and nonzero.
 // Parallel per-thread execution counters are not a global invocation count:
 // avoid ratio for multiple worker counters, unless adapter proves comparability.
 if(!known(m.actualRows)||!known(m.estimatedRows)||!known(m.comparableExecutions)||m.comparableExecutions<=0)return null;
 const actual=m.actualRows/m.comparableExecutions,estimated=m.estimatedRows;
 if(actual===estimated)return {factor:1,direction:"equal",actual,estimated};
 if(actual===0||estimated===0)return {factor:Infinity,direction:actual>estimated?"under":"over",actual,estimated};
 return {factor:Math.max(actual/estimated,estimated/actual),direction:actual>estimated?"under":"over",actual,estimated};
}
function diagnostics(statement){
 const result=statement.warnings.map(w=>({...w,nodeKey:null}));
 for(const n of flatten(statement.roots)){
  for(const w of n.warnings)result.push({...w,nodeKey:n.key});
  const q=ratio(n);
  if(q&&q.factor>=10)result.push({code:"cardinality",severity:"notice",nodeKey:n.key,values:q});
 }
 return result;
}
function localCost(node){
 // SQL Server exposes estimated local CPU/I/O; don't subtract child costs
 // from the subtree (which may include repeated executions).
 const m=node.metrics;return known(m.estimatedCPU)&&known(m.estimatedIO)?m.estimatedCPU+m.estimatedIO:null;
}
function layout(roots,{width=222,height=112,gapX=82,gapY=26,maxNodes=2500}={}){
 const nodes=[],edges=[],positions=new Map();let leaf=0,maxDepth=0;
 const forest=roots.map(n=>({n,d:0,done:false})).reverse(),stack=forest;
 while(stack.length){
  const e=stack.pop(),n=e.n;if(!e.done){
   if(nodes.length>=maxNodes)throw Error("TOO_MANY_NODES");
   maxDepth=Math.max(maxDepth,e.d);nodes.push(n);stack.push({...e,done:true});
   for(let i=n.children.length-1;i>=0;i--)stack.push({n:n.children[i],d:e.d+1,done:false});
  }else{
   const y=n.children.length?(positions.get(n.children[0].key).y+positions.get(n.children[n.children.length-1].key).y)/2:24+leaf++*(height+gapY);
   positions.set(n.key,{x:24+e.d*(width+gapX),y,w:width,h:height});
   for(const ch of n.children)edges.push({parent:n,child:ch});
  }
 }
 return {nodes:nodes.map(n=>({node:n,...positions.get(n.key)})),edges:edges.map(e=>({parent:e.parent,child:e.child,from:positions.get(e.child.key),to:positions.get(e.parent.key)})),width:48+(maxDepth+1)*width+maxDepth*gapX,height:48+Math.max(1,leaf)*height+Math.max(0,leaf-1)*gapY};
}
function summary(s){const nodes=flatten(s.roots);return {count:nodes.length,actualNodes:nodes.filter(n=>known(n.metrics.actualRows)).length,warnings:diagnostics(s).length,estimatedCost:s.metrics.estimatedCost,elapsedMs:s.metrics.elapsedMs,cpuMs:s.metrics.cpuMs,grantedKB:s.metrics.grantedKB,usedKB:s.metrics.usedKB,dop:s.metrics.dop};}
function histogram(s){const m=new Map();for(const n of flatten(s.roots)){const key=n.kind||n.label;m.set(key,(m.get(key)||0)+1);}return m;}
function compare(a,b){
 const x=summary(a),y=summary(b),changes=[];
 for(const key of ["estimatedCost","elapsedMs","cpuMs","grantedKB","usedKB","dop","count","warnings"]){const before=x[key],after=y[key];changes.push({key,before,after,delta:known(before)&&known(after)?after-before:null,percent:known(before)&&known(after)&&before!==0?(after-before)/Math.abs(before)*100:null});}
 const A=histogram(a),B=histogram(b),operators=[...new Set([...A.keys(),...B.keys()])].sort().map(kind=>({kind,before:A.get(kind)||0,after:B.get(kind)||0})).filter(x=>x.before!==x.after);
 // Node IDs are local to a plan. Match unique physical/logical/object signatures only.
 const signatures=s=>{const m=new Map();for(const n of flatten(s.roots)){const k=JSON.stringify([n.kind,n.logical,n.object?.database,n.object?.schema,n.object?.table,n.object?.index]);if(!m.has(k))m.set(k,[]);m.get(k).push(n);}return m;};
 const aa=signatures(a),bb=signatures(b),matched=[],ambiguous=[];
 for(const [k,v] of aa){const w=bb.get(k);if(!w)continue;if(v.length===1&&w.length===1)matched.push({before:v[0],after:w[0]});else ambiguous.push(k);}
 return {changes,operators,matched,ambiguous:ambiguous.length,sameText:!!a.text&&a.text===b.text};
}
root.PlanLens={register,parse,flatten,diagnostics,ratio,localCost,layout,summary,compare,known,adapters};
})(globalThis);
