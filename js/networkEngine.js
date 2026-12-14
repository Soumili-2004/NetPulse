/* networkEngine.js - pure logic, no DOM. */
var NP=NP||{};
NP.engine=(function(){
const C=NP.COMPONENTS,byId={};C.forEach(c=>byId[c.id]=c);
const STATUSES=['operational','degraded','failed','maintenance','unknown'];
const TARGET={fail:'failed',recover:'operational',degrade:'degraded',maintain:'maintenance'};
const dependents={};C.forEach(c=>dependents[c.id]=[]);
C.forEach(c=>c.req.concat(c.opt).forEach(d=>dependents[d].push(c.id)));
const isDown=s=>s==='failed'||s==='maintenance';

/* Dependency rule (evaluated recursively, memoised, cycle-safe):
   1. Own state failed/maintenance/unknown -> that state (direct).
   2. Any REQUIRED dependency down (failed/maintenance) -> failed (affected).
   3. Own state degraded, or a required dep degraded, or any OPTIONAL dep not operational -> degraded.
   4. Otherwise operational. Because it is recomputed from base states, recovery is automatic and
   independent failures / maintenance are never overwritten. */
function evaluate(base){
 const memo={};
 const ev=id=>{
  if(memo[id])return memo[id];
  memo[id]={status:'unknown',affected:false}; // cycle guard
  const c=byId[id],own=base[id];let r;
  if(own==='failed'||own==='maintenance'||own==='unknown')r={status:own,affected:false};
  else{
   const rq=c.req.map(ev),op=c.opt.map(ev);
   if(rq.some(x=>isDown(x.status)))r={status:'failed',affected:true};
   else if(own==='degraded')r={status:'degraded',affected:false};
   else if(rq.some(x=>x.status==='degraded')||op.some(x=>x.status!=='operational'))r={status:'degraded',affected:true};
   else r={status:'operational',affected:false};
  }
  return memo[id]=r;};
 C.forEach(c=>ev(c.id));return memo;}

/* BFS over dependents: returns affected components in propagation order with their depth. */
function impact(base,id){
 const e=evaluate(base),seen=new Set([id]),out=[],q=[[id,0]];
 while(q.length){const[n,d]=q.shift();
  dependents[n].forEach(m=>{if(seen.has(m))return;seen.add(m);q.push([m,d+1]);
   if(e[m].affected)out.push({id:m,depth:d+1,status:e[m].status});});}
 return out;}

function validate(base,id,a){
 const c=byId[id],s=base[id];
 if(!c)return'Unknown component.';if(!TARGET[a])return'Unknown action.';
 if(a==='fail'){if(s==='failed')return c.name+' has already failed.';if(s==='maintenance')return c.name+' is under maintenance. End maintenance first.';}
 if(a==='recover'&&s==='operational')return c.name+' is already operational.';
 if(a==='degrade'&&s!=='operational')return'Only operational components can be degraded ('+c.name+' is '+s+').';
 if(a==='maintain'&&s!=='operational'&&s!=='degraded')return c.name+' must be operational or degraded to enter maintenance.';
 return null;}
return{byId,dependents,evaluate,impact,validate,STATUSES,TARGET,isDown};})();
