/** Owner-scoped, revision-bound adapters for the separate private memory and inbox stores. */
function hmAutonomyDownloadKind_(k){return ["generate_report","export_archived_thread","export_meeting_archive","export_cockpit_backup"].includes(k);}
function hmAutonomyLocalTarget_(a){
 if(!['set_deliverable_file','import_skill_source','close_performance_review','set_overview_indicators','send_test_notification'].includes(a.kind))return null;
 const norm=hmCalendarNormalizeName_;
 if(a.kind==='send_test_notification'){
  if(norm(a.deviceLabel)==='cet appareil')return null;const rows=hmPushDevices_().filter(d=>norm(d.label)===norm(a.deviceLabel));if(rows.length!==1)throw Error('Appareil introuvable ou ambigu.');return hmCalendarDigest_(rows[0]);
 }
 const s=hmReadSheetState_(hmStateSheet_()).state;
 if(a.kind==='set_deliverable_file'){
  const pool=a.targetDate?hmOrgCalendar_(s,a.targetDate):s.calendarEvents,rows=pool.filter(e=>!s.deletedMissionIds.includes(e.id)&&norm(e.name)===norm(a.targetName)&&(!a.targetDate||e.date===a.targetDate));if(rows.length!==1)throw Error('Mission introuvable ou ambiguë : précise sa date.');
  const e=rows[0],items=e.items.filter(x=>norm(x[1])===norm(a.itemLabel));if(items.length!==1||!a.targetDate&&(e.base||e.pilot||/^(base\d+|routine-|pilot:)/.test(e.id)))throw Error('Livrable introuvable ou ambigu : précise son occurrence.');
  const id=items[0][0],proof=s.deliveryProofs?.[id]||{};if((proof.note||'').length>2000||(proof.url||'').length>2048)throw Error('Preuve existante trop longue pour une carte complète.');
  return hmCalendarDigest_([e.id,e.date,e.items,id,s.checks?.[id]??null,s.deliveryDates?.[id]||'',proof]);
 }
 if(a.kind==='import_skill_source'){
  const rows=(s.skills||[]).filter(x=>norm(x.name)===norm(a.skillName));if(rows.length!==1)throw Error('Skill introuvable ou ambigu.');const x=rows[0];if(['organization_master_v1','meeting_intelligence_v1'].includes(x.id)||x.sources.length>=20||x.sources.some(y=>norm(y.name)===norm(a.sourceName)))throw Error('Skill protégé, source en doublon ou limite atteinte.');return hmCalendarDigest_(x);
 }
 if(a.kind==='close_performance_review'){
  const r=hmCascadeRange(a.scope,a.date),today=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'),key=[{D:5,W:13,M:14,Y:15}[a.scope],r.start,r.end,a.domain].join('|');if(r.end>=today||s.reportSnapshots?.[key])throw Error('Le bilan doit être ouvert et porter sur une période terminée.');return hmCalendarDigest_([key,s.reviews?.[key]||{}]);
 }
 const rows=(s.okrCascade||[]).map(x=>[x.id,x.name]);if(a.selection==='selected'){const ids=a.metricNames.map(name=>{const found=rows.filter(x=>norm(x[1])===norm(name));if(found.length!==1)throw Error('Indicateur introuvable ou ambigu : '+name);return found[0][0];});if(new Set(ids).size!==ids.length)throw Error('Indicateurs en doublon.');}return hmCalendarDigest_(rows);
}
function hmAutonomyAuxPlan_(raw,currentThreadId,seed){
 let a=hmAgentDraft_(raw);if(!a)throw Error('Contrat invalide.');
 const title=hmActionSpec_(a.kind).title,card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),norm=hmCalendarNormalizeName_;
 let payload,view,signature;
 if(hmAutonomyClientKind_(a.kind)){
  payload={localStep:a};signature=hmCalendarDigest_([payload,hmAutonomyLocalTarget_(a)]);view={title,before:null,after:card('Étape locale à vérifier',title,['Dernière étape du plan, préparée et contrôlée dans ce navigateur.']),warning:'La carte locale détaillée complète cet aperçu. Si la cible ou le contenu change après les étapes précédentes, cette dernière étape est arrêtée. Aucune exécution par le modèle.',summary:title};
 }else if(a.kind==='invite_user'){
  const email=hmEmail_(a.email);if(!email||email===hmOwnerEmail_()||hmRegistry_(email)||hmMemberList_().some(x=>hmEmail_(x.email)===email)||hmMemberList_().length>=20)throw Error('Adresse déjà liée, invitation existante ou limite de comptes atteinte. Utilise la gestion des accès.');
  payload={inviteEmail:email};signature=hmCalendarDigest_(payload);view={title,before:card('Avant',email,['Aucun compte enregistré pour cette adresse']),after:card('Après','Invitation à un espace personnel séparé',[email,'Lien personnel valable 7 jours','Envoi par email si le quota le permet']),warning:'Crée un accès pour cette adresse exacte. Le lien privé reste dans le panneau Compte ; la remise email n’est pas garantie.',summary:title+' · '+email};
 }else if(a.kind==='generate_report'){
  const today=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'),period=hmReportPeriod_(a,today);a=hmReportDraft_({kind:'generate_report',period:'custom',from:period.from,to:period.to,focus:a.focus});payload={report:a};signature=hmCalendarDigest_(payload);
  view={title,before:card('Période',period.from+' → '+period.to,[a.focus?'Filtre : '+a.focus:'Toutes les activités']),after:card('Après','PDF à télécharger',['Chiffres de la base après les opérations internes confirmées','Analyse IA si autorisée et budget disponible','Durées planifiées, pas temps réellement travaillé']),warning:'Aucun envoi email. Le fichier est préparé après confirmation.',summary:title+' · '+period.from+' → '+period.to};
 }else if(a.kind==='export_cockpit_backup'){
  payload={backup:true};signature=hmCalendarDigest_(payload);view={title,before:null,after:card('Après','Sauvegarde JSON',['Données du cockpit après les opérations internes confirmées','Archives privées séparées non incluses']),warning:'Fichier privé local ; aucune transmission au modèle ni envoi externe.',summary:title};
 }else if(a.kind==='remove_notification_device'){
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
  }else if(['delete_archived_thread','delete_meeting_archive','export_archived_thread','export_meeting_archive'].includes(a.kind)){
   const found=rows.filter(x=>x.kind==='thread'&&norm(x.title)===norm(a.title));if(found.length!==1)throw Error('Archive absente ou ambiguë : précise son titre.');
   const x=found[0],meeting=x.skillId===HMG_MEETING_.id;
   if(!currentThreadId||x.id===currentThreadId)throw Error('Ouvre une autre conversation avant de supprimer cette archive.');
   const exporting=a.kind.startsWith('export_');if(meeting!==['delete_meeting_archive','export_meeting_archive'].includes(a.kind))throw Error('Le type d’archive ne correspond pas à la demande.');
   payload=exporting?{exportArchive:true,meeting,id:x.id,rev:x.rev}:{op:meeting?'agentDeleteMeeting':'agentDelete',arg:{id:x.id,rev:x.rev,...(meeting?{}:{kind:'thread'})}};
   signature=hmCalendarDigest_([payload,x.title,x.skillId||'',x.updated,hmMemoryCount_(x)]);
   view={title,before:card('Avant',x.title,[hmMemoryCount_(x)+' message(s)','Dernière modification : '+String(x.updated||'').slice(0,10)]),after:card('Après',exporting?'Export texte':'Archive supprimée',[x.title,exporting?(meeting?'Messages et transcription originale':'Messages de la conversation'):(meeting?'Transcription et analyse associées supprimées':'Conversation retirée')]),warning:exporting?'Téléchargement local uniquement ; aucune suppression.':'Suppression irréversible. Les autres archives, notes et missions sont conservées.',summary:title};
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
function hmAutonomyAuxCommit_(op,id,slot,expectedRevision){
 const p=hmWithSheetLock_(()=>{const owner=hmRequireOwner_(),props=hmMemberProps_(),r=JSON.parse(props.getProperty(slot)||'null');if(!hmAgentAuthorized_()||!r||r.id!==id||r.uid!==owner.uid)throw Error('Confirmation absente.');const plan=hmAutonomyAuxCheck_(op,r);r.status='executing';props.setProperty(slot,JSON.stringify(r));return plan;});
 if(p.payload.localStep)return {ok:true,message:"Étape locale autorisée par la carte ; exécution à confirmer par le résultat du navigateur.",localStep:p.payload.localStep};
 if(p.payload.inviteEmail){const r=hmInviteSend_(p.payload.inviteEmail,true);if(!r?.ok||typeof r.link!=="string")throw Error("Invitation non confirmée.");return {ok:true,message:r.sent?"Invitation créée, email envoyé ; remise non garantie.":"Invitation créée, email non envoyé ; lien privé dans Compte.",invitation:{sent:r.sent===true,link:r.link,expires:r.expires}};}
 if(p.payload.report){const r=hmReportBuild_(p.payload.report,new Date(),expectedRevision);return {ok:true,message:"PDF préparé"+(r.withAnalysis?" avec analyse.":" (chiffres uniquement)."),download:{kind:"pdf",name:r.name,base64:Utilities.base64Encode(r.blob.getBytes())}};}
 if(p.payload.backup)return {ok:true,message:"Sauvegarde JSON prête pour le téléchargement local.",download:{kind:"backup"}};
 if(p.payload.exportArchive){const x=p.payload,r=hmMemory_(x.meeting?"agentExportMeeting":"get",{id:x.id,rev:x.rev},hmRequireOwner_().email);if(!r?.ok||r.record?.rev!==x.rev||!Array.isArray(r.record.messages)||(r.record.skillId===HMG_MEETING_.id)!==x.meeting||x.meeting&&(typeof r.source!=="string"||!r.source.trim()))throw Error("Archive modifiée ou transcription originale absente.");const body=r.record.messages.map(m=>(m.role==="user"?"Moi":"HUMBLE AI")+" : "+m.content).join("\n\n")+(x.meeting?"\n\n--- TRANSCRIPTION ORIGINALE ---\n"+r.source:"");if(Utilities.newBlob(body).getBytes().length>2000000)throw Error("Export trop volumineux : utilise le parcours dédié.");return {ok:true,message:"Archive préparée pour téléchargement.",download:{kind:"text",name:x.meeting?"humble-ai-reunion.txt":"humble-ai-archive.txt",text:body}};}
 const result=p.payload.op?hmMemory_(p.payload.op,p.payload.arg,hmRequireOwner_().email):p.payload.deviceId?hmPushRemove_(p.payload.deviceId,p.payload.fingerprint):hmInboxAction_('agentRead',p.payload);
 if(!result?.ok)throw Error('Action auxiliaire non confirmée.');
 return {ok:true,message:p.view.summary+' · confirmé.'};
}
