/** Mixed plans across stores. Internal state is committed atomically first; external
 * effects follow in the displayed order, with independent one-use tickets and receipts.
 * No promise of rollback or transactionality across Gmail and PropertiesService.
 */
function hmAutonomyClientKind_(k){return ["prepare_cockpit_restore","set_overview_indicators","send_test_notification","set_deliverable_file","import_skill_source","close_performance_review","restore_cockpit_backup"].includes(k);}
function hmAutonomyExternalKinds_(){return ['add_standing_rule','edit_standing_rule','remove_standing_rule','draft_mail_reply','send_mail_reply','draft_mail_contact','send_mail_contact','archive_mail','mark_mail_read',"save_memory_note","delete_memory_note","delete_archived_thread","delete_meeting_archive","read_notification","read_all_notifications","remove_notification_device","generate_report","export_archived_thread","export_meeting_archive","export_cockpit_backup","invite_user","prepare_cockpit_restore","set_overview_indicators","send_test_notification","set_deliverable_file","import_skill_source","close_performance_review","restore_cockpit_backup"];}
function hmAutonomyExternal_(a){return !!a&&hmAutonomyExternalKinds_().includes(a.kind);}
function hmAutonomyMailPermission_(a,ctx){
 const mode=ctx.mailPermission;
 if(!hmMailAllowed_()||!ctx.mailIds?.has(a.messageId))return false;
 if(['draft_mail_reply','draft_mail_contact'].includes(a.kind))return mode==='draft'&&ctx.mailDecision?.delivery==='draft';
 if(['send_mail_reply','send_mail_contact'].includes(a.kind))return mode==='send'&&ctx.mailDecision?.delivery==='send';
 return mode==='manage'&&['archive_mail','mark_mail_read'].includes(a.kind);
}
function hmAutonomyMailView_(a){
 const title=hmActionSpec_(a.kind).title,contact=hmMailContactKind_(a.kind);
 const line=(text)=>({text:String(text)}),before={heading:'Avant',name:contact?a.sourceSubject:a.subject,lines:[line('Source Gmail : '+a.messageId)]};
 const lines=['draft_mail_reply','draft_mail_contact','send_mail_reply','send_mail_contact'].includes(a.kind)?[line('Destinataire : '+a.to),line('Objet : '+a.subject),line(a.body)]:[line(a.kind==='archive_mail'?'Hors boîte de réception, toujours dans Gmail.':'Marqué comme lu, message conservé.')];
 return {title,before,after:{heading:'Après',name:title,lines},summary:title+' · '+(a.to||a.subject),warning:contact?'Nouveau message au contact vérifié dans la source, pas une réponse à la notification.':'Action Gmail dédiée, revalidée lors de la confirmation.'};
}
function hmAutonomyPrevious_(p,t){if(!t)return;if(t.status==='executing'&&t.expires>Date.now())throw Error('Un plan est encore en cours ou son résultat doit être vérifié.');if(['executing','uncertain','partial'].includes(t.status)){p.setProperty('HMG_AUTONOMY_LAST_RECEIPT',JSON.stringify({id:t.id,status:t.status,receipts:t.receipts||[],current:t.current??null,revision:t.savedRevision??t.revision}));}hmAutonomySlotsClear_(p,t);}
function hmAutonomySlotsClear_(p,t){for(const x of t?.external||[])if(typeof x.slot==='string'&&x.slot.startsWith('HMG_AUTONOMY_'))try{p.deleteProperty(x.slot);}catch(_){}}
function hmAutonomyIssueMixed_(raw,ctx){
 hmRequireOwner_();const a=hmAutonomyDraft_(raw);if(!a||!a.operations.some(hmAutonomyExternal_))throw Error('Plan mixte invalide.');
 if(a.operations.filter(x=>hmActionSpec_(x.kind)?.module==='standing_rules').length>1)throw Error('Une consigne permanente explicite maximum dans cette carte.');
 if(a.operations.filter(x=>hmAutonomyDownloadKind_(x.kind)).length>1)throw Error("Un seul fichier téléchargeable par carte pour éviter les téléchargements bloqués.");
 if(a.operations.filter(x=>x.kind==="invite_user").length>1)throw Error("Une invitation maximum par carte.");
 if(a.operations.some(x=>x.kind==="invite_user"&&!ctx.ownerEmails?.has(String(x.email).trim().toLowerCase())))throw Error("L’adresse exacte de l’invité doit avoir été donnée par le propriétaire dans ce fil.");
 const localSteps=a.operations.filter(x=>hmAutonomyClientKind_(x.kind));if(localSteps.length>1||localSteps.length&&localSteps[0]!==a.operations.at(-1))throw Error("Une seule action locale, obligatoirement en dernière étape.");if(localSteps.some(x=>x.kind==="restore_cockpit_backup")&&a.operations.length!==1)throw Error("La restauration complète remplace la base : elle doit être confirmée seule.");if(localSteps.length&&a.operations.some(x=>x.kind==="invite_user"))throw Error("Termine l’invitation avant l’action locale pour éviter deux panneaux privés concurrents.");
 const internal=[],external=[],mailKeys=new Set();let extStarted=false;
 for(const x of a.operations){if(hmAutonomyExternal_(x)){extStarted=true;external.push(x);}else{if(extStarted)throw Error('Place les opérations internes avant les effets externes ; les effets externes ne peuvent pas être annulés avec la sauvegarde.');internal.push(x);}}
 if(ctx.standingAction&&!external.some(x=>hmActionSpec_(x.kind)?.module==='standing_rules'))throw Error('La consigne explicitement demandée manque dans la proposition.');
 const mail=external.filter(x=>hmActionSpec_(x.kind)?.module==='mail');
 for(const x of mail){if(!hmAutonomyMailPermission_(x,ctx))throw Error('Action Gmail non autorisée ou message non identifié. Consulte la source et respecte le mode demandé.');const k=x.messageId;if(mailKeys.has(k))throw Error('Une action Gmail maximum par message dans ce plan, pour éviter les effets contradictoires.');mailKeys.add(k);}
 const init=hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(!hmAgentAuthorized_()||ctx.mailDerived&&!hmMailAllowed_())throw Error('Consentement requis.');if(Date.now()>=ctx.deadline)throw Error('Limite de temps atteinte.');const s=hmReadSheetState_(hmStateSheet_()),now=new Date(),today=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),clock=Utilities.formatDate(now,'Europe/Rome','HH:mm');if(s.revision!==ctx.revision||today!==ctx.today)throw Error('Base ou date modifiée.');const id=Utilities.getUuid(),stamp=now.toISOString(),plan=internal.length?hmAutonomyCompute_(s.state,{kind:'autonomy_plan',operations:internal},today,clock,id,stamp,ctx.currentSkillId||null):null;return {id,uid:owner.uid,stamp,today,plan};});
 const slots=[],views=[],canon=[...(init.plan?.action.operations||[])],p=hmMemberProps_();
 try{
  for(const [i,x] of external.entries()){
   if(Date.now()>=ctx.deadline||!hmAgentAuthorized_())throw Error('Limite de temps ou consentement.');
   let ticket,view,slot,kind;
   if(hmActionSpec_(x.kind)?.module==='standing_rules'){
    if(!ctx.standingAction||JSON.stringify(hmStandingDraft_(x))!==JSON.stringify(hmStandingDraft_(ctx.standingAction)))throw Error('La consigne n’a pas été explicitement autorisée par le dernier message.');
    slot='HMG_AUTONOMY_STANDING_'+init.id+'_'+i;kind='standing';ticket=hmStandingPreview_(x,true,null,slot);view=ticket.view;
   }else if(["save_memory_note","delete_memory_note","delete_archived_thread","delete_meeting_archive","read_notification","read_all_notifications","remove_notification_device","generate_report","export_archived_thread","export_meeting_archive","export_cockpit_backup","invite_user","prepare_cockpit_restore","set_overview_indicators","send_test_notification","set_deliverable_file","import_skill_source","close_performance_review","restore_cockpit_backup"].includes(x.kind)){
    slot='HMG_AUTONOMY_AUX_'+init.id+'_'+i;kind='aux';ticket=hmAutonomyAuxIssue_(x,slot,ctx.currentThreadId);view=ticket.view;
   }else{
    slot='HMG_AUTONOMY_MAIL_'+init.id+'_'+i;kind='mail';ticket=hmMailIssue_(x,[...ctx.mailIds],ctx.mailWork,ctx.mailDecision,slot);view=hmAutonomyMailView_(ticket.action);
   }
   slots.push({slot,id:ticket.proposalId,kind,index:internal.length+i});if(kind==='mail'&&x.to&&hmMailAddress_(x.to)!==ticket.action.to)throw Error('Le destinataire proposé ne correspond pas au destinataire vérifié.');canon.push(ticket.action);views.push(view);
  }
  const action=hmAutonomyDraft_({kind:'autonomy_plan',operations:canon});if(!action)throw Error('Plan canonique invalide.');
  const lines=[];if(init.plan){lines.push({text:'Sauvegarde interne · '+internal.length+' opération(s)'},...init.plan.view.after.lines);}
  views.forEach((v,i)=>{lines.push({text:(internal.length+i+1)+'. '+v.title});if(v.before)lines.push({text:'Avant : '+v.before.name,small:true},...(v.before.lines||[]).map(l=>({text:l.text,small:true})));lines.push({text:'Après : '+v.after.name},...(v.after.lines||[]));if(v.warning)lines.push({text:v.warning,small:true});});
  const view={title:'Plan composé · confirmation unique',before:null,after:{heading:'Ordre d’exécution exact',name:action.operations.length+' opération(s)',lines},dates:[],summary:action.operations.length+' opération(s) à confirmer',warning:'La sauvegarde interne est réalisée en premier. Ensuite les opérations externes sont effectuées dans l’ordre affiché. Elles ne forment pas une transaction commune : si l’une échoue, les suivantes sont arrêtées, et un reçu indique ce qui a été confirmé. Un email envoyé ne peut pas être annulé.'};
  if(Utilities.newBlob(JSON.stringify(view)).getBytes().length>95000)throw Error('Carte trop volumineuse : fractionne le plan.');
  return hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(owner.uid!==init.uid||!hmAgentAuthorized_()||(mail.length||ctx.mailDerived)&&!hmMailAllowed_())throw Error('Consentement requis.');if(Date.now()>=ctx.deadline||hmReadSheetState_(hmStateSheet_()).revision!==ctx.revision)throw Error('Base modifiée ou limite de temps atteinte.');
   const old=JSON.parse(p.getProperty(HMG_AUTONOMY_.key)||'null');hmAutonomyPrevious_(p,old);
   const expires=Math.min(Date.now()+300000,...slots.map(x=>JSON.parse(p.getProperty(x.slot)||'{}').expires||0));if(expires<=Date.now())throw Error('Une confirmation a expiré.');
   const t={id:init.id,uid:init.uid,revision:ctx.revision,stamp:init.stamp,today:init.today,actionDigest:hmCalendarDigest_(action),planDigest:init.plan?.digest||null,expires,status:'pending',mixed:true,internalCount:internal.length,external:slots,mailDerived:!!(ctx.mailDerived||mail.length),receipts:[],currentSkillId:ctx.currentSkillId||null};
   if(Utilities.newBlob(JSON.stringify(t)).getBytes().length+slots.length*260>8500)throw Error('Plan externe trop volumineux pour conserver ses recus de maniere sure : fractionne le plan.');p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(t));return {action,autonomyProposal:{id:init.id,action,view,revision:ctx.revision},revision:ctx.revision};
  });
 }catch(e){hmAutonomySlotsClear_(p,{external:slots});throw e;}
}
function hmAutonomyCommitMixed_(raw,id){
 hmRequireOwner_();const p=hmMemberProps_(),a=hmAutonomyDraft_(raw);let claimed;
 claimed=hmWithSheetLock_(()=>{const owner=hmRequireOwner_(),t=JSON.parse(p.getProperty(HMG_AUTONOMY_.key)||'null');if(!a||!t?.mixed||t.id!==id||t.uid!==owner.uid||t.status!=='pending'||t.expires<Date.now()||!hmAgentAuthorized_()||t.mailDerived&&!hmMailAllowed_()||t.actionDigest!==hmCalendarDigest_(a))throw Error('Confirmation absente, périmée ou déjà utilisée.');
  const sheet=hmStateSheet_(),s=hmReadSheetState_(sheet),now=new Date(),today=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd');if(s.revision!==t.revision||today!==t.today)throw Error('Base ou journée modifiée.');
  for(const x of t.external){const op=a.operations[x.index],r=JSON.parse(p.getProperty(x.slot)||'null');if(!r||r.id!==x.id||r.uid!==owner.uid||r.expires<Date.now())throw Error('Confirmation externe périmée.');if(x.kind==='mail'){if(!hmMailAllowed_()||r.status!=='pending'||r.digest!==hmMailDigest_(op))throw Error('Confirmation Gmail modifiée.');}else if(x.kind==='aux'){hmAutonomyAuxCheck_(op,r);}else if(JSON.stringify(r.action)!==JSON.stringify(op)||hmStandingRead_().revision!==r.revision)throw Error('Consignes modifiées.');}
  const plan=t.internalCount?hmAutonomyCompute_(s.state,{kind:'autonomy_plan',operations:a.operations.slice(0,t.internalCount)},today,Utilities.formatDate(now,'Europe/Rome','HH:mm'),t.id,t.stamp,t.currentSkillId||null):null;if((plan?.digest||null)!==t.planDigest)throw Error('Plan interne modifié.');
  t.status='executing';t.receipts=[];p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(t));
  let saved=s;
  if(plan){try{sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(plan.state,s.revision+1)]);SpreadsheetApp.flush();saved=hmReadSheetState_(sheet);if(saved.revision!==s.revision+1||hmCalendarDigest_(saved.state)!==hmCalendarDigest_(plan.state))throw Error('Écriture non confirmée.');t.receipts.push({index:-1,status:'confirmed',message:t.internalCount+' opération(s) internes enregistrées.'});try{hmBrainRecord_(s,saved);}catch(_){}}
  catch(e){t.status='uncertain';t.receipts.push({index:-1,status:'unknown',message:'Sauvegarde interne non confirmée. Aucun effet externe lancé. Recharge et vérifie avant toute nouvelle demande.'});p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(t));hmAutonomySlotsClear_(p,t);return {failed:true,t};}}
  t.savedRevision=saved.revision;p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(t));return {t,saved};
 });
 if(claimed.failed)return {ok:false,partial:true,message:claimed.t.receipts[0].message,receipts:claimed.t.receipts};
 const {t,saved}=claimed;let stop=false,download=null,invitation=null,localStep=null;
 for(const x of t.external){
  const op=a.operations[x.index];
  if(stop){t.receipts.push({index:x.index,status:'not_started',message:hmActionSpec_(op.kind).title+' : non lancé.'});continue;}
  let started=false;
  try{
   hmWithSheetLock_(()=>{const live=JSON.parse(p.getProperty(HMG_AUTONOMY_.key)||'null');if(!live||live.id!==t.id||live.status!=='executing'||!hmAgentAuthorized_()||t.mailDerived&&!hmMailAllowed_()||hmReadSheetState_(hmStateSheet_()).revision!==saved.revision||Date.now()>=t.expires)throw Error('Autorisation, base ou délai modifié.');live.current=x.index;p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(live));});
   started=true;
   const r=x.kind==='mail'?hmMailAction_(op,x.id,x.slot):x.kind==='aux'?hmAutonomyAuxCommit_(op,x.id,x.slot,saved.revision):hmStandingCommit_(op,x.id,x.slot);
   if(!r?.ok)throw Error('Opération non confirmée.');if(r.download)download=r.download;if(r.invitation)invitation=r.invitation;if(r.localStep)localStep=r.localStep;
   t.receipts.push({index:x.index,status:r.localStep?'ready_local':'confirmed',message:String(r.message||hmActionSpec_(op.kind).title+' confirmé.').slice(0,160)});
  }catch(e){stop=true;t.receipts.push({index:x.index,status:started?'unknown':'not_started',message:hmActionSpec_(op.kind).title+(started?' : résultat non confirmé ; vérifie le module avant de réessayer.':' : non lancé (autorisation, base ou délai modifié).')});}
  hmWithSheetLock_(()=>{const live=JSON.parse(p.getProperty(HMG_AUTONOMY_.key)||'null');if(live?.id===t.id&&live.status==='executing'){live.receipts=t.receipts;p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(live));}});
 }
 hmWithSheetLock_(()=>{const live=JSON.parse(p.getProperty(HMG_AUTONOMY_.key)||'null');if(live?.id===t.id&&live.status==='executing'){live.status=stop?'partial':'done';live.receipts=t.receipts;delete live.current;p.setProperty(HMG_AUTONOMY_.key,JSON.stringify(live));hmAutonomySlotsClear_(p,t);}});
 const message=(stop?'Exécution partielle. ':localStep?'Étapes serveur traitées ; dernière étape locale en attente. ':'Plan confirmé. ')+t.receipts.map(x=>x.message).join('\n');
 return {ok:!stop,partial:stop,state:saved.state,revision:saved.revision,message,receipts:t.receipts,...(download?{download}:{}),...(invitation?{invitation}:{}),...(localStep?{localStep}:{})};
}
