/* data.js - network configuration. Convention: "req"/"opt" list what a component DEPENDS ON.
   The engine inverts this into an adjacency list: dependents[B] = [A...] (A depends on B). */
var NP=NP||{};
NP.COMPONENTS=[
{id:'lb',name:'Load Balancer',type:'Network',crit:'critical',req:[],opt:[],x:90,y:260,desc:'Distributes incoming traffic to web and API tiers.'},
{id:'web',name:'Web Server',type:'Compute',crit:'high',req:['lb'],opt:['cache'],x:290,y:90,desc:'Serves the customer-facing website.'},
{id:'api',name:'API Gateway',type:'Gateway',crit:'critical',req:['lb','auth','db'],opt:['cache'],x:290,y:260,desc:'Single entry point for all application APIs.'},
{id:'cache',name:'Cache Server',type:'Compute',crit:'medium',req:[],opt:[],x:490,y:40,desc:'Speeds up reads. Its loss only degrades dependents.'},
{id:'auth',name:'Auth Service',type:'Security',crit:'critical',req:[],opt:[],x:490,y:150,desc:'Handles login and tokens.'},
{id:'db',name:'Database Server',type:'Data',crit:'critical',req:[],opt:[],x:490,y:290,desc:'Primary relational database.'},
{id:'pay',name:'Payment Gateway',type:'Service',crit:'high',req:['db'],opt:[],x:700,y:290,desc:'Processes payments; needs the database.'},
{id:'mail',name:'Email Service',type:'Service',crit:'low',req:['api'],opt:['storage'],x:290,y:430,desc:'Sends notifications via the API Gateway.'},
{id:'storage',name:'File Storage',type:'Data',crit:'medium',req:[],opt:[],x:490,y:430,desc:'Object storage for attachments.'},
{id:'mon',name:'Monitoring Service',type:'Ops',crit:'medium',req:[],opt:[],x:700,y:130,desc:'Collects metrics and alerts.'}];
NP.SCENARIOS=[
{id:'db',name:'1. Database Outage',desc:'Database fails; API Gateway and Payment Gateway are impacted.',steps:[[0,'db','fail']]},
{id:'auth',name:'2. Authentication Failure',desc:'Auth Service fails; API Gateway (and Email) lose service.',steps:[[0,'auth','fail']]},
{id:'cascade',name:'3. Cascading Failure',desc:'Cache degrades, then Auth, Database and Load Balancer fail in sequence.',steps:[[0,'cache','fail'],[1500,'auth','fail'],[3000,'db','fail'],[4500,'lb','fail']]},
{id:'recover',name:'4. Recovery Simulation',desc:'Recovers every directly failed component, one by one.',steps:null}];
