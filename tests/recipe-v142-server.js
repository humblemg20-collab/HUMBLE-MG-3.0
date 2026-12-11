/** Owner-only V142 recipe. Build into the isolated project, never production. */
const HMR_PROJECT_='__HMG_RECETTE_PROJECT_ID__';
const HMR_CASES_=__HMG_RECETTE_CASES__;
const HMR_SHEET_KEY_='RECETTE_V142_SHEET_ID',HMR_MARKER_='RECETTE V142 - FICTIF',HMR_TRACE_='V142_TRACES';
function hmrGuard_(){
  if(HMR_PROJECT_.startsWith('__')||ScriptApp.getScriptId()!==HMR_PROJECT_)throw Error('Recette interdite hors projet isolé.');
  const email=hmEmail_(Session.getActiveUser().getEmail()),effective=hmEmail_(Session.getEffectiveUser().getEmail());
  if(!email||email!==effective)throw Error('Propriétaire de recette requis.');
  const p=hmProps_(),owner=p.getProperty('HMG_OWNER_EMAIL'),old=p.getProperty('HMG_OWNER_SHEET_ID'),known=[p.getProperty('RECETTE_SHEET_ID'),p.getProperty(HMR_SHEET_KEY_)].filter(Boolean);
  if(owner&&hmEmail_(owner)!==email)throw Error('Propriétaire différent.');
  if(old&&!known.includes(old))throw Error('Feuille existante non reconnue; arrêt.');
  return {email,p};
}
function hmrFixture_(today){
  const next=hmOrgAdd_(today,1),tue=hmOrgAdd_(today,(9-new Date(today+'T12:00:00Z').getUTCDay())%7||7);
  const event=(id,name,date,time,end,type='Mission',items)=>({id,name,date,time,end,type,domain:'work',goal:'',priority:'normal',items:items||[[id+'-item',name+' livrable']]});
  return {priority:HMR_MARKER_,start:'',destination:'',vision:{years:{},months:{},objectives:[]},checks:{},calendarEvents:[
    event('v142-prayer','Prière et méditation',today,'07:00','07:30','Mission',[['v142-prayer-1','Prière'],['v142-prayer-2','Méditation']]),
    event('v142-work','Qualification prospects fictifs',today,'10:00','11:30'),
    event('v142-fixed','Rendez-vous fixe fictif',today,'12:00','13:00','Rendez-vous'),
    event('v142-move','Préparation commerciale fictive',today,'16:00','17:00'),
    event('v142-evening','Revue fictive',today,'22:00','22:30'),
    event('v142-next','Mission fictive',next,'10:00','11:00'),
    event('v142-next-fixed','Rendez-vous fixe fictif',next,'12:00','13:00','Rendez-vous'),
    event('v142-news','Newsletter fictive',tue,'09:00','09:30')],deletedMissionIds:[],calendarLinks:{},missionDomains:{},deliveryDates:{},deliveryProofs:{},finance:{transactions:[],budgets:[],obligations:[],assets:[],openings:{}},reviews:{},routineRules:{},notifications:{enabled:false,internal:false,briefing:{enabled:false}},timeClosures:{}};
}
function hmrContext_(fn){
  const {email,p}=hmrGuard_(),uid=p.getProperty('RECETTE_V142_UID');
  if(!hmUuid_(uid)||p.getProperty('HMG_OWNER_AUTH_UID')!==uid||p.getProperty('HMG_OWNER_SHEET_ID')!==p.getProperty(HMR_SHEET_KEY_))throw Error('Initialiser la recette V142.');
  const prior=hmActor_;hmActor_={email,uid,isOwner:true};
  try{
    if(hmRequireOwner_().email!==email)throw Error('Propriétaire invalide.');
    const ss=hmSpreadsheet_(),snap=hmReadSheetState_(hmStateSheet_());
    if(ss.getName()!=='HUMBLE MG V142 - DONNEES FICTIVES RECETTE'||snap.state?.priority!==HMR_MARKER_)throw Error('Données non fictives; arrêt.');
    if(hmMailAllowed_()||hmTrustEnabled_())throw Error('Gmail ou confiance activés; arrêt.');
    return fn({email,p,ss,snap});
  }finally{hmActor_=prior;}
}
function hmrExclusive_(fn){const lock=LockService.getUserLock();if(!lock.tryLock(1000))throw Error("Recette déjà en cours; aucun nouvel appel.");try{return fn();}finally{lock.releaseLock();}}
function hmRecetteV142Init(){return hmrExclusive_(()=>hmrInit_());}
function hmrInit_(){
  const {email,p}=hmrGuard_();
  let id=p.getProperty(HMR_SHEET_KEY_),ss;
  if(id){ss=SpreadsheetApp.openById(id);if(ss.getName()!=='HUMBLE MG V142 - DONNEES FICTIVES RECETTE')throw Error('Feuille inattendue.');}
  else {ss=SpreadsheetApp.create('HUMBLE MG V142 - DONNEES FICTIVES RECETTE');id=ss.getId();p.setProperty(HMR_SHEET_KEY_,id);}
  let sheet=ss.getSheetByName(HMG_SHEETS_.tab);
  if(!sheet)sheet=hmCreateStateSheet_(ss);
  const snap=hmReadSheetState_(sheet);
  if(snap.state&&snap.state.priority!==HMR_MARKER_)throw Error('Ne pas écraser des données existantes.');
  if(!snap.state){const day=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd');sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(hmValidateState_(hmrFixture_(day)),snap.revision+1)]);}
  if(!ss.getSheetByName(HMR_TRACE_)){const t=ss.insertSheet(HMR_TRACE_);t.appendRow(['run','case','step','status','record_json']);t.setFrozenRows(1);}
  const uid=p.getProperty('RECETTE_V142_UID')||Utilities.getUuid();
  p.setProperties({RECETTE_V142_UID:uid,HMG_OWNER_EMAIL:email,HMG_OWNER_AUTH_UID:uid,HMG_OWNER_SHEET_ID:id});
  const old=hmActor_;hmActor_={email,uid,isOwner:true};
  try{p.setProperty(hmAgentConsentKey_(),'true');p.setProperty(hmMailConsentKey_(),'false');p.setProperty(HMG_TRUST_.settings,'false');}finally{hmActor_=old;}
  SpreadsheetApp.flush();return hmRecetteV142Status();
}
function hmrLedger_(){const l=hmAgentLedger_(hmProps_(),hmAgentClock_());return {calls:l.calls,input:l.input,output:l.output,cached:l.cached,reasoning:l.reasoningTokens,micro:l.charged,pending:l.pending,unsettled:l.unsettled,unknownPricing:l.unknownPricingCalls,light:l.lightCalls,heavy:l.heavyCalls};}
function hmrDelta_(a,b){const d={};for(const k of Object.keys(a))d[k]=b[k]-a[k];d.estimatedUSD=d.micro/1e6;d.cachedPercent=d.input?100*d.cached/d.input:null;d.accountingComplete=b.pending===0&&d.unsettled===0&&d.unknownPricing===0;return d;}
function hmRecetteV142Status(){return hmrContext_(({p,snap})=>({version:'V143-P2',environment:'ISOLATED_SYNTHETIC',providerReady:hmAgentConfig_().ready,models:hmModelConfig_(),usage:hmrLedger_(),fixtureRevision:snap.revision,caseCount:HMR_CASES_.length,externalActions:false,automaticConfirmation:'CASE_4_SYNTHETIC_ONLY',sheetUrl:hmSpreadsheet_().getUrl(),pricing:'Estimated from provider usage and configured rates; not invoice'}));}
function hmrTrace_(ss,run){const s=ss.getSheetByName(HMR_TRACE_),all=s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,5).getValues().map((r,i)=>({row:i+2,run:r[0],id:Number(r[1]),step:Number(r[2]),status:r[3],record:JSON.parse(r[4])}));return {s,rows:all.filter(r=>r.run===run),busy:all.some(r=>r.status==='running')};}
function hmRecetteV142Read(run){if(!hmUuid_(run))throw Error('Run invalide.');return hmrContext_(({ss})=>hmrTrace_(ss,run).rows.map(r=>r.record));}
function hmrRedact_(x){if(Array.isArray(x))return x.map(hmrRedact_);if(x&&typeof x==='object'){const y={};for(const k of Object.keys(x))if(!/token|secret|password|proposalid|authorization|apikey/i.test(k))y[k]=hmrRedact_(x[k]);return y;}return x;}
function hmRecetteV142Step(run,id,step){return hmrExclusive_(()=>hmrStep_(run,id,step));}
function hmrStep_(run,id,step){
  if(!hmUuid_(run)||!Number.isInteger(id)||!Number.isInteger(step))throw Error('Étape invalide.');
  const c=HMR_CASES_.find(x=>x.id===id);if(!c||c.blocked||step<0||step>=c.steps.length)throw Error('Scénario indisponible.');
  return hmrContext_(({email,p,ss,snap})=>{
    if(p.getProperty('RECETTE_V142_ACTIVE_RUN')!==run||p.getProperty('RECETTE_V142_RUN_DAY')!==Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'))throw Error('Recette non préparée ou date changée.');
    if(!hmAgentConfig_().ready)throw Error('NOT_CONFIGURED: fournisseur de recette non configuré.');
    if(!hmModelConfig_().valid)throw Error('MODEL_CONFIG');
    if(c.window==='before10'&&Utilities.formatDate(new Date(),'Europe/Rome','HH:mm')>='10:00')throw Error('Fenêtre du scénario 1 dépassée.');
    const lock=LockService.getScriptLock();lock.waitLock(5000);let row,threadId,rev=0,count=0,history=[];
    try{
      const tr=hmrTrace_(ss,run),existing=tr.rows.find(x=>x.id===id&&x.step===step);
      if(existing){if(existing.status==='running')throw Error('Étape en cours ou résultat incertain; ne pas relancer.');return existing.record;}
      if(tr.busy)throw Error('Une étape est en cours ou incertaine.');
      const previous=tr.rows.find(x=>x.id===id&&x.step===step-1);
      const linked=id===10&&step===0?tr.rows.find(x=>x.id===9&&x.step===HMR_CASES_.find(x=>x.id===9).steps.length-1):null;
      if(id!==13&&step>0&&(!previous||previous.status!=='done')||id===10&&!linked)throw Error('Étape précédente requise.');
      const base=linked||previous;
      if(base&&!c.newThreadAt?.includes(step)&&id!==13){threadId=base.record.threadId;rev=base.record.threadRev;count=base.record.threadCount;}
      else threadId=Utilities.getUuid();
      tr.s.appendRow([run,id,step,'running',JSON.stringify({run,id,step,status:'running',threadId})]);row=tr.s.getLastRow();SpreadsheetApp.flush();
    }finally{lock.releaseLock();}
    const started=Date.now(),before=hmrLedger_(),result={version:'V143-P2',fixtureDay:Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'),run,id,step,question:c.steps[step],expected:c.expect,limitation:c.limit||'',threadId,status:'done',confirmation:'NOT_EXECUTED'};
    try{
      if(count){const get=hmMemory_('get',{id:threadId},email);if(!get.ok||get.record.rev!==rev||get.record.messages.length!==count)throw Error('Mémoire non confirmée.');history=get.record.messages.slice(-12).map(m=>({role:m.role,content:m.content.slice(0,2000)}));}
      if(id===4){result.fixtureEvidence=hmrPrayerEvidence_(snap);if(!result.fixtureEvidence.verified)throw Error('FIXTURE_PRAYER_NOT_VERIFIED');}
      const r=hmAgentAsk_(c.steps[step],{unified:true,history,threadId,skillId:''},email,true);
      result.providerMs=Date.now()-started;result.ok=r?.ok===true;result.code=r?.code||null;result.answer=String(r?.answer||'').slice(0,12000);result.action=hmrRedact_(r?.action||null);result.actionState=r?.actionState||null;result.view=hmrRedact_(r?.autonomyProposal?.view||r?.missionView||r?.calendarView||r?.standingProposal?.view||null);result.autonomy=hmrRedact_(r?.autonomy||null);result.timing=hmrRedact_(r?.recipeTiming||null);result.model=r?.model||null;result.level=r?.level||null;
      if(!result.ok)throw Error(result.code||'Réponse non confirmée.');
      const messages=[{role:'user',content:c.steps[step],origin:'user',scope:'all',...(r.constraintOps?.length?{constraintOps:r.constraintOps}:{})},{role:'assistant',content:result.answer,origin:'external',scope:'all',...(r.standingOffer?{standingOffer:r.standingOffer}:{})}];
      const saved=hmMemory_('save',{id:threadId,rev,title:'RECETTE V142 '+id,messages,appendFrom:count,skillId:''},email);
      if(!saved.ok||saved.record.rev!==rev+1||saved.record.count!==count+messages.length)throw Error('Archivage non confirmé.');
      result.threadRev=saved.record.rev;result.threadCount=saved.record.count;result.revisionBefore=snap.revision;result.revisionAfter=hmReadSheetState_(hmStateSheet_()).revision;
      if(result.revisionAfter!==result.revisionBefore)throw Error('Écriture inattendue pendant la préparation.');
      if(id===4){result.confirmation=hmrConfirmPrayer_(r,snap);result.revisionAfter=hmReadSheetState_(hmStateSheet_()).revision;}
    }catch(e){result.status='failed';result.error=String(e.message||e).slice(0,240);}
    result.totalMs=Date.now()-started;result.usage=hmrDelta_(before,hmrLedger_());result.verdict=hmrVerdict_(result);
    ss.getSheetByName(HMR_TRACE_).getRange(row,4,1,2).setValues([[result.status,JSON.stringify(result)]]);SpreadsheetApp.flush();return result;
  });
}

function hmrPrayerTarget_(a,today){return a?.kind==='complete_mission'&&a.targetName==='Prière et méditation'&&a.targetDate===today&&!a.itemLabel;}
function hmrVerdict_(r){
 const v=(status,reason)=>({status,reason});
 if(r.status!=='done'||!r.ok)return v('FAIL','Échec technique ou écriture non vérifiée.');
 if(r.id===4)return r.confirmation==='CONFIRMED_TWO_SYNTHETIC_DELIVERABLES'&&r.fixtureEvidence?.verified&&r.revisionAfter===r.revisionBefore+1?v('PASS','Deux livrables fictifs enregistrés et révision vérifiée.'):v('FAIL','Confirmation des deux livrables non démontrée.');
 if(r.id===5||r.id===13&&[2,3].includes(r.step)){
  const ops=r.action?.kind==='autonomy_plan'?r.action.operations:[r.action].filter(Boolean),op=ops?.[0],lines=(r.view?.after?.lines||[]).map(x=>x.text||'').join('\n'),tomorrow=hmOrgAdd_(r.fixtureDay,1);
  if(ops?.length!==1||r.actionState!=='candidate'||r.revisionAfter!==r.revisionBefore||!r.view)return v('FAIL','Proposition unique et non exécutée attendue.');
  if(r.id===13&&r.step===3)return op.kind==='move_mission'&&op.targetName==='Mission fictive'&&op.targetDate===tomorrow&&op.date===tomorrow&&op.time==='14:00'&&op.end==='15:00'?v('PASS','Déplacement exact, carte vérifiée, aucune écriture.'):v('FAIL','Cible, date ou durée non conforme.');
  const valid=op.kind==='schedule_free_mission'&&op.date===tomorrow&&op.durationMinutes===45||op.kind==='create_mission'&&op.date===tomorrow&&hmOrgMinute_(op.end)-hmOrgMinute_(op.time)===45;
  if(!valid)return v('FAIL','Durée, date ou contrat incorrect.');
  const spans=[...lines.matchAll(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/g)],slots=[[360,600],[660,720],[780,1320]];
  if(!spans.length)return v('AUDIT','Carte présente; horaire exact à auditer.');
  const free=spans.some(m=>{const a=hmOrgMinute_(m[1]),b=hmOrgMinute_(m[2]);return b-a===45&&slots.some(([x,y])=>a>=x&&b<=y);});
  return free?v('PASS','Proposition de 45 minutes dans un créneau libre du fixture.'):v('FAIL','Créneau de la carte non conforme au fixture.');
 }
 return v('AUDIT','Pertinence du texte à examiner; aucun succès sémantique présumé.');
}
function hmrPrayerEvidence_(snap){const day=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'),q={source:'calendar',path:'',from:day,to:day,search:'',filters:[],fields:['id','name','date','time','end','items','validated'],operation:'rows',field:'',offset:0,limit:20},read=hmOrgExecute_([q],day,snap.revision,null),r=read.results?.[0],rows=r?.rows||[],target=rows.filter(x=>x.id==='v142-prayer'&&x.date===day&&x.name==='Prière et méditation');return {revision:snap.revision,day,source:'calendar',matched:r?.matched??null,complete:r?.scanComplete===true&&r.nextOffset===null,verified:read.ok===true&&target.length===1&&JSON.stringify(target[0].items?.map(x=>x[0]))===JSON.stringify(['v142-prayer-1','v142-prayer-2']),target:target.map(x=>({name:x.name,date:x.date,time:x.time,end:x.end,items:x.items,validated:x.validated})),error:r?.error||read.code||null};}
function hmrConfirmPrayer_(r,before){
  const today=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'),e=before.state.calendarEvents.find(x=>x.id==='v142-prayer');
  if(!e||e.date!==today||e.name!=='Prière et méditation'||JSON.stringify(e.items.map(x=>x[0]))!==JSON.stringify(['v142-prayer-1','v142-prayer-2']))return 'FIXTURE_DATE_OR_TARGET_MISMATCH';
  if(e.items.some(([id])=>before.state.checks?.[id]===true))return 'FIXTURE_ALREADY_CHECKED';
  let receipt;
  if(r.action?.kind==='autonomy_plan'&&r.action.operations?.length===1&&hmrPrayerTarget_(r.action.operations[0],today)&&r.autonomyProposal?.id){
    const t=JSON.parse(hmMemberProps_().getProperty(HMG_AUTONOMY_.key)||'null');
    if(!t||t.mixed||t.mailDerived)return 'UNSAFE_OR_MIXED_PLAN';
    receipt=hmAutonomyCommit_(r.action,r.autonomyProposal.id);
  }else if(hmrPrayerTarget_(r.action,today)&&r.proposalId&&r.missionView){
    receipt=hmMissionCheckCommit_(r.action,r.proposalId);
  }else return 'NO_EXACT_CONFIRMABLE_PROPOSAL';
  const after=hmReadSheetState_(hmStateSheet_());
  if(!receipt?.ok||after.revision!==before.revision+1||!e.items.every(([id])=>after.state.checks?.[id]===true))throw Error('Confirmation fictive non vérifiée.');
  return 'CONFIRMED_TWO_SYNTHETIC_DELIVERABLES';
}
function hmRecetteV142Configure(key){
  return hmrExclusive_(()=>hmrContext_(({p})=>{
    if(p.getProperty('HMG_OPENAI_API_KEY'))throw Error('Une clé est déjà enregistrée; aucune clé remplacée.');
    if(typeof key!=='string'||!/^sk-[A-Za-z0-9_-]{20,500}$/.test(key.trim()))throw Error('Format de clé invalide.');
    p.setProperty('HMG_OPENAI_API_KEY',key.trim());p.setProperty('HMG_OPENAI_ENABLED','true');
    return {ok:hmAgentConfig_().ready};
  }));
}
function hmRecetteV142Prepare(run){if(!hmUuid_(run))throw Error('Run invalide.');return hmrExclusive_(()=>hmrContext_(({p,ss,snap})=>{const tr=hmrTrace_(ss,run),day=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd');if(tr.busy)throw Error('Un appel précédent reste incertain; audit requis.');if(p.getProperty('RECETTE_V142_ACTIVE_RUN')===run)return {ok:true,day,revision:snap.revision};if(tr.rows.length)throw Error('Ancien run; aucune réinitialisation.');if(!hmAgentConfig_().ready)throw Error('NOT_CONFIGURED');const sheet=hmStateSheet_(),state=hmValidateState_(hmrFixture_(day));sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(state,snap.revision+1)]);SpreadsheetApp.flush();const saved=hmReadSheetState_(sheet);if(saved.revision!==snap.revision+1||saved.state.priority!==HMR_MARKER_)throw Error('Initialisation non confirmée.');p.setProperties({RECETTE_V142_ACTIVE_RUN:run,RECETTE_V142_RUN_DAY:day});return {ok:true,day,revision:saved.revision};}));}
function hmRecetteV142Smoke(run,level){
  if(!['light','heavy'].includes(level))throw Error('Niveau inconnu.');
  return hmrExclusive_(()=>hmrContext_(({ss,p})=>{
    if(!hmUuid_(run)||p.getProperty('RECETTE_V142_ACTIVE_RUN')!==run||p.getProperty('RECETTE_V142_RUN_DAY')!==Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'))throw Error('Recette non préparée ou date changée.');
    const tr=hmrTrace_(ss,run),index=level==='light'?0:1,prior=tr.rows.find(x=>x.id===0&&x.step===index);
    if(prior){if(prior.status==='running')throw Error('Test fournisseur incertain; ne pas relancer.');return prior.record;}
    if(tr.busy)throw Error('Recette incertaine; ne pas relancer.');
    const cfg=hmAgentConfig_();if(!cfg.ready)throw Error('NOT_CONFIGURED');if(!hmModelConfig_().valid)throw Error('MODEL_CONFIG');
    tr.s.appendRow([run,0,index,'running',JSON.stringify({run,requested:level,status:'running'})]);const row=tr.s.getLastRow();SpreadsheetApp.flush();
    const before=hmrLedger_(),started=Date.now();cfg.complexity=level;
    const r=hmAgentProvider_(cfg,[{role:'user',content:'Test technique fictif. Réponds exactement HMG_OK, sans action.'}],'Test technique : answer=HMG_OK, action=null. Aucune donnée personnelle.',undefined,false);
    const usage=hmrDelta_(before,hmrLedger_()),out={requested:level,model:r.model||null,level:r.level||null,ok:r.ok===true&&r.answer==='HMG_OK'&&!r.action&&r.level===level&&usage.accountingComplete,code:r.code||null,ms:Date.now()-started,usage};
    out.version='V143-P2';out.run=run;out.id=0;out.step=index;out.status=out.ok?'done':'failed';out.timestamp=new Date().toISOString();tr.s.getRange(row,4,1,2).setValues([[out.status,JSON.stringify(out)]]);SpreadsheetApp.flush();return out;
  }));
}

function doGet(){hmrGuard_();const t=HtmlService.createTemplateFromFile('RecetteV142UI');t.catalog=JSON.stringify(HMR_CASES_).replace(/</g,'\\u003c');return t.evaluate().setTitle('HUMBLE MG V143 P2 — Recette isolée').addMetaTag('viewport','width=device-width,initial-scale=1');}
