/* app.js - DOM rendering, navigation, simulation timers. All text via textContent (no innerHTML). */
(function(){
const C=NP.COMPONENTS,E=NP.engine,K=NP.core,$=q=>document.querySelector(q);
const NS='http://www.w3.org/2000/svg';
function h(t,a,...k){const e=document.createElement(t);for(const[n,v]of Object.entries(a||{})){if(n==='class')e.className=v;else if(n.startsWith('on'))e.addEventListener(n.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(n,v);}k.flat().forEach(x=>e.append(x==null?'':x));return e;}
function sv(t,a,...k){const e=document.createElementNS(NS,t);for(const[n,v]of Object.entries(a||{}))e.setAttribute(n,v);k.flat().forEach(x=>e.append(x));return e;}
const fmt=t=>t?new Date(t).toLocaleString():'-';
const dur=ms=>ms==null?'-':ms<60000?Math.round(ms/1000)+' s':(ms/60000).toFixed(1)+' min';
const badge=t=>h('span',{class:'badge '+t},t);
const nm=id=>E.byId[id]?E.byId[id].name:id;
const ICONS={
 overview:'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0h4',
 topology:'M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4',
 incidents:'M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
 logs:'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
 analytics:'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
 sim:'M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
 settings:'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z'
};
const navIcon=id=>sv('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'},sv('path',{d:ICONS[id]||''}));
const NAV=[['overview','Overview'],['topology','Network Topology'],['incidents','Incidents'],['logs','Event Logs'],['analytics','Analytics'],['sim','Simulation Controls'],['settings','Settings']];
let view='overview',sel=null,zoom=1,selInc=null,alerts=0,eff;
const F={iq:'',isev:'',ist:'',lq:'',lt:''};

/* ---------- simulation (timers tracked so they can always be cleared) ---------- */
const sim={timer:null,tms:[],
 arm(){clearInterval(sim.timer);sim.timer=setInterval(sim.tick,K.state().sim.interval);},
 clear(){clearInterval(sim.timer);sim.timer=null;sim.tms.forEach(clearTimeout);sim.tms=[];},
 start(){const s=K.state();if(s.sim.running)return toast('warn','Simulation already running');s.sim.running=true;s.sim.paused=false;sim.arm();K.save();render();},
 pause(){const s=K.state();if(!s.sim.running||s.sim.paused)return toast('warn','Nothing to pause');s.sim.paused=true;clearInterval(sim.timer);sim.timer=null;K.save();render();},
 resume(){const s=K.state();if(!s.sim.running||!s.sim.paused)return toast('warn','Simulation is not paused');s.sim.paused=false;sim.arm();K.save();render();},
 reset(){sim.clear();K.reset();toast('ok','Simulation reset');},
 tick(){const fail=Math.random()<0.6,id=K.pick(fail?'fail':'recover')||K.pick(fail?'recover':'fail');
  if(id)K.act(id,K.state().base[id]==='operational'||K.state().base[id]==='degraded'?'fail':'recover','random simulation');},
 random(kind){const id=K.pick(kind);if(!id)return toast('warn','No valid component for random '+kind);K.act(id,kind,'random '+kind);},
 scenario(id){const sc=NP.SCENARIOS.find(x=>x.id===id);if(!sc)return;
  const steps=sc.steps||C.filter(c=>K.state().base[c.id]==='failed').map((c,i)=>[i*1200,c.id,'recover']);
  if(!steps.length)return toast('warn','No failed components to recover. Run a failure scenario first.');
  steps.forEach(([d,cid,a])=>sim.tms.push(setTimeout(()=>K.act(cid,a,'scenario: '+sc.name),d)));}};

/* ---------- UI helpers ---------- */
function toast(kind,msg){alerts++;const t=h('div',{class:'toast '+kind},msg);$('#toasts').append(t);setTimeout(()=>t.remove(),3500);const b=$('#bell');b.textContent='Alerts '+alerts;b.classList.toggle('has-alerts',alerts>0);}
function bars(title,data,colors){const mx=Math.max(1,...Object.values(data));
 return h('div',{class:'card'},h('h3',{},title),Object.keys(data).length?Object.entries(data).map(([k,v])=>h('div',{class:'bar'},h('span',{},k),h('span',{class:'bar-track'},h('i',{style:'width:'+(v/mx*100)+'%;background:'+((colors&&colors[k])||'linear-gradient(90deg,var(--info),var(--accent))')})),h('em',{},v))):h('p',{class:'mut'},'No data yet.'));}
const COL={operational:'var(--ok)',failed:'var(--bad)',degraded:'var(--warn)',maintenance:'var(--info)',unknown:'var(--grey)',P1:'var(--bad)',P2:'var(--p2)',P3:'var(--warn)',P4:'var(--info)',Open:'var(--bad)',Investigating:'var(--warn)',Monitoring:'var(--info)',Resolved:'var(--ok)'};
function counts(){const c={operational:0,degraded:0,failed:0,maintenance:0,unknown:0};C.forEach(x=>c[eff[x.id].status]++);return c;}
function health(){const c=counts();return c.failed&&C.some(x=>eff[x.id].status==='failed'&&x.crit==='critical')?'critical':c.failed||c.degraded||c.maintenance?'degraded':'healthy';}
function incTable(rows,onRow){return h('div',{class:'tw'},h('table',{},h('thead',{},h('tr',{},['ID','Component','Severity','Detected','Status'].map(x=>h('th',{},x)))),
 h('tbody',{},rows.length?rows.map(i=>h('tr',{class:(onRow?'click':'')+(onRow&&selInc===i.id?' sel-row':''),onclick:onRow&&(()=>onRow(i.id))},h('td',{},i.id),h('td',{},nm(i.comp)),h('td',{},badge(i.severity)),h('td',{},fmt(i.detectedAt)),h('td',{},i.status))):h('tr',{},h('td',{colspan:5,class:'mut'},'No incidents yet. Trigger a failure from the topology or Simulation Controls.')))));}

/* ---------- views ---------- */
const views={
overview(){const c=counts(),s=K.state(),tot=C.length,hl=health(),actInc=s.incidents.filter(i=>i.status!=='Resolved').length;
 const m=(l,v,ac)=>h('div',{class:'card m'+(ac?' '+ac:'')},h('span',{class:'lbl'},l),h('b',{},v));
 return h('div',{},h('div',{class:'banner '+hl},'Infrastructure health: '+hl.toUpperCase()),
 h('div',{class:'grid'},m('Total components',tot),m('Operational',c.operational,'ok'),m('Failed (incl. impacted)',c.failed,c.failed?'bad':''),m('Degraded',c.degraded,c.degraded?'warn':''),m('Active incidents',actInc,actInc?'bad':''),m('Availability*',(c.operational/tot*100).toFixed(1)+'%','info')),
 h('p',{class:'mut'},'*Component-based availability = operational components / total components. It is not a real uptime calculation.'),
 h('div',{class:'grid w'},h('div',{class:'card'},h('h3',{},'Component status'),['operational','degraded','failed','maintenance'].map(k=>h('p',{class:'status-row'},badge(k),h('span',{class:'status-val'},c[k]+(k==='failed'?' offline':k==='operational'?' online':''))))),
 h('div',{class:'card'},h('h3',{},'Recent incidents'),incTable(s.incidents.slice(-5).reverse(),null))));},

topology(){const s=K.state();
 const w=900/zoom,hh=520/zoom,vb=[(900-w)/2,(520-hh)/2,w,hh].join(' ');
 const svg=sv('svg',{viewBox:vb,class:'topo-svg',role:'img','aria-label':'Network topology'},
  sv('defs',{},
   sv('pattern',{id:'grid',width:'24',height:'24',patternUnits:'userSpaceOnUse'},sv('circle',{cx:'12',cy:'12',r:'1.05',fill:'rgba(0,212,255,0.22)'})),
   sv('marker',{id:'ar',viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'7',markerHeight:'7',orient:'auto'},sv('path',{d:'M0 0L10 5L0 10z',fill:'#6782A8'}))),
  sv('rect',{x:'-450',y:'-260',width:'1800',height:'1040',fill:'url(#grid)'}),
  C.flatMap(c=>c.req.map(d=>[d,c.id,false]).concat(c.opt.map(d=>[d,c.id,true]))).map(([d,a,o])=>{const p=E.byId[d],q=E.byId[a];
   const hot=E.isDown(eff[d].status)&&eff[a].affected&&(eff[a].status==='failed'||!o);
   return sv('line',{x1:p.x+65*Math.sign(q.x-p.x),y1:p.y+(q.y>p.y?23:q.y<p.y?-23:0),x2:q.x-65*Math.sign(q.x-p.x),y2:q.y+(q.y>p.y?-23:q.y<p.y?23:0),class:'edge'+(o?' opt':'')+(hot?' hot':''),'marker-end':'url(#ar)'});}),
  C.map(c=>{const e=eff[c.id];return sv('g',{class:'node s-'+e.status+(e.affected?' affected':'')+(sel===c.id?' sel':''),'data-id':c.id,transform:'translate('+c.x+','+c.y+')'},
   sv('rect',{x:-65,y:-23,width:130,height:46,rx:10}),sv('circle',{cx:56,cy:-15,r:2.8,class:'dot'}),sv('text',{y:-1},c.name),sv('text',{y:13,class:'sub'},e.status+(e.affected?' (impacted)':'')));}));
 svg.addEventListener('click',ev=>{const g=ev.target.closest('[data-id]');sel=g?g.dataset.id:null;render();});
 const lg=h('div',{class:'legend'},[['var(--ok)','Operational'],['var(--bad)','Failed'],['var(--warn)','Degraded'],['var(--info)','Maintenance'],['var(--grey)','Unknown']].map(([c,t])=>h('span',{},h('i',{style:'background:'+c}),t)),
  h('span',{},'Dashed node border = impacted by dependency'),h('span',{},'Red animated line = outage propagating'),h('span',{},'Dotted line = optional dependency; arrow points to dependent'));
 const zc=h('div',{class:'bar-c'},h('button',{class:'btn',onclick:()=>{zoom=Math.min(2,zoom+.25);render();}},'Zoom in'),h('button',{class:'btn',onclick:()=>{zoom=Math.max(.75,zoom-.25);render();}},'Zoom out'),h('button',{class:'btn',onclick:()=>{zoom=1;render();}},'Reset view'));
 return h('div',{class:'topo'},h('div',{},zc,svg,lg),panel(s));},

incidents(){const s=K.state(),box=h('div'),det=h('div');
 const fill=()=>{const rows=s.incidents.filter(i=>(!F.isev||i.severity===F.isev)&&(!F.ist||i.status===F.ist)&&(!F.iq||(i.id+' '+nm(i.comp)).toLowerCase().includes(F.iq.toLowerCase()))).reverse();
  box.replaceChildren(incTable(rows,id=>{selInc=id;fill();}));det.replaceChildren(incDetail(s));};
 const sl=(k,opts,lbl)=>h('select',{'aria-label':lbl,onchange:e=>{F[k]=e.target.value;fill();}},h('option',{value:''},lbl),opts.map(o=>h('option',{value:o,selected:F[k]===o},o)));
 fill();return h('div',{},h('div',{class:'bar-c'},h('input',{type:'search',placeholder:'Search ID or component',value:F.iq,oninput:e=>{F.iq=e.target.value;fill();}}),sl('isev',K.SEV,'All severities'),sl('ist',['Open','Investigating','Monitoring','Resolved'],'All statuses')),h('div',{class:'card'},box),det);},

logs(){const s=K.state(),box=h('div');const types=[...new Set(s.logs.map(l=>l.type))];
 const rows=()=>s.logs.filter(l=>(!F.lt||l.type===F.lt)&&(!F.lq||(l.desc+' '+nm(l.comp)+' '+l.type).toLowerCase().includes(F.lq.toLowerCase()))).slice().reverse();
 const fill=()=>{const r=rows();box.replaceChildren(h('div',{class:'tw'},h('table',{},h('thead',{},h('tr',{},['Time','Type','Component','Description','Severity'].map(x=>h('th',{},x)))),
  h('tbody',{},r.length?r.slice(0,200).map(l=>h('tr',{},h('td',{},fmt(l.ts)),h('td',{},l.type),h('td',{},nm(l.comp)),h('td',{},l.desc),h('td',{},badge(l.sev)))):h('tr',{},h('td',{colspan:5,class:'mut'},'No events match. Run a simulation to generate logs.'))))));};
 fill();return h('div',{},h('div',{class:'bar-c'},h('input',{type:'search',placeholder:'Search logs',value:F.lq,oninput:e=>{F.lq=e.target.value;fill();}}),
  h('select',{'aria-label':'Event type',onchange:e=>{F.lt=e.target.value;fill();}},h('option',{value:''},'All event types'),types.map(t=>h('option',{value:t,selected:F.lt===t},t))),
  h('button',{class:'btn',onclick:()=>{if(!s.logs.length)return toast('warn','No logs to export');const a=h('a',{href:URL.createObjectURL(new Blob([K.csv(rows())],{type:'text/csv'})),download:'netpulse-logs.csv'});a.click();}},'Export CSV')),h('div',{class:'card'},box));},

analytics(){const st=K.stats(),c=counts(),m=(l,v,ac)=>h('div',{class:'card m'+(ac?' '+ac:'')},h('span',{class:'lbl'},l),h('b',{},v));
 return h('div',{},h('p',{class:'mut'},'All analytics are simulated historical data from this browser session store.'),
 h('div',{class:'grid'},m('Total incidents',st.total,'info'),m('Resolved',st.resolved,'ok'),m('Active',st.active,st.active?'bad':''),m('Critical (P1)',st.critical,st.critical?'bad':''),m('Most failing',st.topFail?nm(st.topFail[0])+' ('+st.topFail[1]+')':'-'),m('Most impacted',st.topImpact?nm(st.topImpact[0])+' ('+st.topImpact[1]+')':'-'),m('Avg resolution',dur(st.avg),'info')),
 h('div',{class:'grid w'},bars('Incidents by severity',st.bySev,COL),bars('Component failure frequency',st.byComp),bars('Incident status',st.byStatus),bars('Infrastructure health now',c,COL)));},

sim(){const s=K.state();let scSel=NP.SCENARIOS[0].id;const b=(t,f,c)=>h('button',{class:'btn '+(c||''),onclick:f},t);
 return h('div',{},h('div',{class:'card'},h('h3',{},'Simulation: '+(s.sim.running?(s.sim.paused?'paused':'running (random event every '+s.sim.interval/1000+' s)'):'stopped')),
  h('div',{class:'bar-c'},b('Start',sim.start,'ok'),b('Pause',sim.pause),b('Resume',sim.resume),b('Reset',()=>confirm('Reset all state, incidents and logs?')&&sim.reset(),'bad'),b('Random failure',()=>sim.random('fail'),'bad'),b('Random recovery',()=>sim.random('recover'),'ok'))),
  h('div',{class:'card'},h('h3',{},'Scenarios'),h('div',{class:'bar-c'},h('select',{'aria-label':'Scenario',onchange:e=>{scSel=e.target.value;}},NP.SCENARIOS.map(x=>h('option',{value:x.id},x.name))),b('Run scenario',()=>sim.scenario(scSel))),
   NP.SCENARIOS.map(x=>h('p',{class:'mut sc-item'},h('strong',{},x.name+': '),x.desc))),
  h('div',{class:'card'},h('h3',{},'Last propagation sequence (BFS order)'),propList()));},

settings(){const s=K.state();return h('div',{class:'card'},h('h3',{},'Settings'),
 h('p',{},'Random event interval: ',h('select',{onchange:e=>{s.sim.interval=+e.target.value;K.save();if(s.sim.running&&!s.sim.paused)sim.arm();}},[2000,4000,8000].map(v=>h('option',{value:v,selected:s.sim.interval===v},v/1000+' s')))),
 h('p',{class:'mut'},'State is saved in this browser\'s LocalStorage. Corrupted data is discarded and defaults are restored.'),
 h('button',{class:'btn bad',onclick:()=>confirm('Erase all saved data?')&&sim.reset()},'Reset all data'));}};

function propList(){const p=K.lastPropagation;return p&&p.length?h('ol',{},p.map(x=>h('li',{},nm(x.id)+' -> '+x.status+' (depth '+x.depth+')'))):h('p',{class:'mut'},'No propagation yet. Fail a component to see which services it impacts.');}
function incDetail(s){const i=s.incidents.find(x=>x.id===selInc);if(!i)return h('p',{class:'mut'},'Select an incident for details.');
 return h('div',{class:'card'},h('h3',{},i.id+': '+i.title),h('dl',{},h('dt',{},'Severity'),h('dd',{},badge(i.severity)),h('dt',{},'Description'),h('dd',{},i.desc),h('dt',{},'Root cause'),h('dd',{},i.rootCause),
  h('dt',{},'Affected services'),h('dd',{},i.affected.map(nm).join(', ')||'None'),h('dt',{},'Detected'),h('dd',{},fmt(i.detectedAt)),h('dt',{},'Resolved'),h('dd',{},fmt(i.resolvedAt))),
  h('select',{'aria-label':'Incident status',onchange:e=>{const r=K.setIncidentStatus(i.id,e.target.value);if(!r.ok)toast('warn',r.msg);}},['Open','Investigating','Monitoring','Resolved'].map(o=>h('option',{value:o,selected:i.status===o},o))),
  h('h3',{style:'margin-top:12px'},'History'),h('ul',{},i.history.map(x=>h('li',{},fmt(x.ts)+' - '+x.text))));}
function panel(s){if(!sel)return h('div',{class:'card'},h('h3',{},'Component details'),h('p',{class:'mut'},'Click a node to inspect it and simulate events.'));
 const c=E.byId[sel],e=eff[sel],b=(t,a,cl)=>h('button',{class:'btn '+(cl||''),onclick:()=>{K.act(sel,a,'manual');}},t);
 return h('div',{class:'card'},h('h3',{},c.name),h('dl',{},h('dt',{},'ID'),h('dd',{},c.id),h('dt',{},'Type'),h('dd',{},c.type),h('dt',{},'Status'),h('dd',{},badge(e.status),e.affected?' impacted':''),h('dt',{},'Criticality'),h('dd',{},c.crit),
  h('dt',{},'Depends on'),h('dd',{},c.req.map(nm).concat(c.opt.map(x=>nm(x)+' (optional)')).join(', ')||'None'),h('dt',{},'Dependents'),h('dd',{},E.dependents[sel].map(nm).join(', ')||'None'),
  h('dt',{},'Last change'),h('dd',{},fmt(s.last[sel])),h('dt',{},'Incidents'),h('dd',{},s.incidents.filter(i=>i.comp===sel).length),h('dt',{},'About'),h('dd',{},c.desc)),
  h('div',{class:'bar-c'},b('Simulate Failure','fail','bad'),b('Simulate Recovery','recover','ok'),b('Simulate Degradation','degrade','warn'),b('Place Under Maintenance','maintain')),h('h3',{},'Last propagation'),propList());}

function render(){const s=K.state();eff=E.evaluate(s.base);
 $('#title').textContent=(NAV.find(n=>n[0]===view)||[])[1];
 const hl=health();$('#health').textContent='System: '+hl;$('#health').className='pill '+({healthy:'operational',degraded:'degraded',critical:'failed'}[hl]);
 const simMode=s.sim.running?(s.sim.paused?'paused':'running'):'stopped';
 $('#simst').textContent='Simulation: '+simMode;$('#simst').className='pill'+(simMode==='stopped'?'':' sim-'+simMode);
 $('#nav').replaceChildren(...NAV.map(([id,l])=>h('button',{'data-v':id,class:id===view?'on':''},navIcon(id),h('span',{},l))));
 $('#main').replaceChildren(views[view]());}
function clock(){$('#clock').textContent=new Date().toLocaleString();}

K.init();K.on(ev=>{if(ev.type==='toast')toast(ev.kind,ev.msg);else render();});
$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){view=b.dataset.v;render();}});
$('#bell').addEventListener('click',()=>{alerts=0;const b=$('#bell');b.textContent='Alerts 0';b.classList.remove('has-alerts');});
window.addEventListener('beforeunload',()=>sim.clear());
clock();setInterval(clock,1000);render();
})();
