function hmAutonomyBusyInterval_(e){const a=hmOrgMinute_(e.time),b=hmOrgMinute_(e.busyEnd||e.end);return a===null?null:{a,b:b!==null&&b>a?b:Math.min(1440,a+30)};}

function hmAutonomyAdminStep_(state,raw,today,clock){
 const routes=[["Vue d’ensemble"],["Vision et objectifs"],["Calendrier"],["Missions"],["Livrables"],["Bilans journaliers"],["Paramètres"],["Daily Routine"],["Cockpit financier"],["Revenus et dépenses"],["Budgets"],["Créances et dettes"],["Épargne et patrimoine"],["Bilans hebdomadaires"],["Bilans mensuels"],["Bilans annuels"]];
 const a=hmAdminDraft_(raw);if(!a)throw Error('Proposition invalide.');
 const kind=a.kind,prefs=state.settings,defaults={name:'',home:0,period:'today',domain:'all'},norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase(),card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),title=hmActionSpec_(kind).title;
 let before=null,after=null,warning=null,signatureData=[],apply;
 if(['set_display_name','clear_display_name','set_home_page','reset_display_preferences'].includes(kind)){
  const next={...prefs};
  if(kind==='set_display_name')next.name=a.name;else if(kind==='clear_display_name')next.name='';
  else if(kind==='set_home_page'){const found=routes.map((r,i)=>({name:r[0],i})).filter(r=>norm(r.name)===norm(a.page));if(found.length!==1)throw Error('Page inconnue. Utilise son intitulé exact dans le menu.');next.home=found[0].i;}
  else Object.assign(next,defaults);
  if(JSON.stringify(next)===JSON.stringify(prefs))throw Error('Aucun changement.');
  const describe=p=>['Nom : '+(p.name||'Espace personnel'),'Accueil : '+(routes[p.home]?.[0]||routes[0][0]),'Période : '+p.period,'Domaine : '+p.domain];
  before=card('Avant','Préférences',describe(prefs));after=card('Après','Préférences',describe(next));warning='Seules les préférences d’affichage changent. La page d’accueil s’applique à la prochaine ouverture. Les données restent intactes.';signatureData=[prefs,next];
  apply=()=>{state.settings=next;};
 }else if(kind==='set_legacy_routine_enabled'){
  const found=(hmOwnerLegacy_().routine||[]).filter(([id,name])=>norm(name)===norm(a.routineName));if(found.length!==1)throw Error(found.length?'Routine ambiguë.':'Routine historique introuvable. Pour une action Daily Routine, utilise son module.');
  const [id,name]=found[0],rules=state.routineRules?.[id]||[],n=today,r=rules.filter(x=>x.from<=n).sort((a,b)=>b.from.localeCompare(a.from))[0]||{enabled:true,time:'',end:''};
  if(r.enabled===a.enabled)throw Error('Routine déjà dans cet état.');
  if(a.enabled&&r.time)throw Error('Réactivation d’une routine avec horaire : vérification manuelle des conflits requise.');
  if(state.checks[n+'-'+id]||state.deliveryDates?.[n+'-'+id]||state.deliveryProofs?.[n+'-'+id])throw Error('Occurrence du jour protégée. Modifie cette règle manuellement.');
  const next=[...rules.filter(x=>x.from!==n),{from:n,enabled:a.enabled,time:r.time||'',end:r.end||''}];
  before=card('Avant',name,[r.enabled?'Active':'Inactive',r.time||'Sans horaire']);after=card('Après',name,[a.enabled?'Active':'Inactive','À partir du '+n,'Horaire conservé : '+(r.time||'Sans horaire')]);
  warning='Les dates passées et les preuves restent intactes. Les règles futures déjà programmées restent prioritaires à leur date.';signatureData=[id,rules,next];apply=()=>{state.routineRules=state.routineRules||{};state.routineRules[id]=next;};
 }else if(kind==='set_legacy_routine_rule'){
  if(a.from<today)throw Error('La date de prise d’effet doit être actuelle ou future.');
  const found=(hmOwnerLegacy_().routine||[]).filter(([id,name])=>norm(name)===norm(a.routineName));if(found.length!==1)throw Error('Routine historique introuvable ou ambiguë.');
  const [id,name]=found[0],rules=state.routineRules?.[id]||[],current=rules.filter(x=>x.from<=a.from).sort((a,b)=>b.from.localeCompare(a.from))[0]||{enabled:true,time:'',end:''},next={from:a.from,enabled:a.enabled,time:a.scheduleMode==='keep'?current.time||'':a.time,end:a.scheduleMode==='keep'?current.end||'':a.end},later=rules.filter(x=>x.from>a.from).sort((a,b)=>a.from.localeCompare(b.from))[0],updated=[...rules.filter(x=>x.from!==a.from),next].sort((a,b)=>a.from.localeCompare(b.from));
  if(next.enabled===current.enabled&&next.time===(current.time||'')&&next.end===(current.end||''))throw Error('Aucun changement.');
  if(updated.length>10000)throw Error('Limite de règles atteinte.');
  const day=d=>/^\d{4}-\d{2}-\d{2}$/.test(d),affected=d=>d>=a.from&&(!later||d<later.from),prot=k=>state.checks[k]||state.deliveryDates?.[k]||state.deliveryProofs?.[k];
  for(const k of new Set([...Object.keys(state.checks||{}),...Object.keys(state.deliveryDates||{}),...Object.keys(state.deliveryProofs||{})]))if(k.endsWith('-'+id)&&day(k.slice(0,10))&&affected(k.slice(0,10))&&prot(k))throw Error('Occurrence protégée le '+k.slice(0,10)+'.');
  const add=(d,i)=>new Date(Date.parse(d+'T12:00:00Z')+i*86400000).toISOString().slice(0,10),last=later&&later.from<=add(a.from,367)?add(later.from,-1):add(a.from,366),minute=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||'')?Number(t.slice(0,2))*60+Number(t.slice(3)):null,interval=e=>{const x=minute(e.time),y=minute(e.busyEnd||e.end);return x===null?null:[x,y!==null&&y>x?y:Math.min(1440,x+30)];};
  if(next.enabled&&next.time){if(a.from===today&&next.time<clock)throw Error('Horaire déjà passé aujourd’hui.');const i=interval(next);for(let d=a.from;d<=last;d=add(d,1)){const eid='routine-'+d+'-'+id;if(state.deletedMissionIds.includes(eid)||state.calendarEvents.some(e=>e.id===eid))continue;const rows=hmOrgCalendar_(state,d);const hit=rows.find(e=>{const j=interval(e);return e.id!==eid&&j&&i[0]<j[1]&&j[0]<i[1];});if(hit)throw Error('Créneau occupé le '+d+' : '+hit.name);}}
  const lines=r=>[r.enabled?'Active':'Inactive',r.time?(r.time+' – '+(r.end||'fin estimée')):'Sans horaire'];
  before=card('Avant',name,[a.from,...lines(current)]);after=card('Après',name,['À partir du '+a.from,...lines(next),later?'Règle suivante conservée : '+later.from:'Sans fin programmée']);warning='Historique, preuves et règles ultérieures conservés. '+(next.enabled&&next.time?'Conflits vérifiés jusqu’au '+last+' (366 jours maximum).':'Aucun nouveau créneau horaire réservé.');signatureData=[id,rules,next];apply=()=>{state.routineRules={...(state.routineRules||{}),[id]:updated};};
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 apply();return {state,view:{title,before,after,dates:[],warning,summary:title+' · '+after.name}};
}

