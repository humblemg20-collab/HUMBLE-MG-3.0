/** The same owner-confirmed status contract covers explicit/legacy missions and Daily Pilot occurrences. */
function hmPilotStatusKind_(kind){return kind==='complete_pilot_action'||kind==='reopen_pilot_action';}
function hmMissionStatusDraft_(raw){return hmPilotStatusKind_(raw?.kind)?hmPilotAgentDraft_(raw):hmMissionCheckDraft_(raw);}
function hmPilotCheckCompute_(state,raw,today){
 const a=hmPilotAgentDraft_(raw);if(!a||!hmPilotStatusKind_(a.kind)||!hmOrgDay_(today))throw Error('Proposition de validation quotidienne invalide.');
 if(a.date>today)throw Error('L’occurrence est prévue le '+a.date+', après la date actuelle du serveur (Europe/Rome : '+today+').');
 const d=JSON.parse(JSON.stringify(state)),norm=hmCalendarNormalizeName_,projects=(d.dailyPilot?.projects||[]).filter(p=>norm(p.name)===norm(a.projectName));if(projects.length!==1)throw Error(projects.length?'Plusieurs projets correspondent. Précise le projet.':'Projet Daily Pilot introuvable.');
 const matches=hmPilotScheduleRows(d,a.date).filter(r=>r.project.id===projects[0].id&&norm(r.action.label)===norm(a.actionLabel));
 if(matches.length!==1)throw Error(matches.length?'Plusieurs actions correspondent à cette date. Précise l’action.':'Occurrence Daily Pilot introuvable à cette date.');
 const r=matches[0];if(!r.action.source||r.action.historical)throw Error('Occurrence historique protégée. Vérifie son action d’origine.');
 const log=d.dailyPilot.logs?.[a.date]?.[r.action.id];if(log&&(log.project!==r.project.id||log.label!==r.action.label))throw Error('Journal incompatible : vérification manuelle nécessaire.');
 if((d.deletedMissionIds||[]).includes(r.key)||(d.calendarEvents||[]).some(e=>e.id===r.key||e.items?.some(i=>i[0]===r.key)))throw Error('Identifiant d’occurrence ambigu ou supprimé.');
 const complete=a.kind==='complete_pilot_action',checked=d.checks?.[r.key]===true,proof=!!d.deliveryProofs?.[r.key],validatedAt=d.deliveryDates?.[r.key]||'',already=r.done===complete&&checked===complete;
 const action={...a,projectName:r.project.name,actionLabel:r.action.label},nextLog={done:complete,label:r.action.label,project:r.project.id,time:r.action.time||'',end:r.action.end||''};
 const describe=(heading,done,box)=>({heading,name:r.action.label,lines:[{text:r.project.name+' · '+a.date},{text:(r.action.time||'Sans horaire')+(r.action.end?' – '+r.action.end:'')},{text:'Livrable : '+r.action.label+' · '+(box?'validé':'à faire')},{text:'Journal quotidien : '+(done?'validé':'non validé')},...(proof?[{text:'Preuve conservée'}]:[])]}),summary=(complete?'Valider':'Rouvrir')+' · '+r.project.name+' · '+r.action.label+' · '+a.date;
 return {action,state:d,changes:already?[]:[{id:r.key,label:r.action.label}],complete,already,pilot:{key:r.key,actionId:r.action.id,date:a.date,nextLog},view:{title:summary,before:describe('Avant',r.done,checked),after:describe('Après',complete,complete),dates:[a.date],summary,warning:'Le livrable implicite et le journal quotidien seront synchronisés dans une seule écriture. Les preuves restent conservées.'},digest:hmCalendarDigest_({action,today,key:r.key,log:log||null,checked,validatedAt,proof,done:r.done,nextLog})};
}
/** Owner-confirmed mission status mutation, independent of the browser's page-load date. */
function hmMissionCheckCompute_(state,raw,today){
 if(hmPilotStatusKind_(raw?.kind))return hmPilotCheckCompute_(state,raw,today);
 const a=hmMissionCheckDraft_(raw);if(!a)throw Error('Proposition de validation invalide.');
 if(!hmOrgDay_(today))throw Error('Date serveur indisponible.');
 const d=JSON.parse(JSON.stringify(state)),norm=hmCalendarNormalizeName_,deleted=new Set(d.deletedMissionIds||[]);
 const pool=a.targetDate?hmOrgCalendar_(d,a.targetDate):(d.calendarEvents||[]),found=pool.filter(e=>e&&e.id&&!e.pilot&&!deleted.has(e.id)&&norm(e.name)===norm(a.targetName)&&(!a.targetDate||e.date===a.targetDate));
 if(found.length!==1)throw Error(found.length?'Plusieurs occurrences correspondent. Précise la date exacte.':'Mission introuvable. Précise son intitulé et sa date.');
 const e=found[0],complete=['complete_mission','complete_mission_item'].includes(a.kind);
 if(!e.date||!hmOrgDay_(e.date))throw Error('Cette mission n’a pas de date. Programme-la ou valide-la dans son module.');
 if(complete&&e.date>today)throw Error('La mission est prévue le '+e.date+', après la date actuelle du serveur (Europe/Rome : '+today+'). Choisis l’occurrence effectivement réalisée.');
 if(e.pilot||e.id.startsWith('pilot:')||!Array.isArray(e.items)||!e.items.length||e.items.some(i=>!Array.isArray(i)||typeof i[0]!=='string'||!i[0]||typeof i[1]!=='string'||i[0].startsWith('pilot:')))throw Error('Mission protégée ou Daily Pilot : utilise son module d’origine.');
 const ids=e.items.map(i=>i[0]);if(new Set(ids).size!==ids.length||(d.calendarEvents||[]).some(other=>other.id!==e.id&&!deleted.has(other.id)&&other.items?.some(i=>ids.includes(i[0]))))throw Error('Identifiants de livrables ambigus. Vérifie la mission.');
 const all=e.items.map(([id,label])=>({id,label,done:d.checks?.[id]===true,validatedAt:d.deliveryDates?.[id]||'',proof:!!d.deliveryProofs?.[id]})),selected=a.itemLabel?all.filter(x=>norm(x.label)===norm(a.itemLabel)):all;
 if(a.itemLabel&&selected.length!==1)throw Error(selected.length?'Plusieurs livrables portent ce nom. Précise le livrable.':'Livrable introuvable dans cette mission.');
 const changes=selected.filter(x=>x.done!==complete),changed=new Set(changes.map(x=>x.id)),next=all.map(x=>({...x,done:changed.has(x.id)?complete:x.done}));
 const count=xs=>xs.filter(x=>x.done).length+'/'+xs.length+' livrable(s) validé(s)',describe=(heading,rows)=>({heading,name:e.name,lines:[{text:e.date+' · '+count(rows)},...rows.map(x=>({text:(x.done?'Validé : ':'À faire : ')+x.label+(x.proof?' · preuve conservée':'')}))]});
 const action={...a,targetName:e.name,targetDate:e.date},summary=(complete?'Valider':'Rouvrir')+' · '+e.name+' · '+e.date+' · '+changes.length+' livrable(s) concerné(s)',view={title:summary,before:describe('Avant',all),after:describe('Après',next),dates:[e.date],warning:complete?'Validation déclarative de la réalisation que tu confirmes.':'Seuls les statuts sélectionnés et leurs dates de validation changent ; les preuves sont conservées.',summary};
 return {action,state:d,changes,complete,view,already:!changes.length,digest:hmCalendarDigest_({action,today,id:e.id,all,changed:[...changed]})};
}
function hmMissionCheckIssue_(raw,expectedRevision){
 hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');
 return hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');const snap=hmReadSheetState_(hmStateSheet_());if(snap.revision!==expectedRevision)throw Error('Le calendrier a changé. Demande une nouvelle proposition.');const today=Utilities.formatDate(new Date(),'Europe/Rome','yyyy-MM-dd'),plan=hmMissionCheckCompute_(snap.state,raw,today);
 if(plan.already)return {already:true,answer:(plan.action.targetName||plan.action.actionLabel)+' ('+(plan.action.targetDate||plan.action.date)+') : '+(plan.complete?'déjà validé pour tous les livrables sélectionnés.':'déjà non validé pour tous les livrables sélectionnés.')+' Aucune modification nécessaire.',action:null,revision:snap.revision};
 const id=Utilities.getUuid();hmMemberProps_().setProperty('HMG_MISSION_CHECK_PROPOSAL',JSON.stringify({id,uid:owner.uid,revision:snap.revision,actionDigest:hmCalendarDigest_(plan.action),planDigest:plan.digest,expires:Date.now()+300000,status:'pending'}));
 return {action:plan.action,proposalId:id,missionView:plan.view,revision:snap.revision};});
}
function hmMissionCheckCommit_(raw,id){
 hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');
 return hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');const p=hmMemberProps_(),key='HMG_MISSION_CHECK_PROPOSAL',r=JSON.parse(p.getProperty(key)||'{}'),a=hmMissionStatusDraft_(raw);
 if(!a||typeof id!=='string'||r.id!==id||r.uid!==owner.uid||r.status!=='pending'||r.expires<Date.now()||r.actionDigest!==hmCalendarDigest_(a))throw Error('Confirmation absente, expirée ou déjà utilisée.');
 const sheet=hmStateSheet_(),old=hmReadSheetState_(sheet);if(old.revision!==r.revision)throw Error('Le calendrier a changé. Demande une nouvelle proposition.');
 const now=new Date(),today=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),plan=hmMissionCheckCompute_(old.state,a,today);if(plan.already||plan.digest!==r.planDigest)throw Error('La date ou les livrables ont changé. Demande une nouvelle proposition.');
 const next=plan.state;next.checks=next.checks||{};next.deliveryDates=next.deliveryDates||{};for(const x of plan.changes){next.checks[x.id]=plan.complete;if(plan.complete)next.deliveryDates[x.id]=next.deliveryDates[x.id]||now.toISOString();else{delete next.deliveryDates[x.id];for(const closure of Object.values(next.timeClosures||{}))if(!closure.revoked&&closure.itemIds?.includes(x.id))closure.revoked=true;}}
 if(plan.pilot){const {date,actionId,nextLog}=plan.pilot,logs=next.dailyPilot.logs||(next.dailyPilot.logs={}),day=logs[date]||(logs[date]={});day[actionId]=nextLog;}
 const valid=hmValidateState_(next);r.status='executing';p.setProperty(key,JSON.stringify(r));sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(valid,old.revision+1)]);SpreadsheetApp.flush();const saved=hmReadSheetState_(sheet);
 if(saved.revision!==old.revision+1||plan.changes.some(x=>saved.state.checks?.[x.id]!==plan.complete)||plan.pilot&&saved.state.dailyPilot?.logs?.[plan.pilot.date]?.[plan.pilot.actionId]?.done!==plan.complete)throw Error('Enregistrement non confirmé. Recharge avant toute nouvelle tentative.');
 r.status='done';p.setProperty(key,JSON.stringify(r));try{hmBrainRecord_(old,saved);}catch(_){}return {ok:true,state:saved.state,revision:saved.revision,message:plan.changes.length+' livrable(s) '+(plan.complete?'validé(s)':'rouvert(s)')+' : '+(a.targetName||a.actionLabel)+' · '+(a.targetDate||a.date)+'. Enregistrement confirmé.'};});
}
