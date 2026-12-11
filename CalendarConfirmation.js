/** V127 - server-side calendar preview and one-use confirmation for reorganize_day. */
function hmCalendarNormalizeName_(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();}
function hmCalendarDigest_(x){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(x)));}
function hmCalendarClock_(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function hmCalendarSensitive_(d,e,today,now){
 const s=[];
 if(e.base||/^(base\d+|routine-)/.test(e.id))s.push('routine ou occurrence historique');
 if(!['Mission','Deep Work'].includes(e.type))s.push(String(e.type||'rendez-vous').toLowerCase());
 if((e.items||[]).some(([id])=>d.checks?.[id]||d.deliveryProofs?.[id]))s.push('validation ou preuve existante');
 if((e.items||[]).some(([id])=>d.deliveryDates?.[id]))s.push('livrable daté');
 if(hmTimeClosure_(d,e))s.push('fin anticipée enregistrée : l’ancienne clôture reste historique');
 if(e.date===today&&e.time&&e.time<now)s.push('activité déjà commencée');
 if(!e.time||!e.end||e.end<=e.time)s.push('durée estimée : 30 min');
 if(e.goal||d.calendarLinks?.[e.id]||e.projectId||e.dailyGoal)s.push('liée à un objectif ou à un projet');
 return [...new Set(s)];
}
function hmCalendarAgenda_(d,today,now,horizon=15){
 const items=[];let through='',truncated=false;
 for(let k=0;k<Math.min(21,horizon);k++){const date=hmOrgAdd_(today,k),rows=hmOrgCalendar_(d,date);for(const e of rows){if(items.length>=160){truncated=true;break;}const movable=!e.pilot&&!/^pilot:/.test(e.id);items.push({date,name:String(e.name||'').slice(0,180),time:e.time||'',end:e.end||'',type:e.type,movable,canChangeDay:movable,why:movable?'':'Daily Pilot',sensitive:hmCalendarSensitive_(d,e,today,now).join(', '),goal:!!(e.goal||e.projectId||e.dailyGoal),deliverables:e.items?.length||0,done:e.validatedItems||0});}if(truncated)break;through=date;}
 return {today,now,source:'calendrier serveur',through,truncated,items};
}
function hmCalendarReorgPlan_(state,raw,today,now){
 const a=hmTimeActionDraft_(raw);if(!a||a.kind!=='reorganize_day')throw Error('Plan invalide.');
 if(a.date<today)throw Error('Impossible de réorganiser une journée passée.');
 const d=JSON.parse(JSON.stringify(state)),stored=new Map((d.calendarEvents||[]).map(e=>[e.id,e])),cache=new Map(),rows=date=>{if(!cache.has(date))cache.set(date,hmOrgCalendar_(d,date));return cache.get(date);};
 const base=rows(a.date),moves=[],seen=new Set(),warnings=[],sensitive=[];
 const minute=hmOrgMinute_,interval=e=>{const x=minute(e.time),y=minute(e.busyEnd||e.end);return x===null?null:[x,y!==null&&y>x?y:Math.min(1440,x+30)];},gap=Number(a.breakMinutes);
 for(const p of a.placements){
  const found=base.filter(e=>hmCalendarNormalizeName_(e.name)===hmCalendarNormalizeName_(p.targetName));
  if(found.length!==1)throw Error(found.length?'Nom ambigu : '+p.targetName:'Activité introuvable : '+p.targetName);
  const old=found[0];if(seen.has(old.id)||old.pilot||/^pilot:/.test(old.id)||!old.id||!old.items?.length)throw Error('Activité non déplaçable : '+old.name);seen.add(old.id);
  const x=minute(old.time),y=minute(old.end),start=minute(p.newTime),len=x!==null&&y!==null&&y>x?y-x:30,end=start+len;
  if(start===null||p.newDate<today||p.newDate===today&&p.newTime<now||end>1439||end<=start)throw Error('Créneau passé, invalide ou au-delà de minuit : '+old.name);
  const original=stored.get(old.id),src=original?{...original}:{id:old.id,name:old.name,type:old.type,items:old.items,base:!!old.base||!!d.calendarLinks?.[old.id],domain:old.domain||'other',goal:d.calendarLinks?.[old.id]?'':old.goal||'',priority:old.priority||'normal',...(old.series?{series:old.series}:{}),...(old.projectId?{projectId:old.projectId}:{}),...(old.dailyGoal?{dailyGoal:old.dailyGoal}:{}),...(old.alertAt?{alertAt:old.alertAt}:{}),...(old.alertText?{alertText:old.alertText}:{})};
  const next={...src,date:p.newDate,time:hmCalendarClock_(start),end:hmCalendarClock_(end)};
  delete next.busyEnd;delete next.actualEnd;
  const goal=src.goal||d.calendarLinks?.[old.id]||'';
  if(goal&&old.date!==next.date){next.goalAttributionId=goal;next.goalAttributionDate=src.goalAttributionId===goal&&hmOrgDay_(src.goalAttributionDate)?src.goalAttributionDate:old.date;}
  const reasons=hmCalendarSensitive_(d,old,today,now);
  if(reasons.length&&(old.date!==next.date||old.time!==next.time||old.end!==next.end))sensitive.push(old.name+' : '+reasons.join(', '));
  moves.push({old,next,start,end,reason:p.reason,changed:old.date!==next.date||old.time!==next.time||old.end!==next.end});
 }
 const changed=moves.filter(x=>x.changed);if(!changed.length)throw Error('Le plan ne modifie aucun créneau.');
 const movedIds=new Set(changed.map(x=>x.old.id));
 for(const date of [...new Set(changed.map(x=>x.next.date))]){
  const fixed=rows(date).filter(e=>!movedIds.has(e.id)).map(e=>({e,i:interval(e)})).filter(x=>x.i),placed=changed.filter(x=>x.next.date===date).sort((a,b)=>a.start-b.start);
  for(const p of placed){const clash=fixed.find(x=>x.i[0]<p.end&&p.start<x.i[1]);if(clash){const reason='Chevauchement : '+p.next.name+' / '+clash.e.name+' ('+date+').',e=Error(reason);e.proposalIssue={field:'placements.newTime',reason,code:'SCHEDULE_CONFLICT',date,freeSlots:hmOrgFree_(rows(date),date,today,now,360,1320).slice(0,8)};throw e;}if(gap&&fixed.some(x=>p.start>=x.i[1]&&p.start-x.i[1]<gap||x.i[0]>=p.end&&x.i[0]-p.end<gap))warnings.push('Pause inférieure à '+gap+' min autour de '+p.next.name);}
  for(let i=1;i<placed.length;i++){if(placed[i].start<placed[i-1].end){const reason='Chevauchement : '+placed[i-1].next.name+' / '+placed[i].next.name,e=Error(reason);e.proposalIssue={field:'placements.newTime',reason,code:'SCHEDULE_CONFLICT',date,freeSlots:hmOrgFree_(rows(date),date,today,now,360,1320).slice(0,8)};throw e;}if(gap&&placed[i].start-placed[i-1].end<gap)warnings.push('Pause inférieure à '+gap+' min entre '+placed[i-1].next.name+' et '+placed[i].next.name);}
 }
 const byId=new Map(changed.map(x=>[x.old.id,x.next]));
 d.calendarEvents=(d.calendarEvents||[]).map(e=>byId.get(e.id)||e);
 for(const x of changed)if(!stored.has(x.old.id))d.calendarEvents.push(x.next);
 const deferred=changed.filter(x=>x.old.date!==x.next.date),dayRows=hmOrgCalendar_(d,a.date),free=hmOrgFree_(dayRows,a.date,today,now,360,1320);
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),fmt=e=>e.name+' · '+e.date+' · '+(e.time||'sans heure')+(e.end?' – '+e.end:'');
 const before=card('Avant','Planning enregistré',changed.map(x=>fmt(x.old)));
 const after=card('Après','Plan de HUMBLE AI',[...changed.map(x=>fmt(x.next)+(x.reason?' — '+x.reason:'')), 'Pauses demandées : '+gap+' min','Créneaux libres restants le '+a.date+' :',...free.map(x=>x.time+' – '+x.end+' ('+x.minutes+' min)')]);
 const warning=(a.note?a.note+' ':'')+(sensitive.length?'Éléments sensibles : '+sensitive.join(' ; ')+'. ':'')+'Identifiants, livrables et validations conservés. Une clôture anticipée déplacée reste dans l’historique et ne libère plus automatiquement le nouveau créneau. Attribution des objectifs d’origine préservée. Rappels personnalisés conservés.'+(warnings.length?' '+[...new Set(warnings)].join(' ; '):'');
 const summary=changed.length+' activité(s) réorganisée(s)'+(deferred.length?', dont '+deferred.length+' reportée(s)':'');
 return {state:d,action:a,view:{title:'Réorganiser ma journée',before,after,warning,summary,dates:[...new Set([a.date,...changed.map(x=>x.next.date)])]},digest:hmCalendarDigest_(changed.map(x=>[x.old.id,x.old.date,x.old.time,x.old.end,x.next]))};
}
function hmCalendarIssue_(raw,expectedRevision){
 hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');
 return hmWithSheetLock_(()=>{hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement requis.');const snapshot=hmReadSheetState_(hmStateSheet_());if(snapshot.revision!==expectedRevision)throw Error('Le calendrier a changé. Demande une nouvelle proposition.');const now=new Date(),today=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),time=Utilities.formatDate(now,'Europe/Rome','HH:mm'),plan=hmCalendarReorgPlan_(snapshot.state,raw,today,time);hmValidateState_(plan.state);const id=Utilities.getUuid();hmMemberProps_().setProperty('HMG_CALENDAR_PROPOSAL',JSON.stringify({id,uid:hmRequireOwner_().uid,revision:snapshot.revision,actionDigest:hmCalendarDigest_(plan.action),planDigest:plan.digest,expires:Date.now()+300000,status:'pending'}));return {action:plan.action,proposalId:id,calendarView:plan.view,revision:snapshot.revision};});
}
function hmCalendarReorganize_(raw,id){
 hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');
 return hmWithSheetLock_(()=>{hmRequireOwner_();if(!hmAgentAuthorized_())throw Error('Consentement requis.');const props=hmMemberProps_(),key='HMG_CALENDAR_PROPOSAL',r=JSON.parse(props.getProperty(key)||'{}'),a=hmTimeActionDraft_(raw);if(!a||a.kind!=='reorganize_day'||typeof id!=='string'||r.id!==id||r.uid!==hmRequireOwner_().uid||r.status!=='pending'||r.expires<Date.now()||r.actionDigest!==hmCalendarDigest_(a))throw Error('Confirmation absente, expirée ou déjà utilisée.');
 const sheet=hmStateSheet_(),old=hmReadSheetState_(sheet);if(old.revision!==r.revision)return {ok:false,error:'Le calendrier a changé : demande un nouveau plan.'};const now=new Date(),plan=hmCalendarReorgPlan_(old.state,a,Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),Utilities.formatDate(now,'Europe/Rome','HH:mm'));if(plan.digest!==r.planDigest)return {ok:false,error:'Le plan réel a changé : demande un nouveau plan.'};const next=hmValidateState_(plan.state);r.status='executing';props.setProperty(key,JSON.stringify(r));sheet.getRange(2,1,1,HMG_SHEETS_.columns).setValues([hmStateRow_(next,old.revision+1)]);SpreadsheetApp.flush();const saved=hmReadSheetState_(sheet);if(saved.revision!==old.revision+1)throw Error('Résultat non confirmé : recharge l’application.');r.status='done';props.setProperty(key,JSON.stringify(r));try{hmBrainRecord_(old,saved);}catch(_){}return {ok:true,revision:saved.revision,state:saved.state,message:plan.view.summary+' · Enregistrement confirmé.'};});
}