function hmAutonomySkillStep_(state,raw,seed,currentSkillId){
 const a=hmMemorySkillDraft_(raw);if(!a)throw Error('Proposition invalide.');
 const kind=a.kind,rows=Array.isArray(state.skills)?state.skills:[],norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase(),same=(x,y)=>norm(x)===norm(y),find=(xs,name,key,label)=>{const found=xs.filter(x=>same(x[key],name));if(found.length!==1)throw Error(found.length?'Plusieurs '+label+' correspondent. Utilise le panneau manuel.':label+' introuvable.');return found[0];};
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),title=hmActionSpec_(kind).title,uid=()=>{const id='skill-'+seed;if(rows.some(s=>s.id===id||s.sources.some(x=>x.id===id)))throw Error('Identifiant déjà utilisé.');return id;};
 const protectedSkill=s=>['organization_master_v1','meeting_intelligence_v1'].includes(s.id),reservedName=n=>['organisation master','organization master','meeting intelligence','general'].includes(norm(n)),duplicate=(name,id='')=>rows.some(s=>s.id!==id&&same(s.name,name));
 const skillLines=s=>[s.active?'Actif':'Inactif',s.description||'Sans description','Instructions : '+s.instructions,s.sources.length+' source(s)'];
 let before=null,after=null,warning=null,signatureData=[],apply;
 if(['create_custom_skill','update_custom_skill','delete_custom_skill','add_skill_source','import_skill_source','remove_skill_source'].includes(kind)){
  const s=kind==='create_custom_skill'?null:find(rows,a.skillName,'name','Skill personnalisé');if(s&&protectedSkill(s))throw Error('Skill natif protégé.');
  let next;
  if(kind==='create_custom_skill'){
   if(rows.length>=30||reservedName(a.name)||duplicate(a.name))throw Error('Nom réservé, doublon ou limite de 30 Skills.');
   const v={id:'preview-new',name:a.name,description:a.description,instructions:a.instructions,active:a.active,sources:[]};next=[...rows,v];
   after=card('Nouveau Skill',v.name,skillLines(v));signatureData=[v];warning='Les instructions ne modifient pas les règles de sécurité ou les autorisations.';
   apply=()=>{state.skills=[...rows,{...v,id:uid()}];};
  }else if(kind==='update_custom_skill'){
   const v={...s,name:a.name||s.name,description:a.description||s.description,instructions:a.instructions||s.instructions,active:a.activeMode==='keep'?s.active:a.activeMode==='enable'};
   if(reservedName(v.name)||duplicate(v.name,s.id))throw Error('Nom réservé ou doublon.');if(JSON.stringify(v)===JSON.stringify(s))throw Error('Aucun changement.');
   next=rows.map(x=>x.id===s.id?v:x);before=card('Avant',s.name,skillLines(s));after=card('Après',v.name,skillLines(v));warning='Les sources et l’identifiant sont conservés. Les champs non renseignés restent inchangés.';signatureData=[s.id,s.name,s.description,s.instructions,s.active,s.sources.map(x=>[x.id,x.name,x.text.length])];apply=()=>{state.skills=next;};
  }else if(kind==='delete_custom_skill'){
   if(s.id===currentSkillId)throw Error('Ce Skill est utilisé dans la conversation actuelle. Ouvre une autre conversation avant de le supprimer.');
   next=rows.filter(x=>x.id!==s.id);before=card('Avant',s.name,[...skillLines(s),...s.sources.map(x=>x.name+' · '+x.text.length+' caractères')]);after=card('Après','Skill supprimé',[s.name,s.sources.length+' source(s) supprimée(s)','Conversations archivées conservées']);warning='Suppression du Skill et de toutes ses sources ; les archives restent.';apply=()=>{state.skills=next;};
  }else if(kind==='add_skill_source'){
   if(s.sources.length>=20||s.sources.some(x=>same(x.name,a.sourceName)))throw Error('Source en doublon ou limite de 20 sources.');
   const src={id:'preview-source',name:a.sourceName,text:a.text};next=rows.map(x=>x.id===s.id?{...s,sources:[...s.sources,src]}:x);
   before=card('Avant',s.name,[s.sources.length+' source(s)']);after=card('Après',a.sourceName,[s.name,a.text]);warning='Le texte fourni pourra être transmis à OpenAI lorsque ce Skill sera utilisé. N’enregistre aucun secret.';signatureData=[s.id,s.sources.map(x=>[x.id,x.name,x.text.length]),src];apply=()=>{state.skills=rows.map(x=>x.id===s.id?{...s,sources:[...s.sources,{...src,id:uid()}]}:x);};
  }else{
   const src=find(s.sources,a.sourceName,'name','Source');next=rows.map(x=>x.id===s.id?{...s,sources:s.sources.filter(y=>y.id!==src.id)}:x);
   before=card('Avant',src.name,[s.name,src.text.length+' caractères']);after=card('Après','Source retirée',[src.name,'Les autres sources sont conservées']);warning='Le document sera retiré de ce Skill. Les extraits déjà présents dans les conversations ne sont pas effacés.';signatureData=[s.id,src.id,src.name,src.text.length];apply=()=>{state.skills=next;};
  }
  hmValidateSkills_({skills:next});
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 apply();return {state,view:{title,before,after,dates:[],warning,summary:title+' · '+after.name}};
}

