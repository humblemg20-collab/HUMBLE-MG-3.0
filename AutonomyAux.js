/** Owner-scoped, revision-bound adapters for the separate private memory and inbox stores. */
function hmAutonomyAuxPlan_(raw,currentThreadId,seed){
 const a=hmAgentDraft_(raw);if(!a)throw Error('Contrat invalide.');
 const title=hmActionSpec_(a.kind).title,card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),norm=hmCalendarNormalizeName_;
 let payload,view,signature;
 if(a.kind==='remove_notification_device'){
  const found=hmPushDevices_().filter(d=>norm(d.label)===norm(a.deviceLabel));if(found.length!==1)throw Error('Appareil absent ou ambigu. Précise son libellé exact.');const d=found[0],fingerprint=hmCalendarDigest_(d);payload={deviceId:d.id,fingerprint,kind:a.kind};signature=hmCalendarDigest_(payload);
  view={title,before:card('Avant',d.label,['Enregistré : '+d.createdAt]),after:card('Après','Abonnement retiré',[d.label]),warning:'Cet appareil ne recevra plus de rappels HUMBLE. Le navigateur peut conserver son abonnement local jusqu’au retrait manuel.',summary:title+' · '+d.label};
 }else if(['read_notification','read_all_notifications'].includes(a.kind)){
  const all=a.kind==='read_all_notifications',rows=hmInboxRead_().filter(r=>!r.read).filter(r=>all||norm(r.title)===norm(a.title)&&(!a.date||Utilities.formatDate(new Date(r.at),'Europe/Rome','yyyy-MM-dd')===a.date));
  if(!rows.length||!all&&rows.length!==1||rows.length>40)throw Error('Notification absente ou ambiguë : précise son titre et sa date.');
  const ids=rows.map(r=>r.id).sort();payload={ids,all};signature=hmCalendarDigest_(rows.map(r=>[r.id,r.title,r.at]).sort((a,b)=>a[0].localeCompare(b[0])));
  view={title,before:card('Avant',rows.length+' notification(s) non lue(s)',rows.map(r=>Utilities.formatDate(new Date(r.at),'Europe/Rome','yyyy-MM-dd')+' · '+r.title)),after:card('Après','Marquées comme lues',['Historique conservé']),warning:'Seules les notifications affichées seront marquées comme lues.',summary:title};
 }else{
  const rows=hmMemoryRows_(false).rows,notes=rows.filter(r=>r.kind==='note');
  if(a.kind==='save_memory_note'){
   if(notes.length>=HMG_MEMORY_.maxNotes||notes.some(x=>x.content===a.content))throw Error('Note déjà présente ou limite de mémoire atteinte.');
   payload={op:'agentAddNote',arg:{id:seed,content:a.content}};signature=hmCalendarDigest_(payload);
   view={title,before:null,after:card('Après','Mémoire privée',[a.content]),warning:'La note pourra être utilisée dans les conversations selon les autorisations existantes.',summary:title};
  }else if(a.kind==='delete_memory_note'){
   const found=notes.filter(x=>x.content===a.content);if(found.length!==1)throw Error('Note exacte absente ou ambiguë.');
   const x=found[0];payload={op:'agentDelete',arg:{id:x.id,rev:x.rev,kind:'note'}};signature=hmCalendarDigest_([payload,x.content]);
   view={title,before:card('Avant','Note',[x.content]),after:card('Après','Note supprimée',['Les copies présentes dans les conversations restent intactes.']),warning:'Suppression irréversible de cette note.',summary:title};
  }else if(['delete_archived_thread','delete_meeting_archive'].includes(a.kind)){
   const found=rows.filter(x=>x.kind==='thread'&&norm(x.title)===norm(a.title));if(found.length!==1)throw Error('Archive absente ou ambiguë : précise son titre.');
   const x=found[0],meeting=x.skillId===HMG_MEETING_.id;
   if(!currentThreadId||x.id===currentThreadId)throw Error('Ouvre une autre conversation avant de supprimer cette archive.');
   if(meeting!==(a.kind==='delete_meeting_archive'))throw Error('Le type d’archive ne correspond pas à la demande.');
   payload={op:meeting?'agentDeleteMeeting':'agentDelete',arg:{id:x.id,rev:x.rev,...(meeting?{}:{kind:'thread'})}};
   signature=hmCalendarDigest_([payload,x.title,x.skillId||'',x.updated,hmMemoryCount_(x)]);
   view={title,before:card('Avant',x.title,[hmMemoryCount_(x)+' message(s)','Dernière modification : '+String(x.updated||'').slice(0,10)]),after:card('Après','Archive supprimée',[x.title,meeting?'Transcription et analyse associées supprimées':'Conversation retirée']),warning:'Suppression irréversible. Les autres archives, notes et missions sont conservées.',summary:title};
  }else throw Error('Contrat auxiliaire inconnu.');
 }
 return {action:a,payload,signature,view};
}
function hmAutonomyAuxIssue_(a,slot,currentThreadId){
 return hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement requis.');
  const id=Utilities.getUuid(),p=hmAutonomyAuxPlan_(a,currentThreadId,id);
  hmMemberProps_().setProperty(slot,JSON.stringify({id,uid:owner.uid,actionDigest:hmCalendarDigest_(p.action),signature:p.signature,currentThreadId:currentThreadId||null,status:'pending',expires:Date.now()+300000}));
  return {action:p.action,proposalId:id,view:p.view};
 });
}
function hmAutonomyAuxCheck_(op,r){
 if(!r||r.status!=='pending'||r.expires<Date.now()||r.actionDigest!==hmCalendarDigest_(op))throw Error('Confirmation mémoire ou notification périmée.');
 const p=hmAutonomyAuxPlan_(op,r.currentThreadId,r.id);if(p.signature!==r.signature)throw Error('La mémoire ou les notifications ont changé.');return p;
}
function hmAutonomyAuxCommit_(op,id,slot){
 const p=hmWithSheetLock_(()=>{const owner=hmRequireOwner_(),props=hmMemberProps_(),r=JSON.parse(props.getProperty(slot)||'null');if(!hmAgentAuthorized_()||!r||r.id!==id||r.uid!==owner.uid)throw Error('Confirmation absente.');const plan=hmAutonomyAuxCheck_(op,r);r.status='executing';props.setProperty(slot,JSON.stringify(r));return plan;});
 const result=p.payload.op?hmMemory_(p.payload.op,p.payload.arg,hmRequireOwner_().email):p.payload.deviceId?hmPushRemove_(p.payload.deviceId,p.payload.fingerprint):hmInboxAction_('agentRead',p.payload);
 if(!result?.ok)throw Error('Action auxiliaire non confirmée.');
 return {ok:true,message:p.view.summary+' · confirmé.'};
}
