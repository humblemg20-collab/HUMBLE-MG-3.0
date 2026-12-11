'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n').replace(/^\uFEFF/,'');
const today='2026-12-11',tomorrow='2026-12-12',clone=x=>JSON.parse(JSON.stringify(x));
const event=(id,name,date,time,end)=>({id,name,date,time,end,type:'Mission',domain:'work',priority:'normal',goal:'',items:[[id+'-0','Livrable']],series:'',projectId:'',dailyGoal:'',alertAt:'default',alertText:{}});
const create=(name='Mission B',time='12:00',end='13:00')=>({kind:'create_mission',name,date:tomorrow,time,end,item:'Livrable',type:'Mission',domain:'work',priority:'normal'});
const priority={kind:'set_daily_priority',date:tomorrow,text:'Acquisition'};
const plan=(...operations)=>({kind:'autonomy_plan',operations});
const query=(source='calendar')=>({source,path:'',from:tomorrow,to:tomorrow,search:'',filters:[],fields:[],operation:'rows',field:'',offset:0,limit:10});
const tool=(name,args,id='call_1')=>({status:'completed',output:[{type:'function_call',name,arguments:JSON.stringify(args),call_id:id,id:'fc_'+id,status:'completed'}]});
const propose=(...operations)=>tool('propose_changes',{operations,answer:'Voici le plan.'});
function fixture(opts={}){
 let time=Date.parse(today+'T08:00:00Z'),revision=7,writes=0,owner=true,consent=true,mail=true,requests=[],queue=[];
 let live={priority:'',start:'',destination:'',vision:{years:{},months:{},objectives:[]},checks:{},calendarEvents:[event('a','Mission A',tomorrow,'10:00','11:00'),event('b','Mission faite',today,'07:00','08:00')],deletedMissionIds:[],calendarLinks:{},missionDomains:{},deliveryDates:{},deliveryProofs:{},finance:{transactions:[],budgets:[],obligations:[],assets:[],openings:{personal:null,business:null}},reviews:{},notifications:{enabled:false,internal:false,briefing:{enabled:false}},timeClosures:{},dailyPilot:{projects:[],logs:{}}};
 const props=new Map(),p={getProperty:k=>props.get(k)??null,setProperty:(k,v)=>props.set(k,String(v)),deleteProperty:k=>props.delete(k)};
 class Clock extends Date{constructor(...x){super(...(x.length?x:[time]));}static now(){return time;}}
 const format=(d,t,f)=>{const s=new Date(d.getTime()+(t==='Europe/Rome'?3600000:0)).toISOString();return f==='HH:mm'?s.slice(11,16):f==='yyyy-MM'?s.slice(0,7):f==='yyyy'?s.slice(0,4):s.slice(0,10)};
 const c=vm.createContext({console:{log:()=>{}},Date:Clock,Utilities:{getUuid:()=>crypto.randomUUID(),base64Encode:x=>Buffer.from(x).toString('base64'),base64Decode:x=>Buffer.from(x,'base64'),base64DecodeWebSafe:x=>Buffer.from(x,'base64url'),Charset:{UTF_8:'UTF-8'},DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(alg,s)=>crypto.createHash('sha256').update(s).digest(),base64EncodeWebSafe:x=>Buffer.from(x).toString('base64url'),newBlob:x=>({getBytes:()=>Buffer.from(x),getDataAsString:()=>Buffer.from(x).toString('utf8')}),formatDate:format,parseDate:s=>new Date(s.replace(' ','T')+'+01:00')},UrlFetchApp:{fetch:(u,o)=>{requests.push(JSON.parse(o.payload));let r=queue.shift();if(typeof r==='function')r=r();if(!r)throw Error('Empty fixture queue');return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({...r,usage:{input_tokens:1000,output_tokens:100,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}})};}},hmRequireOwner_:()=>{if(!owner)throw Error('Owner only');return {uid:'owner-fixture',email:'owner@example.invalid'};},hmMemberProps_:()=>p,hmProps_:()=>p,hmWithSheetLock_:f=>f(),hmAgentAuthorized_:()=>consent,hmMailAllowed_:()=>mail,hmReadSheetState_:()=>({state:clone(live),revision}),hmStateSheet_:()=>({getRange:()=>({setValues:([[s,r]])=>{live=clone(s);revision=r;writes++;}})}),HMG_SHEETS_:{columns:2},hmStateRow_:(s,r)=>[s,r],SpreadsheetApp:{flush:()=>{}},hmBrainRecord_:()=>{},hmOwnerLegacy_:()=>({tasks:[],routine:[],extra:[]}),hmUuid_:x=>typeof x==='string'&&x.length>5,hmStandingPayload_:(input,instructions)=>({input,instructions})});
 for(const f of ['PersonalAgent.js','OrganizationData.js','CalendarConfirmation.js','PlanConfirmation.js','MissionConfirmation.js','TrustMode.js','Validation.js','Notifications.js','ModelPolicy.js','UsageAccounting.js','MeetingIntelligence.js','Report.js','StandingRules.js','Autonomy.js','AutonomyAdapters.js','AutonomyMore.js','AutonomyMixed.js','AutonomyAux.js','PersonalMemory.js','Mail.js','WorkingMemory.js'])vm.runInContext(read(f),c,{filename:f});
 Object.assign(c,{hmAgentAuthorized_:()=>consent,hmMailAllowed_:()=>mail,hmStandingPayload_:(input,instructions)=>({input,instructions})});
 if(opts.prayer)live.calendarEvents.push({...event('v143-prayer','Prière et méditation',today,'07:00','07:30'),items:[['prayer-1','Prière'],['prayer-2','Méditation']]});live=clone(c.hmValidateState_(live));
 const issue=(...ops)=>c.hmAutonomyIssue_(plan(...ops),revision,time+240000,false,today);
 const commit=r=>c.hmAutonomyCommit_(r.action,r.autonomyProposal.id);
 const run=(responses,decision={mode:'action',repairTiming:'flexible'},history=[],turn={})=>{queue.push(...responses);return c.hmAutonomyLoop_({token:'fixture',complexity:'light'},'Prépare une proposition',history,{revision},decision,{started:time,...turn});};
 const mixed=(ops,extra={})=>c.hmAutonomyIssueMixed_(plan(...ops),{today,revision,deadline:time+240000,mailPermission:'none',mailIds:new Set(),mailDecision:{delivery:'none',draftUse:'compose',signature:'auto'},...extra});
 return {c,issue,commit,run,mixed,requests,get:()=>({live:clone(live),revision,writes}),advance:n=>{time+=n;},change:()=>revision++,revoke:()=>consent=false,mailOff:()=>mail=false,guest:()=>owner=false,props};
}
let n=0;function test(label,f){try{f();n++;console.log('PASS '+label);}catch(e){console.error('FAIL '+label+'\n'+e.stack);process.exitCode=1;}}
test('P1 calendar reads all occurrences at 00:30, 09:45 and 23:30; two deliverables committed only after confirmation',()=>{for(const minutes of [30,585,1410]){const f=fixture({prayer:true});f.advance((minutes-540)*60000);const q={...query(),from:today,to:today,fields:['name','date','time','end','type','pilot','items','validated','validatedItems']};const r=f.run([tool('read_data',{queries:[q]},'read_prayer'),propose({kind:'complete_mission',targetName:'Prière et méditation',targetDate:today})],{mode:'action',repairTiming:'fixed'},[],{recipeDiagnostics:true});assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.readDiagnostics[0].queries[0].source,'calendar');assert.equal(r.autonomy.readDiagnostics[0].results[0].rows.find(e=>e.name==='Prière et méditation').items,2);assert.equal(r.autonomy.readDiagnostics[0].results[0].from,today);assert.equal(f.get().writes,0);assert.equal(f.commit(r).ok,true);assert.equal(f.get().writes,1);assert.equal(f.get().live.checks['prayer-1'],true);assert.equal(f.get().live.checks['prayer-2'],true);}});
test('P1 catalog is an index, not proof of missing mission; restrictive empty query has recovery guidance',()=>{const f=fixture({prayer:true}),ctx={today,revision:7,meetingIds:new Set()};const a=f.c.hmAutonomyRead_([{...query('catalog'),from:'',to:''}],ctx)[0];assert.ok(a.readHint.includes('pas de missions'));const b=f.c.hmAutonomyRead_([{...query(),from:today,to:today,search:'intitulé qui ne correspond pas'}],ctx)[0];assert.equal(b.matched,0);assert.ok(b.readHint.includes('sans recherche ni filtre'));const c=f.c.hmAutonomyRead_([{...query(),from:'',to:''}],ctx)[0];assert.equal(c.effectiveFrom,today);assert.ok(c.rows.some(x=>x.name==='Prière et méditation'));assert.equal(f.get().writes,0);});
test('P1 diagnostics are opt-in and do not change proposal authorization',()=>{const f=fixture(),r=f.run([tool('read_data',{queries:[query()]}),propose(create())]);assert.equal(r.actionState,'candidate');assert.equal(r.autonomy.readDiagnostics,undefined);assert.equal(f.get().writes,0);});
test('119 contracts represented in native tool schema; read-only cannot propose',()=>{const {c}=fixture();assert.equal(c.hmAutonomyKinds_().length,119);assert.equal(c.hmActionRegistry_().length,127);const tools=c.hmAutonomyTools_(true),schemas=tools[1].parameters.properties.operations.items.anyOf;assert.deepEqual([...new Set(schemas.flatMap(s=>s.properties.kind.enum))].sort(),[...c.hmAutonomyKinds_()].sort());assert.equal(c.hmAutonomyTools_(false).some(t=>t.name==='propose_changes'),false);assert.ok(tools.every(t=>t.strict));});
test('Mixed priority and mission plan preview is pure, commit one write, exact replay refused',()=>{const f=fixture(),before=f.get(),r=f.issue(create(),priority);assert.deepEqual(f.get(),before);assert.equal(r.action.operations.length,2);const v=f.commit(r);assert.equal(v.ok,true);assert.equal(f.get().writes,1);assert.equal(f.get().live.dailyPriorities[tomorrow],'Acquisition');assert.equal(f.get().live.calendarEvents.length,3);assert.throws(()=>f.commit(r));});
test('Two actual read tool calls followed by one confirmed proposal; exact call IDs preserved',()=>{const f=fixture(),r=f.run([tool('read_data',{queries:[query()]},'call_a'),tool('read_data',{queries:[query('free_slots')]},'call_b'),propose(create(),priority)]);assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.steps,3);assert.equal(r.autonomy.reads,2);assert.equal(f.requests.length,3);assert.equal(f.requests[1].input.at(-1).call_id,'call_a');assert.equal(f.requests[2].input.at(-1).call_id,'call_b');assert.equal(f.get().writes,0);assert.equal(f.commit(r).ok,true);});
test('Corrected occupied slot retains exact mission duration and supplies free slots',()=>{const f=fixture(),r=f.run([propose(create('Mission B','10:30','11:30')),propose(create('Mission B','12:00','13:00'))]);assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.repairs,1);assert.equal(r.action.operations[0].time,'12:00');const result=JSON.parse(f.requests[1].input.at(-1).output);assert.equal(result.ok,false);assert.equal(result.issue.code,'SCHEDULE_CONFLICT');assert.ok(result.issue.freeSlots.length);assert.equal(f.get().writes,0);});
test('Three conflicting proposals stop after two repairs, no write',()=>{const f=fixture(),p=propose(create('Mission B','10:00','11:00')),r=f.run([p,p,p]);assert.equal(r.action,null);assert.equal(r.autonomy.repairs,2);assert.equal(f.requests.length,3);assert.equal(f.get().writes,0);});
test('Partial independent creations proposed only after repair failures',()=>{const f=fixture(),p=propose(create('Good'),create('Blocked','10:00','11:00')),r=f.run([p,p,p]);assert.equal(r.partialPlan,true,JSON.stringify(r));assert.equal(r.action.operations.length,1);assert.equal(r.action.operations[0].name,'Good');assert.equal(f.get().writes,0);});
test('Fixed hours and altered scope cannot be silently changed',()=>{const f=fixture(),r=f.run([propose(create('A','10:00','11:00')),propose(create('A','12:00','13:00')),propose(create('A','12:00','13:00'))],{mode:'action',repairTiming:'fixed'});assert.equal(r.action,null);assert.equal(r.autonomy.repairs,2);assert.equal(f.get().writes,0);assert.equal(JSON.parse(f.requests[2].input.at(-1).output).issue.code,'REPAIR_SCOPE_MISMATCH');});
test('V143 rejected scope repair returns original constraints and permits a later compliant repair',()=>{const f=fixture(),original=create('A','10:00','11:00'),r=f.run([propose(original),propose(create('Autre mission','12:00','13:00')),propose(create('A','12:00','13:00'))]);assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.repairs,2);assert.equal(r.action.operations[0].name,'A');assert.equal(r.action.operations[0].time,'12:00');const feedback=JSON.parse(f.requests[2].input.at(-1).output);assert.equal(feedback.issue.code,'REPAIR_SCOPE_MISMATCH');assert.equal(feedback.originalOperations[0].name,'A');assert.equal(f.get().writes,0);assert.ok(r.model);assert.equal(r.level,'light');});
test('Read-only cannot propose even if provider emits forbidden tool',()=>{const f=fixture(),r=f.run([propose(create())],{mode:'question'});assert.equal(r.action,null);assert.equal(f.get().writes,0);});
test('Wrong token, altered action, stale revision, cancellation, revocation and expiry fail closed',()=>{for(const stop of [(f,r)=>r.autonomyProposal.id='wrong',(f,r)=>r.action.operations[0].name='Altered',f=>f.change(),(f,r)=>f.c.hmAutonomyCancel_(r.autonomyProposal.id),f=>f.revoke(),f=>f.advance(301000),f=>f.guest()]){const f=fixture(),r=f.issue(create());stop(f,r);assert.throws(()=>f.commit(r));assert.equal(f.get().writes,0);}});
test('No Gmail or unknown action in atomic proposal',()=>{const f=fixture();assert.throws(()=>f.issue(create(),{kind:'send_email',to:'x@example.invalid'}));assert.equal(f.c.hmAutonomyDraft_(plan({kind:'delete_mission',targetName:'A'})),null);assert.equal(f.get().writes,0);});
test('Five step limit and read-only ask_user',()=>{const f=fixture(),r=f.run(Array.from({length:6},(_,i)=>tool('read_data',{queries:[query()]},'call_'+i)),{mode:'question',dataRequired:true});assert.equal(r.autonomy.steps,5);assert.equal(f.requests.length,5);const g=fixture(),s=g.run([tool('ask_user',{question:'Quelle date ?'})]);assert.equal(s.answer,'Quelle date ?');assert.equal(g.get().writes,0);});
test('Deadline and consent rechecked after provider call',()=>{for(const change of [f=>f.advance(240001),f=>f.revoke()]){const f=fixture(),r=f.run([()=>{change(f);return propose(create());}]);assert.equal(r.action??null,null);assert.equal(f.get().writes,0);}});
test('Daily Pilot creation with dependent action is atomic',()=>{const f=fixture(),r=f.issue({kind:'create_pilot_project',projectName:'Acquisition',domain:'work'},{kind:'create_pilot_action',projectName:'Acquisition',actionLabel:'Qualification',from:tomorrow,until:tomorrow,repeat:'once',main:true,time:'14:00',end:'14:30'});assert.equal(f.get().writes,0);assert.equal(f.commit(r).ok,true);assert.equal(f.get().live.dailyPilot.projects[0].actions.length,1);});
test('Mission status, deliverable and financial opening mixed in one atomic plan',()=>{const f=fixture(),r=f.issue({kind:'complete_mission',targetName:'Mission faite',targetDate:today},{kind:'add_mission_deliverable',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Nouveau livrable'},{kind:'set_finance_opening',scope:'business',date:today,amount:500});assert.equal(f.commit(r).ok,true);const s=f.get();assert.equal(s.writes,1);assert.equal(s.live.checks['b-0'],true);assert.equal(s.live.calendarEvents.find(x=>x.id==='a').items.length,2);assert.equal(s.live.finance.openings.business.amount,500);});
test('Strict decoder rejects multiple simultaneous calls and malformed JSON',()=>{const {c}=fixture(),a=propose(create());assert.equal(c.hmAutonomyDecode_({...a,output:[...a.output,...a.output]}).ok,false);assert.equal(c.hmAutonomyDecode_({...a,output:[{...a.output[0],arguments:'{'}]}).ok,false);});
test('Actual provider budget rejects oversized next request before network and without charging',()=>{const f=fixture(),cfg={token:'fixture',complexity:'light',autonomyBudget:{inputBytes:1,outputTokens:25000,lastModel:null}},r=f.c.hmAgentProvider_(cfg,[{role:'user',content:'Test'}],'Guide','autonomy_read');assert.equal(r.code,'AUTONOMY_TOKEN_LIMIT');assert.equal(f.requests.length,0);assert.equal(r.usage.requests,0);});
test('Model change in a native continuation stops before sending incompatible reasoning',()=>{const f=fixture(),r=f.c.hmAgentProvider_({token:'fixture',complexity:'light',autonomyBudget:{inputBytes:120000,outputTokens:25000,lastModel:'gpt-6.1-terra'}},[{role:'user',content:'Test'}],'Guide','autonomy_read');assert.equal(r.code,'AUTONOMY_MODEL_CHANGE');assert.equal(f.requests.length,0);assert.equal(r.usage.requests,0);});
test('Native calls preserve LOT4 model accounting, actual token counts and standard tier',()=>{const f=fixture(),r=f.run([tool('read_data',{queries:[query()]}),propose(create())]);assert.equal(r.autonomy.inputTokens,2000);assert.equal(r.autonomy.outputTokens,200);assert.equal(r.usage.requests,2);assert.equal(r.usage.lightCalls,2);assert.ok(r.usage.estimatedUSD>0);assert.ok(f.requests.every(x=>x.model==='gpt-6-luna'&&x.store===false&&x.service_tier==='default'&&x.parallel_tool_calls===false));});
test('A mixed plan with invalid dependent operation does not leave any partial state',()=>{const f=fixture(),ops=[create(),{kind:'add_mission_deliverable',targetName:'Unknown mission',targetDate:tomorrow,itemLabel:'Result'}],p=propose(...ops),r=f.run([p,p,p]);assert.equal(r.action,null);assert.equal(f.get().writes,0);assert.equal(f.get().live.calendarEvents.length,2);});
test('20 operation limit, duplicate operation and protected external reads',()=>{const f=fixture(),ops=Array.from({length:20},(_,i)=>({kind:'set_daily_priority',date:new Date(Date.parse(tomorrow)+i*86400000).toISOString().slice(0,10),text:'Priorité '+i}));assert.equal(f.c.hmAutonomyDraft_(plan(...ops)).operations.length,20);assert.equal(f.c.hmAutonomyDraft_(plan(...ops,create())),null);assert.equal(f.c.hmAutonomyDraft_(plan(create(),create())),null);const ctx={today,revision:7,meetingIds:new Set()};assert.throws(()=>f.c.hmAutonomyRead_([query('mail')],ctx));f.mailOff();assert.throws(()=>f.c.hmAutonomyRead_([query('messages')],ctx));});
test('Non-calendar missing field is diagnosed and repaired without changing known financial values',()=>{const f=fixture(),a={kind:'set_finance_opening',scope:'business',date:today};const r=f.run([propose(a),propose({...a,amount:500})]);assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.repairs,1);const result=JSON.parse(f.requests[1].input.at(-1).output);assert.equal(result.issue.field,'amount');assert.equal(f.commit(r).ok,true);});
test('Client and server allowlist identical; no automatic trust for the wrapper',()=>{const f=fixture(),ui=read('ScriptPersonalAgent.html'),s=read('Autonomy.js');const extract=x=>x.slice(x.indexOf('function hmAutonomyKinds_(){'),x.indexOf('\nfunction hmAutonomyDraft_'));assert.equal(extract(ui),extract(s));assert.ok(!read('TrustMode.js').includes("'autonomy_plan'"));assert.ok(ui.includes('hmAutonomyCommit(a,p.id)'));});


const objective=(name='Acquisition',extra={})=>({kind:'create_objective',objectiveName:name,period:'2026-12',domain:'work',due:'2026-12-31',parentName:'',krName:'Prospects',unit:'prospects',start:0,target:10,current:0,krMode:'manual',finScope:'all',...extra});
const metric=(name='Prospects')=>({kind:'create_okr_metric',metricName:name,domain:'work',unit:'prospects',since:today,baseline:0});
const project=(name='Acquisition')=>({kind:'create_pilot_project',projectName:name,domain:'work'});
const pilot=(label='Qualification',extra={})=>({kind:'create_pilot_action',projectName:'Acquisition',actionLabel:label,from:tomorrow,until:'2026-12-15',repeat:'daily',main:true,time:'14:00',end:'14:30',...extra});
const path=(name='Plan')=>({kind:'create_traguardo',pathName:name,domain:'work',date:tomorrow,pathMode:'monthly'});
const perform=(f,...ops)=>{const before=f.get(),p=f.issue(...ops);assert.equal(f.get().writes,before.writes);assert.deepEqual(f.get().live,before.live);const r=f.commit(p);assert.ok(r.ok);assert.equal(f.get().writes,before.writes+1);return f.get().live;};
test('Vision: create, rename, add/edit/record/archive/remove KR and delete objective',()=>{
 const f=fixture();let s=perform(f,{kind:'set_vision_text',period:'2026',visionField:'annual',domain:'',text:'Grandir'},objective(),{kind:'update_objective',objectiveName:'Acquisition',period:'2026-12',newName:'Ventes',due:'2026-12-29',parentMode:'keep',parentName:''},{kind:'add_key_result',objectiveName:'Ventes',period:'2026-12',krName:'Contrats',unit:'contrats',start:0,target:5,current:0,krMode:'manual',finScope:'all'},{kind:'set_key_result_current',objectiveName:'Ventes',period:'2026-12',krName:'Prospects',current:3});
 assert.equal(s.vision.years['2026'].vision,'Grandir');assert.equal(s.vision.objectives[0].name,'Ventes');assert.equal(s.vision.objectives[0].krs.length,2);assert.equal(s.vision.objectives[0].krs[0].current,3);
 s=perform(f,{kind:'edit_key_result',objectiveName:'Ventes',period:'2026-12',krName:'Contrats',newName:'Clients',unit:'',start:null,target:8,current:null,krMode:'',finScope:''},{kind:'remove_key_result',objectiveName:'Ventes',period:'2026-12',krName:'Prospects'},{kind:'change_objective_domain',objectiveName:'Ventes',period:'2026-12',domain:'finance'});
 assert.equal(s.vision.krHistory.length,2);assert.equal(s.vision.krHistory[1].kr.current,3);assert.equal(s.vision.objectives[0].domain,'finance');
 s=perform(f,{kind:'delete_objective',objectiveName:'Ventes',period:'2026-12'});assert.equal(s.vision.objectives.length,0);assert.equal(s.vision.krHistory.length,2);
});
test('OKR and Traguardo: metric, daily and period targets, reference, path, step, association and clone',()=>{
 const f=fixture(),s=perform(f,metric(),{kind:'set_okr_daily_result',metricName:'Prospects',date:today,valueMode:'set',amount:3},{kind:'set_okr_period_target',metricName:'Prospects',scope:'M',date:today,valueMode:'set',amount:20},{kind:'set_okr_reference_target',metricName:'Prospects',scope:'Y',date:today,numberKind:'integer',amount:100},path(),{kind:'set_traguardo_step',pathName:'Plan',date:tomorrow,step:3,text:'20 prospects'}, {kind:'set_traguardo_metric',pathName:'Plan',date:tomorrow,linkMode:'link',metricName:'Prospects'}, {kind:'clone_traguardo',sourceName:'Plan',sourceDate:tomorrow,pathName:'Suite',date:'2026-12-13',pathMode:'inherit'});
 assert.equal(s.okrCascade[0].days[today],3);assert.equal(s.okrCascade[0].plan.amount,100);assert.equal(s.traguardo[0].reviewed,3);assert.equal(s.traguardo[0].metric,s.okrCascade[0].id);assert.equal(s.traguardo[1].reviewed,2);assert.equal(s.traguardo[1].answers[3],'20 prospects');
});
test('Project OKR created and linked in a single plan; independent metric and action associations',()=>{
 const f=fixture();let s=perform(f,project(),pilot('Qualification',{from:today,until:'2026-12-15',time:'14:00',end:'14:30'}),{kind:'create_project_okr',projectName:'Acquisition',metricName:'Contacts',unit:'contacts',since:today,baseline:0},metric('Prospects'),{kind:'set_pilot_project_metric',projectName:'Acquisition',metricName:'Prospects',linkMode:'link'}, {kind:'link_pilot_action_metric',projectName:'Acquisition',actionLabel:'Qualification',metricName:'Contacts',from:today});
 assert.equal(s.dailyPilot.projects[0].metrics.length,2);assert.equal(s.okrCascade[0].actionLinks[0].id,s.dailyPilot.projects[0].actions[0].id);
 s=perform(f,{kind:'link_calendar_okr',metricName:'Prospects',targetName:'Mission faite',targetDate:today,sourceKind:'mission',countMode:'occurrence',from:today});
 const link=s.okrCascade[1].actionLinks[0];assert.equal(link.id,'b');
 s=perform(f,{kind:'manage_okr_link',metricName:'Prospects',sourceLabel:link.label,from:today,linkMode:'stop'});assert.equal(s.okrCascade[1].actionLinks[0].until,today);
});
test('Pilot slot, time rule, reminders, replace, stop and resume preserve previous history',()=>{
 const f=fixture();perform(f,project(),pilot('Qualification',{from:today}));
 let s=perform(f,{kind:'set_pilot_slot',projectName:'Acquisition',actionLabel:'Qualification',date:tomorrow,time:'15:00',end:'15:30'},{kind:'set_pilot_reminder',projectName:'Acquisition',actionLabel:'Qualification',alertAt:'13:45',messageMode:'replace',alertTitle:'Rappel',alertBody:'Qualifier'}, {kind:'set_pilot_time_rule',projectName:'Acquisition',actionLabel:'Qualification',sourceFrom:today,from:'2026-12-13',time:'16:00',end:'16:30'});
 let p=s.dailyPilot.projects[0],x=p.actions[0];assert.equal(x.slots[tomorrow].time,'15:00');assert.equal(x.timeRules['2026-12-13'].time,'16:00');assert.equal(x.alertAt,'13:45');
 s=perform(f,{kind:'replace_pilot_action',projectName:'Acquisition',actionLabel:'Qualification',sourceFrom:today,newLabel:'Qualification V2',scheduleMode:'inherit',time:'',end:''});assert.equal(s.dailyPilot.projects[0].actions[0].until,today);assert.equal(s.dailyPilot.projects[0].actions.length,2);
 s=perform(f,{kind:'resume_pilot_action',projectName:'Acquisition',actionLabel:'Qualification',sourceFrom:today,newLabel:'Relance',from:'2026-12-16',until:'2026-12-17',scheduleMode:'set',time:'14:00',end:'14:30'});assert.equal(s.dailyPilot.projects[0].actions.length,3);
 const g=fixture();perform(g,project(),pilot('Qualification',{from:today}));s=perform(g,{kind:'stop_pilot_action',projectName:'Acquisition',actionLabel:'Qualification'});assert.equal(s.dailyPilot.projects[0].actions[0].until,today);
});
test('Pilot project path and daily goal links, generated reminder rule, and historical routine hours',()=>{
 const f=fixture();f.c.hmOwnerLegacy_=()=>({tasks:[],extra:[],routine:[['linkedin','Publication LinkedIn']]});
 let s=perform(f,project(),pilot(),path(),{kind:'set_pilot_project_path',projectName:'Acquisition',pathName:'Plan',pathDate:tomorrow,linkMode:'link'},{kind:'set_pilot_daily_goal',projectName:'Acquisition',actionLabel:'Qualification',sourceFrom:tomorrow,pathName:'Plan',pathDate:tomorrow,linkMode:'link'});
 assert.equal(s.dailyPilot.projects[0].actions[0].dailyGoal,s.traguardo[0].id);
 s=perform(f,{kind:'set_generated_routine_reminder',targetName:'Acquisition - Qualification',targetDate:tomorrow,scope:'future',alertAt:'13:45',messageMode:'replace',alertTitle:'Qualifier',alertBody:'Prospects'}, {kind:'set_historical_routine_hours',targetName:'Publication LinkedIn',from:tomorrow,time:'07:00',end:'07:30'});
 assert.ok(Object.keys(s.notifications.seriesAlerts).some(k=>k.startsWith('pilot:')));assert.equal(s.routineRules.linkedin[0].time,'07:00');
});
test('Deliverables: set URL then remove proof and remove unvalidated deliverable; keep other items',()=>{
 const f=fixture();let s=perform(f,{kind:'add_mission_deliverable',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Preuve secondaire'}, {kind:'set_deliverable_url',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Preuve secondaire',url:'https://example.invalid/devis'});
 const e=s.calendarEvents.find(x=>x.id==='a'),id=e.items[1][0];assert.equal(s.deliveryProofs[id].url,'https://example.invalid/devis');
 assert.throws(()=>f.issue({kind:'remove_mission_deliverable',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Preuve secondaire'}));
 s=perform(f,{kind:'remove_deliverable_proof',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Preuve secondaire',proofKind:'url'},{kind:'remove_mission_deliverable',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Preuve secondaire'});assert.equal(s.calendarEvents.find(x=>x.id==='a').items.length,1);assert.equal(s.deliveryProofs[id],undefined);
});
test('Review notes and notification preferences use the same atomic confirmation',()=>{
 const f=fixture(),s=perform(f,{kind:'set_performance_review',scope:'D',date:today,domain:'all',win:'Mission validée',block:'Aucun',nextAction:'Prospect'}, {kind:'set_performance_correction',scope:'D',date:today,domain:'all',text:'Prioriser acquisition'}, {kind:'set_notification_switch',preference:'details',enabled:true}, {kind:'set_notification_lead',category:'mission',minutes:20});
 assert.equal(s.reviews['5|'+today+'|'+today+'|all'].rpNextAction,'Prioriser acquisition');assert.equal(s.notifications.details,true);assert.equal(s.notifications.mission,20);
});
test('Calendar exact series, flexible multi-deliverable mission, edits and reminders',()=>{
 const f=fixture();let s=perform(f,{kind:'create_exact_series',name:'Newsletter',item:'Edition',dates:[tomorrow,'2026-12-14','2026-12-16'],time:'08:00',end:'08:30',type:'Mission',domain:'work',priority:'high'},{kind:'create_flexible_mission',name:'Publications',date:tomorrow,time:'13:00',end:'13:30',items:['Post A','Post B','Post C'],type:'Mission',domain:'work',priority:'normal'});
 assert.equal(s.calendarEvents.filter(e=>e.name==='Newsletter').length,3);assert.equal(s.calendarEvents.find(e=>e.name==='Publications').items.length,3);
 s=perform(f,{kind:'edit_calendar_mission',targetName:'Newsletter',targetDate:tomorrow,scope:'future',name:'Newsletter',type:'',priority:'',scheduleMode:'set',date:'',time:'09:00',end:'09:30'}, {kind:'set_mission_reminder',targetName:'Newsletter',targetDate:tomorrow,scope:'future',alertAt:'08:50',messageMode:'replace',alertTitle:'Newsletter',alertBody:'Publier'});
 assert.ok(s.calendarEvents.filter(e=>e.name==='Newsletter').every(e=>e.time==='09:00'&&e.alertAt==='08:50'));
});
test('Calendar goal and project association resolve IDs created earlier in same plan',()=>{
 const f=fixture(),week='W:'+f.c.hmCascadeRange('W',tomorrow).start,s=perform(f,project(),objective('Semaine',{period:week,due:'2026-12-13'}),{kind:'set_mission_goal',targetName:'Mission A',targetDate:tomorrow,goalMode:'link',goalName:'Semaine'}, {kind:'set_calendar_project_goal',targetName:'Mission A',targetDate:tomorrow,projectMode:'link',projectName:'Acquisition',dailyGoalMode:'keep',pathName:'',pathDate:''});
 assert.equal(s.calendarEvents.find(e=>e.id==='a').goal,s.vision.objectives[0].id);assert.equal(s.calendarEvents.find(e=>e.id==='a').projectId,s.dailyPilot.projects[0].id);
});
test('Historical goal association preserves generated routine and does not create stored occurrence',()=>{
 const f=fixture();f.c.hmOwnerLegacy_=()=>({tasks:[],extra:[],routine:[['linkedin','Publication LinkedIn']]});
 const week='W:'+f.c.hmCascadeRange('W',tomorrow).start,s=perform(f,objective('Semaine',{period:week,due:'2026-12-13'}),{kind:'set_historical_goal',targetName:'Publication LinkedIn',targetDate:tomorrow,goalMode:'link',goalName:'Semaine'});
 assert.equal(s.calendarLinks['routine-'+tomorrow+'-linkedin'],s.vision.objectives[0].id);assert.equal(s.calendarEvents.length,2);
});
test('Calendar collision reports free slots; no partial write of mixed plan',()=>{const f=fixture();assert.throws(()=>f.issue(project(),{kind:'create_flexible_mission',name:'Conflit',date:tomorrow,time:'10:15',end:'10:45',items:['A'],type:'Mission',domain:'work',priority:'normal'}),e=>e.proposalIssue?.code==='SCHEDULE_CONFLICT'&&e.proposalIssue.freeSlots.length>0);assert.equal(f.get().writes,0);});


const mailId='abc123456',mailId2='def789012',prospect='contact@example.invalid',sender='notify@example.invalid';
const mockMail=(f,fail=false)=>{
 const calls=[],sources=new Map([mailId,mailId2].map(id=>[id,{id,threadId:'thread-fixture',from:sender,to:'owner@example.invalid',replyTo:sender,subject:'Prospect',body:'Email : '+prospect,snippet:'Email : '+prospect,unread:true,date:today,addressHeaders:[sender,'owner@example.invalid',sender],messageIdHeader:'<fixture@example.invalid>',references:'',blocked:false}]));
 f.c.hmMailMessage_=id=>{if(!sources.has(id))throw Error('not found');return {...sources.get(id)};};
 f.c.hmMailList_=()=>({rows:[...sources.values()],complete:true,pages:1});
 f.c.hmMailQuery_=()=> 'in:inbox';
 f.c.hmMailFetch_=(path,method,payload)=>{calls.push({path,method,payload});if(fail)throw Error('Mock network failure');if(path==='drafts')return {id:'draft123'};if(path==='messages/send')return {id:'sent123'};if(path.endsWith('/modify'))return {id:mailId};throw Error('Unexpected mocked path '+path);};
 return calls;
};
const contact=(kind='draft_mail_contact',extra={})=>({kind,messageId:mailId,to:prospect,subject:'Rendez-vous',body:'Bonjour, je vous propose un rendez-vous.',sourceSubject:'Prospect',draftSource:'compose',...extra});
const rule={kind:'add_standing_rule',id:'',texte:'Ne jamais programmer avant 08:00.'};
const mailCtx=(mode='draft',extra={})=>({mailPermission:mode,mailIds:new Set([mailId,mailId2]),mailDecision:{delivery:mode==='manage'?'none':mode,draftUse:'compose',signature:'auto'},...extra});
test('One card: internal mission, permanent rule, verified contact draft; all effects await confirmation',()=>{
 const f=fixture(),calls=mockMail(f),r=f.mixed([create(),rule,contact()],mailCtx('draft',{standingAction:rule}));
 assert.equal(f.get().writes,0);assert.equal(calls.length,0);assert.equal(f.c.hmStandingRead_().rules.length,0);
 assert.ok(JSON.stringify(r.autonomyProposal.view).includes(prospect));
 const v=f.commit(r);assert.equal(v.ok,true,JSON.stringify(v));assert.equal(f.get().writes,1);assert.equal(calls.length,1);assert.equal(calls[0].path,'drafts');assert.equal(f.c.hmStandingRead_().rules[0].texte,rule.texte);assert.equal(v.receipts.length,3);assert.throws(()=>f.commit(r));
});
test('No unauthorized send, fabricated recipient, unverified source or invented standing rule',()=>{
 const f=fixture(),calls=mockMail(f);
 for(const [op,ctx] of [[contact('send_mail_contact'),mailCtx('draft')],[contact('draft_mail_contact',{to:'invented@example.invalid'}),mailCtx()],[contact(),mailCtx('draft',{mailIds:new Set()})],[rule,{}]])assert.throws(()=>f.mixed([create(),op],ctx));
 assert.equal(f.get().writes,0);assert.equal(calls.length,0);
});
test('Mixed token cancellation, stale revision, consent revocation, altered action and expiry prevent all effects',()=>{
 for(const stop of [(f,r)=>f.c.hmAutonomyCancel_(r.autonomyProposal.id),(f,r)=>f.change(),f=>f.mailOff(),f=>f.revoke(),(f,r)=>r.action.operations[0].name='Altered',f=>f.advance(301000)]){
 const f=fixture(),calls=mockMail(f),r=f.mixed([create(),contact()],mailCtx());stop(f,r);assert.throws(()=>f.commit(r));assert.equal(f.get().writes,0);assert.equal(calls.length,0);}
});
test('Scoped Gmail ticket cannot be executed as a standalone action',()=>{
 const f=fixture(),calls=mockMail(f),r=f.mixed([create(),contact()],mailCtx()),t=JSON.parse(f.props.get('HMG_AUTONOMY_PROPOSAL_V1'));
 assert.throws(()=>f.c.hmMailAction_(r.action.operations[1],t.external[0].id));assert.equal(calls.length,0);assert.equal(f.get().writes,0);assert.ok(f.commit(r).ok);
});
test('External failure stops later effects; internal save and previous rule are confirmed; no silent replay',()=>{
 const f=fixture(),calls=mockMail(f,true),r=f.mixed([create(),rule,contact('send_mail_contact'),contact('send_mail_contact',{messageId:mailId2})],mailCtx('send',{standingAction:rule}));
 const v=f.commit(r);assert.equal(v.partial,true,JSON.stringify(v));assert.equal(v.ok,false);assert.equal(f.get().writes,1);assert.equal(calls.length,1);assert.equal(f.c.hmStandingRead_().rules.length,1);assert.deepEqual(Array.from(v.receipts,x=>x.status),['confirmed','confirmed','unknown','not_started']);assert.throws(()=>f.commit(r));
});
test('Standing add, edit and remove use scoped confirmation with no sheet write',()=>{
 const f=fixture();assert.ok(f.commit(f.mixed([rule],{standingAction:rule})).ok);const id=f.c.hmStandingRead_().rules[0].id;
 const edit={kind:'edit_standing_rule',id,texte:'Commencer apres 09:00.'};assert.ok(f.commit(f.mixed([edit],{standingAction:edit})).ok);
 const del={kind:'remove_standing_rule',id,texte:''};assert.ok(f.commit(f.mixed([del],{standingAction:del})).ok);assert.equal(f.c.hmStandingRead_().rules.length,0);assert.equal(f.get().writes,0);
});
test('Native tool loop can read Gmail and prepare a mixed draft plan without sending',()=>{
 const f=fixture(),calls=mockMail(f),r=f.run([tool('read_data',{queries:[{...query('mail'),from:today,to:today}]}),propose(create(),contact())],{mode:'action',repairTiming:'flexible',autonomyMail:'draft',mailDelivery:'draft'});
 assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.reads,1);assert.equal(calls.length,0);assert.ok(f.commit(r).ok);assert.equal(calls.length,1);
});
test('Native loop accepts only the explicitly authorized standing rule',()=>{
 const f=fixture(),r=f.run([propose(create(),rule)],{mode:'action',repairTiming:'flexible'},[],{standingAction:rule});assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.ok(f.commit(r).ok);
 const g=fixture(),p=propose(create(),rule),v=g.run([p,p,p]);assert.equal(v.action,null);assert.equal(g.c.hmStandingRead_().rules.length,0);
});


test('Display name, home, reset and clear preferences use atomic state, not browser DOM',()=>{
 const f=fixture();let s=perform(f,{kind:'set_display_name',name:'Mike'},{kind:'set_home_page',page:'Calendrier'});
 assert.equal(s.settings.name,'Mike');assert.equal(s.settings.home,2);
 s=perform(f,{kind:'clear_display_name'});assert.equal(s.settings.name,'');
 s=perform(f,{kind:'reset_display_preferences'});assert.equal(s.settings.home,0);
});
test('Historical routine rules preserve future overrides and reject protected or colliding occurrences',()=>{
 const f=fixture();f.c.hmOwnerLegacy_=()=>({tasks:[],extra:[],routine:[['linkedin','Publication LinkedIn']]});
 let s=perform(f,{kind:'set_legacy_routine_enabled',routineName:'Publication LinkedIn',enabled:false},{kind:'set_legacy_routine_rule',routineName:'Publication LinkedIn',from:tomorrow,enabled:true,scheduleMode:'set',time:'06:00',end:'06:30'});
 assert.equal(s.routineRules.linkedin[0].enabled,false);assert.equal(s.routineRules.linkedin[1].enabled,true);
 const before=f.get();assert.throws(()=>f.issue({kind:'set_legacy_routine_rule',routineName:'Publication LinkedIn',from:tomorrow,enabled:true,scheduleMode:'set',time:'10:15',end:'10:45'}),/Créneau occupé/);assert.deepEqual(f.get(),before);
});
test('Skill creation, source addition, edition and source removal in dependent plans',()=>{
 const f=fixture();let s=perform(f,{kind:'create_custom_skill',name:'Prospection',description:'Méthode',instructions:'Vérifier la cible',active:true},{kind:'add_skill_source',skillName:'Prospection',sourceName:'Processus',text:'Qualifier avant de proposer.'},{kind:'update_custom_skill',skillName:'Prospection',name:'Acquisition',description:'',instructions:'Vérifier les sources.',activeMode:'keep'});
 assert.equal(s.skills[0].name,'Acquisition');assert.equal(s.skills[0].sources[0].text,'Qualifier avant de proposer.');
 s=perform(f,{kind:'remove_skill_source',skillName:'Acquisition',sourceName:'Processus'});assert.equal(s.skills[0].sources.length,0);
 assert.throws(()=>f.issue({kind:'create_custom_skill',name:'Organisation Master',description:'',instructions:'test',active:true}));
});
test('Early closure records declared actual end, validates deliverables and preserves planned hours',()=>{
 const f=fixture();perform(f,{kind:'create_flexible_mission',name:'Session',date:today,time:'09:10',end:'11:00',items:['Livrable 1','Livrable 2'],type:'Mission',domain:'work',priority:'normal'});
 f.advance(60*60000);const s=perform(f,{kind:'close_activity_early',targetName:'Session',targetDate:today,finishedAt:'09:50'}),e=s.calendarEvents.find(x=>x.name==='Session');
 assert.equal(e.end,'11:00');assert.equal(s.timeClosures[e.id].finishedAt,'09:50');assert.ok(e.items.every(([id])=>s.checks[id]));assert.throws(()=>f.issue({kind:'close_activity_early',targetName:'Session',targetDate:today,finishedAt:'09:55'}));
});
test('Replan day preserves durations and fixed activities while changing only chosen missions',()=>{
 const f=fixture();const s=perform(f,{kind:'replan_day_missions',date:tomorrow,selection:'selected',targetNames:['Mission A'],windowStart:'08:00',windowEnd:'12:00',mode:'advance'}),e=s.calendarEvents.find(x=>x.id==='a');assert.equal(e.time,'08:00');assert.equal(e.end,'09:00');assert.equal(s.calendarEvents.find(x=>x.id==='b').time,'07:00');
});


const auxMock=(f)=>{
 const rows=[{kind:'note',id:'note-fixture',rev:1,content:'Ancienne décision'},{kind:'thread',id:'archive-fixture',rev:3,title:'Ancien plan',updated:today,skillId:'',messages:[{role:'user',content:'Exemple'}]},{kind:'thread',id:'meeting-fixture',rev:1,title:'Réunion terminée',updated:today,skillId:'meeting_intelligence_v1',messages:[{role:'user',content:'Exemple'}]}],calls=[];
 f.c.hmMemoryRows_=()=>({rows:clone(rows)});
 f.c.hmMemoryCount_=x=>x.messages?.length||0;
 f.c.hmMemory_=(op,arg,email)=>{calls.push({op,arg,email});if(op==='agentAddNote'){if(rows.some(x=>x.content===arg.content))return {ok:false};rows.push({kind:'note',id:arg.id,rev:1,content:arg.content});return {ok:true};}const i=rows.findIndex(x=>x.id===arg.id&&x.rev===arg.rev);if(i<0)return {ok:false};rows.splice(i,1);return {ok:true};};
 return {rows,calls};
};
test('Private note and archive actions use exact scoped receipts and do not write before confirmation',()=>{
 const f=fixture(),{rows,calls}=auxMock(f),p=f.mixed([priority,{kind:'save_memory_note',content:'Nouvelle décision'},{kind:'delete_memory_note',content:'Ancienne décision'},{kind:'delete_archived_thread',title:'Ancien plan'},{kind:'delete_meeting_archive',title:'Réunion terminée'}],{currentThreadId:'current-fixture'});
 assert.equal(calls.length,0);assert.equal(f.get().writes,0);const r=f.commit(p);assert.ok(r.ok,JSON.stringify(r));assert.equal(calls.length,4);assert.equal(rows.length,1);assert.equal(rows[0].content,'Nouvelle décision');assert.equal(f.get().writes,1);assert.throws(()=>f.commit(p));
});
test('Current archive, wrong archive type and changed memory revision are refused before internal write',()=>{
 const f=fixture(),{rows,calls}=auxMock(f);
 assert.throws(()=>f.mixed([priority,{kind:'delete_archived_thread',title:'Ancien plan'}],{currentThreadId:'archive-fixture'}));
 assert.throws(()=>f.mixed([priority,{kind:'delete_archived_thread',title:'Réunion terminée'}],{currentThreadId:'current-fixture'}));
 const p=f.mixed([priority,{kind:'delete_archived_thread',title:'Ancien plan'}],{currentThreadId:'current-fixture'});rows[1].rev++;
 assert.throws(()=>f.commit(p));assert.equal(calls.length,0);assert.equal(f.get().writes,0);
});
test('Read notification and read all operate on exact displayed unread set; stale set blocks internal write',()=>{
 const f=fixture(),rows=[{id:'one',title:'Rappel A',at:Date.parse(today+'T08:00:00Z'),read:false},{id:'two',title:'Rappel B',at:Date.parse(today+'T08:00:00Z'),read:false}];f.props.set('HMG_NOTICE_INBOX',JSON.stringify(rows));
 let p=f.mixed([priority,{kind:'read_notification',title:'Rappel A',date:today}]);assert.equal(JSON.parse(f.props.get('HMG_NOTICE_INBOX'))[0].read,false);assert.ok(f.commit(p).ok);assert.equal(JSON.parse(f.props.get('HMG_NOTICE_INBOX'))[0].read,true);
 p=f.mixed([create(),{kind:'read_all_notifications'}]);const current=JSON.parse(f.props.get('HMG_NOTICE_INBOX'));current.push({id:'three',title:'Rappel C',at:Date.parse(today+'T08:00:00Z'),read:false});f.props.set('HMG_NOTICE_INBOX',JSON.stringify(current));assert.throws(()=>f.commit(p));assert.equal(f.get().writes,1);
 p=f.mixed([{kind:'read_all_notifications'}]);assert.ok(f.commit(p).ok);assert.ok(JSON.parse(f.props.get('HMG_NOTICE_INBOX')).every(x=>x.read));
});


test('Skill deletion is exact, retains archives and cannot delete selected Skill',()=>{
 const f=fixture(),s=perform(f,{kind:'create_custom_skill',name:'Prospection',description:'',instructions:'Test',active:true}),id=s.skills[0].id;
 assert.throws(()=>f.c.hmAutonomyIssue_(plan({kind:'delete_custom_skill',skillName:'Prospection'}),f.get().revision,Date.parse(today+'T12:00:00Z'),false,today,id),/conversation actuelle/);
 const g=perform(f,{kind:'delete_custom_skill',skillName:'Prospection'});assert.equal(g.skills.length,0);
});

test('Device removal requires an exact unchanged subscription and confirmation; test push stays on its existing browser workflow',()=>{
 const f=fixture(),rows=[{id:'a'.repeat(43),label:'PC test',createdAt:'2026-12-10',subscription:{endpoint:'https://example.invalid/a'}},{id:'b'.repeat(43),label:'Phone test',createdAt:'2026-12-10',subscription:{endpoint:'https://example.invalid/b'}}],calls=[];
 f.c.hmPushDevices_=()=>clone(rows);
 f.c.hmPushRemove_=(id,digest)=>{const i=rows.findIndex(x=>x.id===id&&f.c.hmCalendarDigest_(x)===digest);if(i<0)throw Error('changed');calls.push(['remove',id]);rows.splice(i,1);return {ok:true};};
 const p=f.mixed([priority,{kind:'remove_notification_device',deviceLabel:'Phone test'}]);assert.equal(calls.length,0);assert.ok(f.commit(p).ok);assert.equal(calls.length,1);assert.equal(rows.length,1);
 const q=f.mixed([{kind:'remove_notification_device',deviceLabel:'PC test'}]);rows[0].createdAt='2026-12-11';assert.throws(()=>f.commit(q));assert.equal(calls.length,1);
 assert.ok(f.c.hmAutonomyClientKind_('send_test_notification'));
});
test('Declared independent groups allow partial plans across modules without splitting dependent project actions',()=>{
 const f=fixture(),ops=[project(),pilot('Qualification',{time:'10:15',end:'10:45'}),priority],p=tool('propose_changes',{operations:ops,independentGroups:[[0,1],[2]],answer:'Plan'});
 const r=f.run([p,p,p]);assert.equal(r.partialPlan,true,JSON.stringify(r));assert.equal(r.action.operations.length,1);assert.equal(r.action.operations[0].kind,'set_daily_priority');assert.equal(f.get().writes,0);assert.ok(f.commit(r).ok);assert.equal(f.get().live.dailyPilot.projects.length,0);
});
test('An explicit no-split decision or invalid partition never produces a partial card',()=>{
 for(const groups of [[],[[0],[0]],[[1]]]){const f=fixture(),p=tool('propose_changes',{operations:[create(),create('Blocked','10:00','11:00')],independentGroups:groups,answer:'Plan'});const r=f.run([p,p,p]);assert.equal(r.action,null);assert.equal(f.get().writes,0);}
});
test('Flexible multi-deliverable mission repair changes only schedule and preserves duration and content',()=>{
 const f=fixture(),a={kind:'create_flexible_mission',name:'Publications',date:tomorrow,time:'10:15',end:'10:45',items:['Post A','Post B'],type:'Mission',domain:'work',priority:'normal'},r=f.run([propose(a),propose({...a,time:'13:00',end:'13:30'})]);assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.action.operations[0].time,'13:00');assert.deepEqual(Array.from(r.action.operations[0].items),a.items);
 const g=fixture(),v=g.run([propose(a),propose({...a,time:'13:00',end:'13:45'}),propose({...a,time:'13:00',end:'13:45'})]);assert.equal(v.action,null);assert.equal(v.autonomy.repairs,2);assert.equal(g.get().writes,0);
});


test('Report mixed with internal changes uses canonical fixed period and saved revision, returns download without email',()=>{
 const f=fixture(),calls=[];f.c.hmReportBuild_=(action,now,revision)=>{calls.push({action:clone(action),revision});assert.equal(revision,f.get().revision);return {name:'fixture.pdf',withAnalysis:false,blob:{getBytes:()=>Buffer.from('%PDF-fixture')}};};
 const p=f.mixed([priority,{kind:'generate_report',period:'month',from:'',to:'',focus:''}]);assert.equal(calls.length,0);assert.equal(f.get().writes,0);assert.equal(p.action.operations[1].period,'custom');assert.equal(p.action.operations[1].to,today);
 const r=f.commit(p);assert.ok(r.ok,JSON.stringify(r));assert.equal(calls.length,1);assert.equal(r.download.kind,'pdf');assert.equal(r.download.name,'fixture.pdf');assert.equal(f.get().writes,1);assert.throws(()=>f.commit(p));
});
test('Archive export uses exact revision and original meeting source, never writes before confirmation',()=>{
 const f=fixture(),{rows,calls}=auxMock(f);const invoke=f.c.hmMemory_;f.c.hmMemory_=(op,arg,email)=>{if(op==='get'||op==='agentExportMeeting'){calls.push({op,arg});const r=rows.find(x=>x.id===arg.id);return r?{ok:true,record:clone(r),source:'Transcription originale fictive'}:{ok:false};}return invoke(op,arg,email);};
 const p=f.mixed([priority,{kind:'export_meeting_archive',title:'Réunion terminée'}],{currentThreadId:'current-fixture'});assert.equal(calls.length,0);const r=f.commit(p);assert.ok(r.ok,JSON.stringify(r));assert.ok(r.download.text.includes('Transcription originale fictive'));assert.equal(r.download.kind,'text');assert.equal(rows.length,3);
 const q=f.mixed([{kind:'export_archived_thread',title:'Ancien plan'}],{currentThreadId:'current-fixture'});assert.ok(f.commit(q).ok);
 assert.throws(()=>f.mixed([{kind:'export_archived_thread',title:'Ancien plan'}],{currentThreadId:'archive-fixture'}));
});
test('Backup returns exact committed state, limits plan to one download and never exports during preview',()=>{
 const f=fixture();assert.throws(()=>f.mixed([{kind:'export_cockpit_backup'},{kind:'generate_report',period:'month',from:'',to:'',focus:''}]));
 const p=f.mixed([priority,{kind:'export_cockpit_backup'}]);assert.equal(f.get().writes,0);const r=f.commit(p);assert.ok(r.ok);assert.equal(r.download.kind,'backup');assert.deepEqual(clone(r.state),f.get().live);
});
test('A report failure after internal save returns honest partial receipt and stops later effects',()=>{
 const f=fixture();f.c.hmReportBuild_=()=>{throw Error('Mock PDF error');};const {calls}=auxMock(f);const p=f.mixed([priority,{kind:'generate_report',period:'month',from:'',to:'',focus:''},{kind:'save_memory_note',content:'Note fictive'}]);const r=f.commit(p);
 assert.equal(r.partial,true);assert.equal(f.get().writes,1);assert.equal(calls.length,0);assert.equal(r.download,undefined);assert.deepEqual(Array.from(r.receipts,x=>x.status),['confirmed','unknown','not_started']);
});


test('Invitation requires owner-provided exact address, new account and confirmation; private link never enters receipt store',()=>{
 const f=fixture(),email='new@example.invalid',members=[],calls=[],link='https://digital.afrigreen24.com/#invite='+'a'.repeat(64);
 f.c.hmEmail_=s=>String(s||'').trim().toLowerCase();f.c.hmOwnerEmail_=()=> 'owner@example.invalid';f.c.hmRegistry_=e=>members.find(x=>x.email===e)||null;f.c.hmMemberList_=()=>clone(members);f.c.hmInviteSend_=(e,onlyNew)=>{assert.equal(onlyNew,true);assert.ok(!members.some(x=>x.email===e));members.push({email:e,status:'PENDING'});calls.push(e);return {ok:true,sent:false,link,expires:Date.parse(tomorrow)};};
 const op={kind:'invite_user',email};assert.throws(()=>f.mixed([priority,op]));assert.throws(()=>f.mixed([op],{ownerEmails:new Set(['wrong@example.invalid'])}));
 const p=f.mixed([priority,op],{ownerEmails:new Set([email])});assert.equal(calls.length,0);assert.equal(f.get().writes,0);assert.ok(!JSON.stringify(p).includes(link));
 const r=f.commit(p);assert.ok(r.ok,JSON.stringify(r));assert.equal(calls.length,1);assert.equal(r.invitation.link,link);assert.ok(!JSON.stringify(r.receipts).includes(link));assert.ok(!f.props.get('HMG_AUTONOMY_PROPOSAL_V1').includes(link));assert.throws(()=>f.commit(p));assert.throws(()=>f.mixed([op],{ownerEmails:new Set([email])}));
});
test('Invitation registry race is refused before internal write or email attempt',()=>{
 const f=fixture(),email='new@example.invalid',members=[];f.c.hmEmail_=s=>String(s||'').trim().toLowerCase();f.c.hmOwnerEmail_=()=> 'owner@example.invalid';f.c.hmRegistry_=e=>members.find(x=>x.email===e)||null;f.c.hmMemberList_=()=>clone(members);let calls=0;f.c.hmInviteSend_=()=>{calls++;return {ok:true};};
 const p=f.mixed([priority,{kind:'invite_user',email}],{ownerEmails:new Set([email])});members.push({email,status:'ACTIVE'});assert.throws(()=>f.commit(p));assert.equal(f.get().writes,0);assert.equal(calls,0);
});


test('Seven terminal browser contracts are proposed but never executed by server; local receipt is explicitly not confirmed',()=>{
 const actions=[{kind:'prepare_cockpit_restore'},{kind:'set_overview_indicators',selection:'all',metricNames:[]},{kind:'send_test_notification',deviceLabel:'cet appareil'},{kind:'set_deliverable_file',targetName:'Mission A',targetDate:tomorrow,itemLabel:'Livrable'},{kind:'import_skill_source',skillName:'Skill',sourceName:'Document'},{kind:'close_performance_review',scope:'D',date:'2026-12-10',domain:'all'},{kind:'restore_cockpit_backup'}];
 for(const a of actions){const f=fixture();let prior=0;if(a.kind==='import_skill_source'){perform(f,{kind:'create_custom_skill',name:'Skill',description:'',instructions:'Test',active:true});prior=1;}const ops=a.kind==='restore_cockpit_backup'?[a]:[priority,a],p=f.mixed(ops);assert.equal(f.get().writes,prior);const r=f.commit(p);assert.ok(r.ok,JSON.stringify(r));assert.equal(r.localStep.kind,a.kind);assert.equal(r.receipts.at(-1).status,'ready_local');assert.equal(f.get().writes,prior+(a.kind==='restore_cockpit_backup'?0:1));assert.throws(()=>f.commit(p));}
});
test('Terminal local step cannot precede mutations, repeat, accompany invitation or restore combined with changes',()=>{
 const f=fixture(),local={kind:'prepare_cockpit_restore'},restore={kind:'restore_cockpit_backup'};
 for(const ops of [[local,priority],[priority,local,{kind:'set_overview_indicators',selection:'all',metricNames:[]}],[priority,restore],[{kind:'invite_user',email:'new@example.invalid'},local]])assert.throws(()=>f.mixed(ops,{ownerEmails:new Set(['new@example.invalid'])}));
 assert.equal(f.get().writes,0);
});
test('A failed preceding external operation prevents local authorization',()=>{
 const f=fixture();f.c.hmReportBuild_=()=>{throw Error('Mock PDF error');};const p=f.mixed([priority,{kind:'generate_report',period:'month',from:'',to:'',focus:''},{kind:'prepare_cockpit_restore'}]),r=f.commit(p);assert.ok(r.partial);assert.equal(r.localStep,undefined);assert.equal(r.receipts.at(-1).status,'not_started');
});


test('Mid-turn model switch restarts once in LIGHT with verified evidence and no foreign reasoning items',()=>{
 const f=fixture(),original=f.c.hmAgentProvider_,seen=[];let calls=0;
 const readTool=tool('read_data',{queries:[query()]},'call_switch');
 readTool.output.unshift({type:'reasoning',id:'rs_fixture',encrypted_content:'private-encrypted-fixture',summary:[]});
 f.c.hmAgentProvider_=(cfg,input,guide,profile)=>{calls++;seen.push({cfg:clone(cfg.autonomyBudget),input:clone(input),complexity:cfg.complexity});if(calls===2)return {ok:false,code:'AUTONOMY_MODEL_CHANGE'};return original(cfg,input,guide,profile);};
 const r=f.run([readTool,propose(create())]);assert.equal(r.actionState,'candidate',JSON.stringify(r));assert.equal(r.autonomy.modelRestarts,1);assert.equal(r.autonomy.steps,2);assert.equal(f.requests.length,2);assert.equal(seen[2].complexity,'light');assert.equal(seen[2].cfg.lastModel,null);assert.ok(JSON.stringify(seen[2].input).includes('Reprise LIGHT'));assert.ok(JSON.stringify(seen[2].input).includes('Mission A'));assert.ok(!JSON.stringify(seen[2].input).includes('private-encrypted-fixture'));assert.ok(!seen[2].input.some(x=>x.type==='function_call_output'));assert.equal(f.get().writes,0);
});
test('A second model-change refusal stops the turn without retrying indefinitely or writing',()=>{
 const f=fixture(),original=f.c.hmAgentProvider_;let calls=0;f.c.hmAgentProvider_=(cfg,input,guide,profile)=>{calls++;return calls===1?original(cfg,input,guide,profile):{ok:false,code:'AUTONOMY_MODEL_CHANGE'};};
 const r=f.run([tool('read_data',{queries:[query()]})]);assert.equal(r.action,null);assert.equal(calls,3);assert.equal(r.autonomy.modelRestarts,1);assert.equal(f.requests.length,1);assert.equal(f.get().writes,0);
});
test('Local server target checks reject unknown mission, missing skill and future review before confirmation',()=>{
 const f=fixture();for(const op of [{kind:'set_deliverable_file',targetName:'Unknown',targetDate:tomorrow,itemLabel:'Livrable'},{kind:'import_skill_source',skillName:'Unknown',sourceName:'Source'},{kind:'close_performance_review',scope:'D',date:tomorrow,domain:'all'},{kind:'set_overview_indicators',selection:'selected',metricNames:['Unknown']}])assert.throws(()=>f.mixed([priority,op]));assert.equal(f.get().writes,0);
});

console.log('LOT5 tests passed: '+n);
