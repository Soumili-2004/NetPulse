/* core.js - state, incidents, event log, persistence, analytics. No DOM access. */
var NP=NP||{};
NP.core=(function(){
const E=NP.engine,C=NP.COMPONENTS,KEY='netpulse.v1',SEV=['P1','P2','P3','P4'];
let s,listeners=[];
const now=()=>Date.now();
const pad=(n,w)=>String(n).padStart(w,'0');
function fresh(){const base={},last={};C.forEach(c=>{base[c.id]='operational';last[c.id]=now();});
 return{base,last,incidents:[],logs:[],n:{inc:0,evt:0},sim:{running:false,paused:false,interval:4000}};}
function valid(o){return o&&typeof o==='object'&&o.base&&o.last&&Array.isArray(o.incidents)&&Array.isArray(o.logs)&&o.n&&o.sim&&C.every(c=>E.STATUSES.includes(o.base[c.id]));}
function load(str){try{const o=JSON.parse(str);if(valid(o)){s=o;s.sim.running=false;s.sim.paused=false;return true;}}catch(e){}return false;}
function save(){try{if(typeof localStorage!=='undefined')localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
function init(noStore){let ok=false;
 if(!noStore&&typeof localStorage!=='undefined'){try{ok=load(localStorage.getItem(KEY)||'');}catch(e){}}
 if(!ok)s=fresh();core.lastPropagation=[];return ok;}
function reset(){s=fresh();core.lastPropagation=[];save();emit({type:'change'});}
function emit(ev){listeners.forEach(f=>f(ev));}
function log(type,comp,desc,sev,prev,next){
 s.logs.push({id:'EVT-'+pad(++s.n.evt,4),ts:now(),type,comp,desc,sev,prev:prev||'',next:next||''});
 if(s.logs.length>500)s.logs.shift();}
const sevOfStatus=st=>st==='failed'?'High':st==='degraded'?'Medium':st==='maintenance'?'Low':'Info';

function severity(id,n){const r={critical:0,high:1,medium:2,low:3}[E.byId[id].crit];return SEV[Math.max(0,r-(n>=3?1:0))];}
const active=id=>s.incidents.find(i=>i.comp===id&&i.status!=='Resolved');
function resolve(i,why){i.status='Resolved';i.resolvedAt=now();i.history.push({ts:now(),text:'Resolved: '+why});
 log('Incident',i.comp,'Incident '+i.id+' was resolved.','Info');emit({type:'toast',kind:'ok',msg:'Incident '+i.id+' resolved'});}

/* Apply an operator/simulator action. Returns {ok,msg}. */
function act(id,action,reason){
 const err=E.validate(s.base,id,action);
 if(err){emit({type:'toast',kind:'warn',msg:err});return{ok:false,msg:err};}
 const old=E.evaluate(s.base);
 s.base[id]=E.TARGET[action];s.last[id]=now();
 const nw=E.evaluate(s.base),name=E.byId[id].name;
 C.forEach(c=>{const o=old[c.id].status,n=nw[c.id].status,direct=c.id===id;
  if(o!==n||direct)log(direct?'State Change':'Propagation',c.id,
   direct?name+' '+action+' ('+(reason||'manual')+')':c.name+' became '+n+' due to dependency impact',sevOfStatus(n),o,n);});
 core.lastPropagation=E.impact(s.base,id);
 if(action==='fail'&&!active(id)){
  const aff=core.lastPropagation.map(x=>x.id);
  const inc={id:'INC-'+pad(++s.n.inc,3),comp:id,title:name+' outage',
   desc:name+' failed ('+(reason||'manual')+'). '+aff.length+' dependent service(s) affected.',
   severity:severity(id,aff.length),detectedAt:now(),status:'Open',rootCause:name+' failure',affected:aff,resolvedAt:null,
   history:[{ts:now(),text:'Incident opened'}]};
  s.incidents.push(inc);log('Incident',id,'Incident '+inc.id+' was created.','High');
  emit({type:'toast',kind:'bad',msg:inc.id+' created ('+inc.severity+')'});}
 else if(action==='fail')core.lastPropagation=E.impact(s.base,id);
 s.incidents.filter(i=>i.status!=='Resolved'&&s.base[i.comp]!=='failed').forEach(i=>resolve(i,name+' recovered'));
 s.incidents.filter(i=>i.status!=='Resolved'&&s.base[i.comp]==='failed').forEach(i=>{i.affected=E.impact(s.base,i.comp).map(x=>x.id);});
 emit({type:'toast',kind:action==='fail'?'bad':action==='recover'?'ok':'warn',msg:name+': '+E.TARGET[action]});
 save();emit({type:'change'});return{ok:true,msg:name+' is now '+E.TARGET[action]};}

function setIncidentStatus(incId,st){
 const i=s.incidents.find(x=>x.id===incId);if(!i)return{ok:false,msg:'Incident not found.'};
 if(!['Open','Investigating','Monitoring','Resolved'].includes(st))return{ok:false,msg:'Invalid status.'};
 if(i.status==='Resolved')return{ok:false,msg:'Resolved incidents cannot be reopened.'};
 if(st==='Resolved'){if(s.base[i.comp]==='failed')return{ok:false,msg:'Recover '+E.byId[i.comp].name+' before resolving.'};resolve(i,'manual');}
 else{i.status=st;i.history.push({ts:now(),text:'Status set to '+st});log('Incident',i.comp,'Incident '+i.id+' moved to '+st+'.','Info');}
 save();emit({type:'change'});return{ok:true};}

/* Random events obey rules: fail only operational/degraded (max 3 direct failures); recover only non-operational. */
function pick(kind,rnd){rnd=rnd||Math.random;
 const direct=C.filter(c=>s.base[c.id]==='failed').length;
 if(kind==='fail'&&direct>=3)return null;
 const ids=C.filter(c=>kind==='fail'?(s.base[c.id]==='operational'||s.base[c.id]==='degraded'):s.base[c.id]!=='operational').map(c=>c.id);
 return ids.length?ids[Math.floor(rnd()*ids.length)]:null;}

function stats(){
 const inc=s.incidents,count=f=>{const m={};inc.forEach(i=>{const k=f(i);m[k]=(m[k]||0)+1;});return m;};
 const imp={};inc.forEach(i=>i.affected.forEach(a=>imp[a]=(imp[a]||0)+1));
 const top=m=>Object.entries(m).sort((a,b)=>b[1]-a[1])[0]||null;
 const res=inc.filter(i=>i.resolvedAt);
 return{total:inc.length,resolved:res.length,active:inc.length-res.length,
  critical:inc.filter(i=>i.severity==='P1').length,byComp:count(i=>E.byId[i.comp].name),
  bySev:count(i=>i.severity),byStatus:count(i=>i.status),topFail:top(count(i=>i.comp)),topImpact:top(imp),
  avg:res.length?res.reduce((t,i)=>t+i.resolvedAt-i.detectedAt,0)/res.length:null};}

function csv(rows){const q=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
 return ['Event ID,Timestamp,Type,Component,Previous,New,Severity,Description'].concat(
  (rows||s.logs).map(l=>[l.id,new Date(l.ts).toISOString(),l.type,l.comp,l.prev,l.next,l.sev,l.desc].map(q).join(','))).join('\n');}

const core={init,load,reset,save,act,setIncidentStatus,pick,stats,csv,state:()=>s,on:f=>listeners.push(f),lastPropagation:[],SEV};
return core;})();
