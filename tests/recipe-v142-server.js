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
function hmRecetteV142Init(){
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
function hmRecetteV142Status(){return hmrContext_(({p,snap})=>({version:'V142',environment:'ISOLATED_SYNTHETIC',providerReady:hmAgentConfig_().ready,models:hmModelConfig_(),usage:hmrLedger_(),fixtureRevision:snap.revision,caseCount:HMR_CASES_.length,externalActions:false,automaticConfirmation:false,pricing:'Estimated from provider usage and configured rates; not invoice'}));}
function hmrTrace_(ss,run){const s=ss.getSheetByName(HMR_TRACE_);return {s,rows:s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,5).getValues().map((r,i)=>({row:i+2,run:r[0],id:Number(r[1]),step:Number(r[2]),status:r[3],record:JSON.parse(r[4])})).filter(r=>r.run===run)};}
function hmRecetteV142Read(run){if(!hmUuid_(run))throw Error('Run invalide.');return hmrContext_(({ss})=>hmrTrace_(ss,run).rows.map(r=>r.record));}
function hmrRedact_(x){if(Array.isArray(x))return x.map(hmrRedact_);if(x&&typeof x==='object'){const y={};for(const k of Object.keys(x))if(!/token|secret|password|proposalid|authorization|apikey/i.test(k))y[k]=hmrRedact_(x[k]);return y;}return x;}
function hmRecetteV142Step(run,id,step){
  if(!hmUuid_(run)||!Number.isInteger(id)||!Number.isInteger(step))throw Error('Étape invalide.');
  const c=HMR_CASES_.find(x=>x.id===id);if(!c||c.blocked||step<0||step>=c.steps.length)throw Error('Scénario indisponible.');
  return hmrContext_(({email,p,ss,snap})=>{
    if(!hmAgentConfig_().ready)throw Error('NOT_CONFIGURED: fournisseur de recette non configuré.');
    if(!hmModelConfig_().valid)throw Error('MODEL_CONFIG');
    if(c.window==='before10'&&Utilities.formatDate(new Date(),'Europe/Rome','HH:mm')>='10:00')throw Error('Fenêtre du scénario 1 dépassée.');
    const lock=LockService.getScriptLock();lock.waitLock(5000);let row,threadId,rev=0,count=0,history=[];
    try{
      const tr=hmrTrace_(ss,run),existing=tr.rows.find(x=>x.id===id&&x.step===step);
      if(existing){if(existing.status==='running')throw Error('Étape en cours ou résultat incertain; ne pas relancer.');return existing.record;}
      if(tr.rows.some(x=>x.status==='running'))throw Error('Une étape est en cours ou incertaine.');
      const previous=tr.rows.find(x=>x.id===id&&x.step===step-1);
      const linked=id===10&&step===0?tr.rows.find(x=>x.id===9&&x.step===HMR_CASES_.find(x=>x.id===9).steps.length-1):null;
      if(step>0&&(!previous||previous.status!=='done')||id===10&&!linked)throw Error('Étape précédente requise.');
      const base=linked||previous;
      if(base&&!c.newThreadAt?.includes(step)&&id!==13){threadId=base.record.threadId;rev=base.record.threadRev;count=base.record.threadCount;}
      else threadId=Utilities.getUuid();
      tr.s.appendRow([run,id,step,'running',JSON.stringify({run,id,step,status:'running',threadId})]);row=tr.s.getLastRow();SpreadsheetApp.flush();
    }finally{lock.releaseLock();}
    const started=Date.now(),before=hmrLedger_(),result={run,id,step,question:c.steps[step],expected:c.expect,limitation:c.limit||'',threadId,status:'done',confirmation:'NOT_EXECUTED'};
    try{
      if(count){const get=hmMemory_('get',{id:threadId},email);if(!get.ok||get.record.rev!==rev||get.record.messages.length!==count)throw Error('Mémoire non confirmée.');history=get.record.messages.slice(-12).map(m=>({role:m.role,content:m.content.slice(0,2000)}));}
      const r=hmAgentAsk_(c.steps[step],{unified:true,history,threadId,skillId:''},email);
      result.providerMs=Date.now()-started;result.ok=r?.ok===true;result.code=r?.code||null;result.answer=String(r?.answer||'').slice(0,12000);result.action=hmrRedact_(r?.action||null);result.actionState=r?.actionState||null;result.model=r?.model||null;result.level=r?.level||null;
      if(!result.ok)throw Error(result.code||'Réponse non confirmée.');
      const messages=[{role:'user',content:c.steps[step],origin:'user',scope:'all',...(r.constraintOps?.length?{constraintOps:r.constraintOps}:{})},{role:'assistant',content:result.answer,origin:'external',scope:'all',...(r.standingOffer?{standingOffer:r.standingOffer}:{})}];
      const saved=hmMemory_('save',{id:threadId,rev,title:'RECETTE V142 '+id,messages,appendFrom:count,skillId:''},email);
      if(!saved.ok||saved.record.rev!==rev+1||saved.record.count!==count+messages.length)throw Error('Archivage non confirmé.');
      result.threadRev=saved.record.rev;result.threadCount=saved.record.count;result.revisionBefore=snap.revision;result.revisionAfter=hmReadSheetState_(hmStateSheet_()).revision;
      if(result.revisionAfter!==result.revisionBefore)throw Error('Écriture inattendue pendant la préparation.');
    }catch(e){result.status='failed';result.error=String(e.message||e).slice(0,240);}
    result.totalMs=Date.now()-started;result.usage=hmrDelta_(before,hmrLedger_());
    ss.getSheetByName(HMR_TRACE_).getRange(row,4,1,2).setValues([[result.status,JSON.stringify(result)]]);SpreadsheetApp.flush();return result;
  });
}
function doGet(){hmrGuard_();const t=HtmlService.createTemplateFromFile('RecetteV142UI');t.catalog=JSON.stringify(HMR_CASES_).replace(/</g,'\\u003c');return t.evaluate().setTitle('HUMBLE MG V142 — Recette isolée').addMetaTag('viewport','width=device-width,initial-scale=1');}