function hmAutonomyTimeStep_(state,raw,today,clock,stamp){
 const a=hmTimeActionDraft_(raw);if(!a)throw Error('Proposition invalide ou synchronisation non confirmée.');
 const now={day:today,time:clock},norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
 const canonical=d=>hmOrgCalendar_(state,d);
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),find=(rows,name)=>{const m=rows.filter(e=>norm(e.name)===norm(name));if(m.length!==1)throw Error(m.length?'Plusieurs activités portent ce nom : précise la cible.':'Activité introuvable : '+name);return m[0];};
 const gaps=(rows,start,end)=>{let cursor=start,out=[];for(const x of rows.map(hmAutonomyBusyInterval_).filter(Boolean).sort((a,b)=>a.a-b.a)){if(x.b<=cursor)continue;if(x.a>=end)break;if(x.a>cursor)out.push([cursor,Math.min(x.a,end)]);cursor=Math.max(cursor,x.b);if(cursor>=end)break;}if(cursor<end)out.push([cursor,end]);return out;};
 const duration=xs=>xs.reduce((s,[x,y])=>s+y-x,0),labels=xs=>xs.length?xs.map(([x,y])=>hmCalendarClock_(x)+' – '+hmCalendarClock_(y)+' ('+(y-x)+' min)'):['Aucun créneau disponible'],fmt=e=>e.name+' · '+e.time+' – '+e.end;
 let before,after,warning,signatureData,apply,summary,dates=[];
 if(a.kind==='close_activity_early'){
  if(a.targetDate!==now.day)throw Error('Pour libérer le temps restant, choisis une activité d’aujourd’hui.');
  const rows=canonical(a.targetDate),e=find(rows,a.targetName),actual=a.finishedAt||now.time;
  if(!e.time||!e.end||hmOrgMinute_(e.time)===null||hmOrgMinute_(e.end)===null||e.time>=actual||actual>=e.end||actual>now.time)throw Error('La fin déclarée doit être passée ou actuelle, après le début et avant la fin prévue explicite. Une durée estimée ne peut pas être libérée comme un fait.');
  if(e.pilot){const r=hmPilotScheduleRows(state,e.date).find(x=>x.key===e.id);if(!r?.action.source||r.action.historical)throw Error('Occurrence Daily Pilot historique non modifiable.');const log=state.dailyPilot.logs?.[e.date]?.[r.action.id];if(log&&(log.project!==r.project.id||log.label!==r.action.label))throw Error('Journal incompatible.');}
  const ids=e.items?.map(i=>i[0])||[];if(!ids.length||ids.length>100||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!id||id.length>250)||state.calendarEvents.some(x=>x.id!==e.id&&!state.deletedMissionIds.includes(x.id)&&x.items?.some(i=>ids.includes(i[0])))||rows.some(x=>x.id!==e.id&&x.items?.some(i=>ids.includes(i[0]))))throw Error('Livrables ambigus ou non vérifiables.');
  if(!e.id||e.id.length>250||['__proto__','constructor','prototype'].includes(e.id))throw Error('Identifiant invalide.');
  if(hmTimeClosure_(state,e))throw Error('Une fin anticipée est déjà enregistrée pour cette occurrence.');
  if(!Object.hasOwn(state.timeClosures||{},e.id)&&Object.keys(state.timeClosures||{}).length>=10000)throw Error('Limite de clôtures atteinte.');
  const rec={date:e.date,plannedStart:e.time,plannedEnd:e.end,finishedAt:actual,itemIds:ids,revoked:false};
  const remainingStart=hmOrgMinute_(now.time),remainingEnd=hmOrgMinute_(e.end),windowEnd=Math.max(remainingStart,remainingEnd);
  const oldG=gaps(rows,remainingStart,windowEnd),nextRows=rows.map(x=>x.id===e.id?{...x,busyEnd:actual,actualEnd:actual}:x),newG=gaps(nextRows,remainingStart,windowEnd),released=duration(newG)-duration(oldG);
  const dayEnd=Math.max(remainingStart,hmOrgMinute_('22:00')),dayG=gaps(nextRows,remainingStart,dayEnd),nominal=hmOrgMinute_(e.end)-hmOrgMinute_(actual),done=ids.filter(id=>state.checks[id]).length;
  before=card('Avant',e.name,[e.date,'Horaire prévu : '+e.time+' – '+e.end,done+'/'+ids.length+' livrable(s) validé(s)','Disponibilités jusqu’à la fin prévue :',...labels(oldG)]);
  after=card('Après',e.name,['Fin déclarée : '+actual,'Horaire initial conservé : '+e.time+' – '+e.end,'Tous les livrables validés',nominal+' min de réservation écourtée ; '+released+' min réellement disponibles en plus à partir de maintenant','Disponibilités recalculées jusqu’à 22:00 : '+duration(dayG)+' min',...labels(dayG)]);
  warning='Validation déclarative de tous les livrables. Les preuves, les horaires prévus et les autres réservations restent intacts. En cas de chevauchement, seules les minutes non réservées ailleurs sont libres. Rouvrir un livrable annule la libération et peut créer un conflit à résoudre.';
  dates=[e.date];signatureData=[e.id,e.date,e.time,e.end,ids,actual,ids.map(id=>[id,state.checks[id]||false,state.deliveryDates?.[id]||'',!!state.deliveryProofs?.[id]]),state.timeClosures?.[e.id]||null];
  apply=()=>{if(!ids.every(id=>state.checks[id]===true)||e.pilot&&!e.validated){const action=e.pilot?(()=>{const r=hmPilotScheduleRows(state,e.date).find(x=>x.key===e.id);return {kind:'complete_pilot_action',projectName:r.project.name,actionLabel:r.action.label,date:e.date};})():{kind:'complete_mission',targetName:e.name,targetDate:e.date};const p=hmAutonomyStatusStep_(state,action,today,stamp);state=p.state;}state.timeClosures={...(state.timeClosures||{}),[e.id]:{...rec,recordedAt:stamp}};};
  summary=e.name+' · fin déclarée '+actual+' · '+released+' min disponibles en plus ; '+duration(dayG)+' min libres jusqu’à 22:00.';

 }else{
  if(a.date<now.day)throw Error('Impossible de réorganiser une journée passée.');
  const rows=canonical(a.date),start=Math.max(hmOrgMinute_(a.windowStart),a.date===now.day?hmOrgMinute_(now.time):0),end=hmOrgMinute_(a.windowEnd);
  if(start>=end)throw Error('La plage de réorganisation est déjà passée ou vide.');
  const stored=new Map(state.calendarEvents.filter(x=>!state.deletedMissionIds.includes(x.id)).map(x=>[x.id,x]));
  const eligible=(e,all=false)=>stored.has(e.id)&&!e.base&&!e.pilot&&!/^(base\d+|routine-|pilot:)/.test(e.id)&&!(hmOwnerLegacy_().extra||[]).some(x=>x.id===e.id)&&!hmAutonomyCalendarProtected_(state,e)&&!e.items.some(([id])=>state.deliveryDates?.[id])&&!hmTimeClosure_(state,e)&&e.time&&e.end&&hmOrgMinute_(e.time)!==null&&hmOrgMinute_(e.end)!==null&&e.end>e.time&&hmOrgMinute_(e.time)>=start&&hmOrgMinute_(e.end)<=end&&(all?e.type==='Mission':['Mission','Deep Work'].includes(e.type));
  const targets=a.selection==='all'?rows.filter(e=>eligible(e,true)):a.targetNames.map(name=>find(rows,name));
  if(!targets.length||targets.length>12||new Set(targets.map(e=>e.id)).size!==targets.length)throw Error('Choisis entre 1 et 12 missions déplaçables.');
  if(targets.some(e=>!eligible(e,a.selection==='all')))throw Error('Mission non déplaçable, protégée, hors plage, déjà commencée ou sans durée explicite. Les rendez-vous et routines restent fixes.');
  targets.sort((x,y)=>x.time.localeCompare(y.time)||x.id.localeCompare(y.id));
  const ids=new Set(targets.map(e=>e.id)),fixed=rows.filter(e=>!ids.has(e.id)),allocated=[],changes=[];let cursor=start;
  for(const e of targets){
   const len=hmOrgMinute_(e.end)-hmOrgMinute_(e.time),available=gaps([...fixed,...allocated],cursor,end),fit=available.find(([s,t])=>t-s>=len&&(a.mode==='compact'||s<=hmOrgMinute_(e.time)));
   if(!fit)throw Error('Impossible de placer toute la sélection sans conflit'+(a.mode==='advance'?' ni report':'')+' : '+e.name+'. Réduis la sélection ou élargis la plage.');
   const s=fit[0],t=s+len,next={...stored.get(e.id),time:hmCalendarClock_(s),end:hmCalendarClock_(t)};
   if(next.date<today||next.date===today&&next.time<clock||next.end<=next.time||t>=1440)throw Error('Créneau devenu invalide.');
   allocated.push(next);cursor=t;changes.push({old:stored.get(e.id),next});
  }
  const moved=changes.filter(x=>x.old.time!==x.next.time||x.old.end!==x.next.end);
  if(!moved.length)throw Error('Les missions sont déjà placées aux premiers créneaux compatibles.');
  const newG=gaps([...fixed,...allocated],start,end),advanced=moved.filter(x=>x.next.time<x.old.time).length,later=moved.length-advanced;
  const reminder=x=>{const at=hmAlertChoice(state,x.id,x.alertAt);return at==='default'||at==='off'?'':' · rappel fixe '+at+' conservé';};
  before=card('Avant','Planning du '+a.date,changes.map(x=>fmt(x.old)+reminder(x.old)));
  after=card('Après','Planning réorganisé',[...changes.map(x=>fmt(x.next)+reminder(x.next)),advanced+' avancée(s), '+later+' reportée(s), '+(changes.length-moved.length)+' inchangée(s)','Créneaux libres restants :',...labels(newG)]);
  warning='Durées, dates, identifiants, objectifs et livrables conservés. Les rendez-vous, routines et missions protégées restent fixes. Les rappels personnalisés conservent leur heure ; les rappels standards suivent le nouvel horaire. '+(a.selection==='all'?'Seules les missions ordinaires éligibles de la plage ont été sélectionnées. ':'')+'Placement déterministe, non optimisation globale.';
  signatureData=[changes.map(x=>[x.old,x.next]),fixed.map(x=>[x.id,x.time,x.end,x.busyEnd||''])];dates=[a.date];
  apply=()=>{const m=new Map(moved.map(x=>[x.old.id,x.next]));state.calendarEvents=state.calendarEvents.map(x=>m.get(x.id)||x);};
  summary=moved.length+' mission(s) réorganisée(s) le '+a.date+' · '+duration(newG)+' min libres dans la plage demandée.';
 }
 const title=hmActionSpec_(a.kind).title;apply();
 return {state,view:{title,before,after,dates,warning,summary}};
}
