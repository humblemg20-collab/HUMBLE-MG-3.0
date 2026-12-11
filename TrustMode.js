/** Lot 2 - opt-in, revision-bound, reversible calendar automation.
 * A trust proposal is generated only for a verified model action. No generic write or restore RPC.
 */
const HMG_TRUST_={settings:'HMG_TRUST_MODE_V1',proposal:'HMG_TRUST_PROPOSAL_V1',undo:'HMG_TRUST_UNDO_V1',undoMs:30000,maxBytes:7600};
function hmTrustEnabled_(){hmRequireOwner_();return hmMemberProps_().getProperty(HMG_TRUST_.settings)==='true';}
function hmTrustSettings_(enabled){hmRequireOwner_();if(enabled===undefined)return {ok:true,enabled:hmTrustEnabled_()};if(typeof enabled!=='boolean')throw Error('Réglage invalide.');return hmWithSheetLock_(()=>{hmRequireOwner_();hmMemberProps_().setProperty(HMG_TRUST_.settings,String(enabled));if(!enabled)hmMemberProps_().deleteProperty(HMG_TRUST_.proposal);return {ok:true,enabled};});}
function hmTrustKind_(a){return !!a&&['create_mission','schedule_free_mission','modify_mission','move_mission','reorganize_day'].includes(a.kind);}
function hmTrustEventSafe_(d,e,today,now){
 if(!e||!e.id||e.base||e.pilot||e.series||/^(base\d+|routine-|pilot:)/.test(e.id)||!['Mission','Deep Work','Rendez-vous'].includes(e.type)||!hmOrgDay_(e.date)||e.date<today||e.date===today&&e.time<=now||!e.time||!e.end||e.end<=e.time||!Array.isArray(e.items)||!e.items.length)return false;
 if(e.goal||e.projectId||e.dailyGoal||e.goalAttributionId||d.calendarLinks?.[e.id]||d.missionDomains?.[e.id]||(d.deletedMissionIds||[]).includes(e.id)||hmTimeClosure_(d,e)||e.items.some(([id])=>d.checks?.[id]||d.deliveryProofs?.[id]||d.deliveryDates?.[id]))return false;
 if(e.alertAt&&e.alertAt!=='default'||e.alertText&&Object.values(e.alertText).some(Boolean)||d.notifications?.at?.[e.id]!==undefined||d.notifications?.overrides?.[e.id]!==undefined||d.notifications?.texts?.[e.id]!==undefined)return false;
 return true;
}
function hmTrustDiff_(before,after){
 const without=d=>{const x={...d};delete x.calendarEvents;return x;};
 if(hmCalendarDigest_(without(before))!==hmCalendarDigest_(without(after)))throw Error('Modification hors calendrier : confirmation requise.');
 const prior=new Map((before.calendarEvents||[]).map((e,i)=>[e.id,{e,i}])),next=new Map((after.calendarEvents||[]).map(e=>[e.id,e])),diff=[];
 for(const [id,x] of prior){const e=next.get(id);if(!e)throw Error('Suppression : confirmation requise.');if(hmCalendarDigest_(x.e)!==hmCalendarDigest_(e))diff.push({id,before:x.e,index:x.i,afterDigest:hmCalendarDigest_(e)});}
 for(const [id,e] of next)if(!prior.has(id))diff.push({id,before:null,index:-1,afterDigest:hmCalendarDigest_(e)});
 if(!diff.length||diff.length>24||Utilities.newBlob(JSON.stringify(diff)).getBytes().length>HMG_TRUST_.maxBytes-1000)throw Error('Annulation trop complexe : confirmation requise.');
 return diff;
}
function hmTrustCompute_(state,raw,today,now,seed,instant){
 const a=hmAgentDraft_(raw);if(!hmTrustKind_(a)||a.goalId)throw Error('Confirmation requise.');
 const d=JSON.parse(JSON.stringify(state)),minute=hmOrgMinute_,clock=hmCalendarClock_,limit=hmOrgAdd_(today,20);
 const interval=e=>{const s=minute(e.time),t=minute(e.busyEnd||e.end);return s===null?null:[s,t!==null&&t>s?t:Math.min(1440,s+30)];};
 const rows=date=>hmOrgCalendar_(state,date),verify=(e,exclude='')=>{if(!hmTrustEventSafe_(d,e,today,now)||e.date>limit)throw Error('Activité sensible ou hors horizon : confirmation requise.');const start=minute(e.time),end=minute(e.end);if(start===null||end===null||end<=start||rows(e.date).some(x=>{const i=interval(x);return x.id!==exclude&&i&&start<i[1]&&i[0]<end;}))throw Error('Créneau indisponible : confirmation requise.');};
 let next=d;
 if(a.kind==='reorganize_day')next=hmCalendarReorgPlan_(state,a,today,now).state;
 else if(['create_mission','schedule_free_mission'].includes(a.kind)){
  let start=a.time,end=a.end;
  if(a.kind==='schedule_free_mission'){let cursor=Math.max(minute(a.windowStart),a.date===today?minute(now)+1:0),last=minute(a.windowEnd);for(const b of rows(a.date).map(interval).filter(Boolean).sort((x,y)=>x[0]-y[0])){if(b[1]<=cursor)continue;if(b[0]>=last||cursor+a.durationMinutes<=Math.min(b[0],last))break;cursor=Math.max(cursor,b[1]);}if(cursor+a.durationMinutes>last||cursor+a.durationMinutes>=1440)throw Error('Aucun créneau libre.');start=clock(cursor);end=clock(cursor+a.durationMinutes);}
  const id='cal-'+seed,e={id,name:a.name,date:a.date,time:start,end,type:a.type,domain:a.domain,priority:a.priority||'normal',goal:'',projectId:'',dailyGoal:'',alertAt:'default',alertText:{},series:'',items:[[id+'-0',a.item]]};verify(e);if(d.calendarEvents.some(x=>x.id===id))throw Error('Identifiant déjà présent.');d.calendarEvents.push(e);
 }else{
  const found=d.calendarEvents.filter(e=>hmCalendarNormalizeName_(e.name)===hmCalendarNormalizeName_(a.targetName)&&(!a.targetDate||e.date===a.targetDate));if(found.length!==1)throw Error('Cible ambiguë ou inconnue.');
  const old=found[0];if(!hmTrustEventSafe_(d,old,today,now))throw Error('Activité protégée : confirmation requise.');
  const e={...old};for(const k of ['name','date','time','end','type','domain','priority'])if(a[k])e[k]=a[k];
  if(a.time&&!a.end){const end=minute(a.time)+minute(old.end)-minute(old.time);if(end>=1440||end<=minute(a.time))throw Error('Durée non conservable.');e.end=clock(end);}
  if(a.item){if(old.items.length!==1)throw Error('Plusieurs livrables : confirmation requise.');e.items=[[old.items[0][0],a.item]];}
  verify(e,old.id);d.calendarEvents=d.calendarEvents.map(x=>x.id===old.id?e:x);
 }
 next=hmValidateState_(next);
 const diff=hmTrustDiff_(state,next),ids=new Set(diff.map(x=>x.id)),before=state.calendarEvents||[],after=next.calendarEvents||[];
 for(const x of diff){const n=after.find(e=>e.id===x.id);if(!hmTrustEventSafe_(next,n,today,now)||n.date>limit||x.before&&!hmTrustEventSafe_(state,x.before,today,now))throw Error('Activité sensible : confirmation requise.');}
 // Do not automatically affect an imminent reminder or meeting-preparation notification.
 if(state.notifications?.enabled===true||state.notifications?.briefing?.enabled!==false){const all=[...before,...after].filter(e=>ids.has(e.id));for(const e of all){const t=Utilities.parseDate(e.date+' '+e.time,'Europe/Rome','yyyy-MM-dd HH:mm').getTime();if(!Number.isFinite(t)||t-instant.getTime()<120000+(e.type==='Rendez-vous'?Number(state.notifications?.briefing?.meetingPrep||0)*60000:0))throw Error('Activité imminente : confirmation requise.');}if(state.notifications?.enabled===true&&typeof hmReminderPlan_==='function'){const due=[...hmReminderPlan_(state,instant),...hmReminderPlan_(next,instant)].filter(e=>ids.has(e.id));if(due.some(e=>e.due<=instant.getTime()+60000))throw Error('Rappel imminent : confirmation requise.');}}
 return {action:a,state:next,diff,digest:hmCalendarDigest_(diff),summary:diff.length+' activité(s) du calendrier'};
}
function hmTrustAttach_(r,options,turn){
 if(!r?.ok||r.actionState!=='candidate'||!options?.unified||r.partialPlan||r.standingOffer||turn?.standingOffer||turn?.ops?.length||turn?.mailDerived||options.attachments!==undefined||!hmTrustKind_(r.action))return r;
 try{const p=hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(!hmAgentAuthorized_()||!hmTrustEnabled_())return null;const snap=hmReadSheetState_(hmStateSheet_());if(snap.revision!==r.revision)return null;
  const id=Utilities.getUuid(),instant=new Date(),today=Utilities.formatDate(instant,'Europe/Rome','yyyy-MM-dd'),now=Utilities.formatDate(instant,'Europe/Rome','HH:mm'),plan=hmTrustCompute_(snap.state,r.action,today,now,id,instant);
  hmMemberProps_().setProperty(HMG_TRUST_.proposal,JSON.stringify({id,uid:owner.uid,revision:snap.revision,digest:hmCalendarDigest_(plan.action),planDigest:plan.digest,expires:Date.now()+120000}));return {id,revision:snap.revision};
 });return p?{...r,trustProposal:p}:r;}catch(_){return r;}
}
function hmTrustApply_(raw,id){
 hmRequireOwner_();return hmWithSheetLock_(()=>{const owner=hmRequireOwner_(),p=hmMemberProps_(),a=hmAgentDraft_(raw),ticket=JSON.parse(p.getProperty(HMG_TRUST_.proposal)||'null');
 if(!hmAgentAuthorized_()||!hmTrustEnabled_()||!hmTrustKind_(a)||!ticket||ticket.uid!==owner.uid||ticket.id!==id||ticket.expires<Date.now()||ticket.digest!==hmCalendarDigest_(a))return {ok:false,notApplied:true,message:'Mode confiance non applicable. Confirmation normale requise.'};
 const sheet=hmStateSheet_(),old=hmReadSheetState_(sheet);if(old.revision!==ticket.revision)return {ok:false,notApplied:true,message:'Le calendrier a changé. Demande une nouvelle proposition.'};
 const undoOld=JSON.parse(p.getProperty(HMG_TRUST_.undo)||'null');if(undoOld?.expires>Date.now()&&undoOld.revision===old.revision)return {ok:false,notApplied:true,message:'Une annulation est encore disponible. Confirmation normale requise.'};
 const instant=new Date(),today=Utilities.formatDate(instant,'Europe/Rome','yyyy-MM-dd'),now=Utilities.formatDate(instant,'Europe/Rome','HH:mm');let plan;
 try{plan=hmTrustCompute_(old.state,a,today,now,id,instant);}catch(_){return {ok:false,notApplied:true,message:'Cette action nécessite une confirmation manuelle.'};}
 if(plan.digest!==ticket.planDigest)return {ok:false,notApplied:true,message:'Le plan a changé. Confirmation normale requise.'};
 const undoId=Utilities.getUuid(),undo={id:undoId,uid:owner.uid,revision:old.revision+1,diff:plan.diff,expires:Date.now()+HMG_TRUST_.undoMs,status:'pending'};
 if(Utilities.newBlob(JSON.stringify(undo)).getBytes().length>HMG_TRUST_.maxBytes)return {ok:false,notApplied:true,message:'Annulation trop complexe.'};
 // Consume the ticket and record the inverse before writing. Unknown transport must not be retried.
 p.deleteProperty(HMG_TRUST_.proposal);p.setProperty(HMG_TRUST_.undo,JSON.stringify(undo));
 sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(plan.state,old.revision+1)]);SpreadsheetApp.flush();
 const saved=hmReadSheetState_(sheet);if(saved.revision!==old.revision+1||hmCalendarDigest_(saved.state.calendarEvents)!==hmCalendarDigest_(plan.state.calendarEvents))throw Error('Enregistrement non confirmé. Recharge avant toute nouvelle tentative.');
 undo.status='ready';undo.expires=Date.now()+HMG_TRUST_.undoMs;p.setProperty(HMG_TRUST_.undo,JSON.stringify(undo));try{hmBrainRecord_(old,saved);}catch(_){}
 return {ok:true,state:saved.state,revision:saved.revision,undoId,undoSeconds:10,message:plan.summary+' enregistrée(s) en mode confiance.'};
 });
}
function hmTrustUndo_(id){
 hmRequireOwner_();return hmWithSheetLock_(()=>{const owner=hmRequireOwner_(),p=hmMemberProps_(),u=JSON.parse(p.getProperty(HMG_TRUST_.undo)||'null');
 if(!u||u.uid!==owner.uid||u.id!==id||u.status!=='ready'||u.expires<Date.now())return {ok:false,notApplied:true,message:'Annulation expirée ou déjà utilisée.'};
 const sheet=hmStateSheet_(),old=hmReadSheetState_(sheet);if(old.revision!==u.revision)return {ok:false,notApplied:true,message:'Le calendrier a changé depuis cette action. Aucune autre donnée ne sera restaurée.'};
 const d=JSON.parse(JSON.stringify(old.state)),byId=new Map(d.calendarEvents.map(e=>[e.id,e]));
 if(u.diff.some(x=>!byId.has(x.id)||hmCalendarDigest_(byId.get(x.id))!==x.afterDigest))return {ok:false,notApplied:true,message:'Les éléments ne correspondent plus à la modification initiale.'};
 const diff=new Map(u.diff.map(x=>[x.id,x]));d.calendarEvents=d.calendarEvents.filter(e=>!diff.has(e.id)||diff.get(e.id).before).map(e=>diff.get(e.id)?.before||e);const next=hmValidateState_(d);
 u.status='consumed';p.setProperty(HMG_TRUST_.undo,JSON.stringify(u));sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(next,old.revision+1)]);SpreadsheetApp.flush();const saved=hmReadSheetState_(sheet);
 if(saved.revision!==old.revision+1||hmCalendarDigest_(saved.state.calendarEvents)!==hmCalendarDigest_(next.calendarEvents))throw Error('Annulation non confirmée. Recharge avant de recommencer.');
 try{hmBrainRecord_(old,saved);}catch(_){}return {ok:true,state:saved.state,revision:saved.revision,message:'Modification du calendrier annulée.'};
 });
}
function hmTrustRpc_(op,arg,id){if(op==='get')return hmTrustSettings_();if(op==='set')return hmTrustSettings_(arg);if(op==='apply')return hmTrustApply_(arg,id);if(op==='undo')return hmTrustUndo_(arg);throw Error('Opération inconnue.');}
