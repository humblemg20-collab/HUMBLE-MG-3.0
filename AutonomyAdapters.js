/** Additional pure-state adapters for LOT 5. All plans are simulated against the server snapshot. */

function hmAutonomySafeUrl_(url){if(typeof url!=='string'||url.length>2048||!/^(https?):\/\/[^/\s?#]+[^\s]*$/i.test(url)||/[\u0000-\u001f\u007f]/.test(url))return '';return url;}
function hmAutonomyCheckSlot_(state,e,today,now,excluded=new Set(),others=[]){
 if(!e.time)return;
 const start=hmOrgMinute_(e.time),end=hmOrgMinute_(e.end),until=end===null?Math.min(1440,start+30):end;
 if(!hmOrgDay_(e.date)||e.date<today||e.date===today&&e.time<now||start===null||until<=start)throw Error('Créneau passé ou invalide : '+e.date+' '+e.time);
 const rows=hmOrgCalendar_(state,e.date),hit=[...rows.filter(x=>!excluded.has(x.id)),...others.filter(x=>x.date===e.date&&x.id!==e.id)].find(x=>{const s=hmOrgMinute_(x.time),t=hmOrgMinute_(x.busyEnd||x.end);return s!==null&&start<(t!==null&&t>s?t:Math.min(1440,s+30))&&s<until;});
 if(hit){const err=Error('Créneau occupé le '+e.date+' : '+hit.name);err.proposalIssue={field:'time',code:'SCHEDULE_CONFLICT',reason:err.message,date:e.date,freeSlots:hmOrgFree_(rows,e.date,today,now).slice(0,8)};throw err;}
}
function hmAutonomyAlertCanRepeat_(state,e){const g=hmGeneratedAlertKey(e.id);return !!g&&(e.pilot?hmPilotScheduleRows(state,e.date).find(r=>r.key===e.id)?.action.source?.repeat==='daily':g.key.startsWith('routine:'));}
function hmAutonomyAlertApply_(state,e,val,text,scope){
 if(!hmAlertTimeValid(val))throw Error('Heure de rappel invalide.');
 text=hmNoticeText(text);
 const n=state.notifications||(state.notifications={}),at=n.at||(n.at={}),texts=n.texts||(n.texts={}),g=scope==='future'&&hmAutonomyAlertCanRepeat_(state,e)?hmGeneratedAlertKey(e.id):null;
 if(g){const all=n.seriesAlerts||(n.seriesAlerts={}),next=Object.fromEntries(Object.entries(all[g.key]||{}).filter(([d])=>d<g.date));next[g.date]={at:val,text};
 if(Object.entries(all).reduce((s,[k,v])=>s+(k===g.key?0:Object.keys(v).length),0)+Object.keys(next).length>5000)throw Error('Limite de règles de rappels.');
 all[g.key]=next;for(const id of new Set([...Object.keys(at),...Object.keys(texts)])){const z=hmGeneratedAlertKey(id);if(z?.key===g.key&&z.date>=g.date){delete at[id];delete texts[id];}}return;}
 if(!Object.hasOwn(at,e.id)&&Object.keys(at).length>=10000||!Object.hasOwn(texts,e.id)&&Object.keys(texts).length>=5000)throw Error('Limite de rappels personnalisés.');
 at[e.id]=val;texts[e.id]=text;
}

function hmAutonomyVisionStep_(state,raw,n,seed){
 const a=hmVisionAgentDraft_(raw);if(!a)throw Error('Proposition invalide. Vérifie les informations requises.');
 const kind=a.kind,vision=state.vision,objectives=vision.objectives,metrics=state.okrCascade||[],paths=state.traguardo||[],norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
 const same=(x,y)=>norm(x)===norm(y),find=(rows,name,label,field='name')=>{const r=rows.filter(x=>same(x[field],name));if(r.length!==1)throw Error(r.length?'Plusieurs '+label+' correspondent. Précise la période ou l’intitulé exact.':label+' introuvable.');return r[0];};
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),short=x=>String(x??''),uid=()=>{const id='obj-'+seed;if([...objectives,...metrics,...paths].some(x=>x.id===id))throw Error('Identifiant déjà utilisé.');return id;};
 const periodRange=p=>p.startsWith('W:')?hmCascadeRange('W',p.slice(2)):p.length===4?hmCascadeRange('Y',p+'-01-01'):hmCascadeRange('M',p+'-01');
 const dueCheck=(p,d)=>{const r=periodRange(p);if(d<r.start||d>r.end)throw Error('Échéance hors de la période de l’objectif.');};
 const parentFor=(p,domain,name)=>{if(!name)return '';if(p.length===4)throw Error('Un objectif annuel n’a pas de parent.');const r=periodRange(p),allowed=p.startsWith('W:')?[r.start.slice(0,7),r.end.slice(0,7)]:[p.slice(0,4)];return find(objectives.filter(o=>allowed.includes(o.period)&&o.domain===domain),name,'Objectif parent compatible').id;};
 const duplicate=(p,name,id='')=>objectives.some(o=>o.id!==id&&o.period===p&&same(o.name,name));
 const kr=()=>({name:a.krName,unit:a.unit,start:a.start,target:a.target,current:a.current,mode:a.krMode,finScope:a.finScope});
 const krLines=k=>[k.name,'Départ : '+k.start+' '+k.unit,'Cible : '+k.target+' '+k.unit,'Actuel déclaré : '+k.current+' '+k.unit,'Calcul : '+(k.mode||'manual')];
 const objLines=o=>[o.period,'Domaine : '+o.domain,'Échéance : '+o.due,'Parent : '+(objectives.find(x=>x.id===o.parent)?.name||'Aucun'),...o.krs.flatMap(krLines)];
 let before=null,after=null,warning=null,signatureData=[],apply;
 if(kind==='set_vision_text'){
  const annual=a.visionField==='annual'||a.visionField==='domain',legacy=a.period==='2026-12',year=vision.years[a.period],month=legacy?state:vision.months[a.period];
  const old=annual?(a.visionField==='annual'?year?.vision:year?.domains?.[a.domain]):month?.[a.visionField];
  if((old||'')===a.text)throw Error('Texte inchangé.');
  before=card('Avant',a.period,[old||'Non défini']);after=card('Après',a.period,[a.visionField+(a.domain?' · '+a.domain:''),a.text]);warning=old?'Le texte précédent sera remplacé.':null;signatureData=[old||''];
  apply=()=>{if(annual){const y=vision.years[a.period]||(vision.years[a.period]={vision:'',domains:{}});if(a.visionField==='annual')y.vision=a.text;else y.domains[a.domain]=a.text;}else (a.period==='2026-12'?state:(vision.months[a.period]||(vision.months[a.period]={start:'',destination:''})))[a.visionField]=a.text;};
 }else if(kind==='set_daily_priority'){
  const old=state.dailyPriorities?.[a.date]||'';if(old===a.text)throw Error('Priorité inchangée.');if(a.date<n)throw Error('Les priorités passées restent manuelles.');
  before=card('Avant',a.date,[old||'Non définie']);after=card('Après',a.date,[a.text]);warning=old?'La priorité existante sera remplacée.':null;signatureData=[old];apply=()=>{state.dailyPriorities=state.dailyPriorities||{};state.dailyPriorities[a.date]=a.text;if(a.date==='2026-12-01')state.priority=a.text;};
 }else if(kind==='create_objective'){
  if(duplicate(a.period,a.objectiveName))throw Error('Un objectif porte déjà ce nom dans cette période.');if(objectives.length>=1000)throw Error('Limite d’objectifs atteinte.');
  dueCheck(a.period,a.due);const o={period:a.period,name:a.objectiveName,domain:a.domain,due:a.due,parent:parentFor(a.period,a.domain,a.parentName),krs:[kr()]};
  after=card('Nouvel objectif',o.name,objLines(o));signatureData=[o];apply=()=>objectives.push({...o,id:uid()});
 }else if(['update_objective','delete_objective','add_key_result','set_key_result_current'].includes(kind)){
  const o=find(objectives.filter(x=>x.period===a.period),a.objectiveName,'Objectif');
  if(kind==='update_objective'){
   const next={...o,name:a.newName||o.name,due:a.due||o.due,parent:a.parentMode==='keep'?o.parent:a.parentMode==='unlink'?'':parentFor(o.period,o.domain,a.parentName)};
   dueCheck(o.period,next.due);if(duplicate(o.period,next.name,o.id))throw Error('Intitulé déjà utilisé.');
   if((state.calendarEvents||[]).some(e=>e.goal===o.id&&e.date>next.due))throw Error('Des missions associées dépasseraient la nouvelle échéance.');
   if(JSON.stringify(o)===JSON.stringify(next))throw Error('Aucun changement.');
   before=card('Avant',o.name,objLines(o));after=card('Après',next.name,objLines(next));warning='Le domaine, la période et les résultats clés sont conservés.';signatureData=[o,next];apply=()=>Object.assign(o,next);
  }else if(kind==='delete_objective'){
   if(objectives.some(x=>x.parent===o.id)||(state.calendarEvents||[]).some(e=>e.goal===o.id)||Object.values(state.calendarLinks||{}).includes(o.id))throw Error('Détache d’abord les missions et les sous-objectifs associés.');
   if(o.krs.some(k=>(!k.mode||k.mode==='manual')&&k.current!==k.start))throw Error('Cet objectif contient des résultats manuels historiques. Suppression conversationnelle bloquée.');
   before=card('Avant',o.name,objLines(o));after=card('Après','Objectif supprimé',[o.name,o.krs.length+' résultat(s) clé(s) supprimé(s)']);warning='Suppression de l’objectif et de ses résultats clés. Les autres objectifs sont conservés.';signatureData=[o];apply=()=>{vision.objectives=objectives.filter(x=>x.id!==o.id);};
  }else if(kind==='add_key_result'){
   if(o.krs.length>=100||o.krs.some(k=>same(k.name,a.krName)))throw Error('Résultat clé en doublon ou limite atteinte.');
   const k=kr();before=card('Avant',o.name,[o.krs.length+' résultat(s) clé(s)']);after=card('Après',o.name,krLines(k));signatureData=[o,k];apply=()=>o.krs.push(k);
  }else{
   const k=find(o.krs,a.krName,'Résultat clé');if(k.mode&&k.mode!=='manual')throw Error('Ce résultat est calculé automatiquement. Modifie sa source réelle.');
   if(k.current===a.current)throw Error('Valeur inchangée.');before=card('Avant',k.name,[o.name,k.current+' '+k.unit]);after=card('Après',k.name,[o.name,a.current+' '+k.unit]);warning='Nouvelle valeur actuelle, non additionnelle. Le point de départ et la cible sont conservés.';signatureData=[o.id,k];apply=()=>{k.current=a.current;};
  }
 }else if(kind==='create_okr_metric'){
  if(a.since>n||metrics.length>=100||metrics.some(m=>same(m.name,a.metricName)))throw Error('Indicateur en doublon, limite atteinte ou date de début future.');
  after=card('Nouvel indicateur',a.metricName,[a.domain,'Unité : '+a.unit,'Depuis : '+a.since,'Valeur initiale : '+a.baseline]);signatureData=[metrics.map(m=>[m.id,m.name])];apply=()=>{state.okrCascade=[...metrics,{id:uid(),name:a.metricName,domain:a.domain,unit:a.unit,since:a.since,baseline:a.baseline,targets:{},days:{}}];};
 }else if(['set_okr_daily_result','set_okr_period_target','set_okr_reference_target'].includes(kind)){
  const m=find(metrics,a.metricName,'Indicateur');
  if(kind==='set_okr_reference_target'){
   const plan={scope:a.scope,date:a.date,kind:a.numberKind,amount:a.amount};if(!hmCascadePlanValid(plan,m.since))throw Error('Cible de référence ou précision décimale invalide.');
   if(JSON.stringify(m.plan||null)===JSON.stringify(plan))throw Error('Cible de référence inchangée.');
   const describe=p=>p?[p.scope+' · '+p.date,p.amount+' '+m.unit,p.kind]:['Aucune cible de référence'];before=card('Avant',m.name,describe(m.plan));after=card('Après',m.name,describe(plan));warning='Les cibles dérivées seront recalculées. Les résultats réels et cibles manuelles restent intacts.';signatureData=[m.id,m.since,m.plan||null];apply=()=>{m.plan=plan;};
  }else{
   const daily=kind==='set_okr_daily_result',r=daily?null:hmCascadeRange(a.scope,a.date),key=daily?a.date:r.key,table=daily?m.days:m.targets,exists=Object.hasOwn(table,key);
   if(daily&&(a.date<m.since||a.date>n)||!daily&&r.end<m.since)throw Error('Date hors de la période de suivi.');
   if(a.valueMode==='remove'&&!exists||a.valueMode==='set'&&exists&&table[key]===a.amount)throw Error('Aucun changement.');
   if(!exists&&Object.keys(table).length>=10000)throw Error('Limite de résultats ou cibles atteinte.');
   const label=daily?a.date:r.start+' – '+r.end,old=exists?table[key]+' '+m.unit:'Non défini',next=a.valueMode==='remove'?'Effacé':a.amount+' '+m.unit;
   before=card('Avant',m.name,[label,old]);after=card('Après',m.name,[label,next]);warning=daily?'Valeur réelle de ce jour, non cumulative. Les autres jours sont conservés.':'Cible manuelle de la période. Les résultats réels restent inchangés.';signatureData=[m.id,m.since,key,exists?table[key]:null];apply=()=>{if(a.valueMode==='remove')delete table[key];else table[key]=a.amount;};
  }
 }else if(kind==='create_traguardo'){
  if(paths.length>=1000||paths.some(p=>p.date===a.date&&same(p.title,a.pathName)))throw Error('Parcours déjà existant ou limite atteinte.');
  const start=a.pathMode==='monthly'?3:0;after=card('Nouveau parcours',a.pathName,[a.domain,a.date,start===3?'Mensuel – 4 étapes':'Complet – 7 étapes']);signatureData=[paths.map(p=>[p.id,p.title,p.date])];apply=()=>{state.traguardo=[...paths,{id:uid(),title:a.pathName,domain:a.domain,date:a.date,start,answers:Array(7).fill(''),reviewed:start-1,metric:''}];};
 }else if(kind==='set_traguardo_step'||kind==='set_traguardo_metric'){
  const p=find(paths.filter(p=>p.date===a.date),a.pathName,'Parcours','title');
  if(kind==='set_traguardo_step'){
   if(a.step<p.start||a.step>p.reviewed+1)throw Error('Valide les étapes précédentes dans l’ordre.');
   if(p.answers[a.step]===a.text&&a.step<=p.reviewed)throw Error('Étape déjà validée.');
   const labels=['Objectif ultime','Objectif à cinq ans','Objectif annuel','Objectif mensuel','Objectif hebdomadaire','Objectif du jour','Action immédiate'];
   const reviewed=p.answers[a.step]!==a.text?a.step:Math.max(p.reviewed,a.step);
   before=card('Avant',p.title,[labels[a.step],p.answers[a.step]||'Non défini','Dernière étape validée : '+(p.reviewed>=p.start?labels[p.reviewed]:'Aucune')]);after=card('Après',p.title,[labels[a.step],a.text,'Dernière étape validée : '+labels[reviewed]]);
   warning=reviewed<p.reviewed?'Les textes suivants sont conservés mais devront être revalidés.':null;signatureData=[p];apply=()=>{p.answers[a.step]=a.text;p.reviewed=reviewed;};
  }else{
   const m=a.linkMode==='link'?find(metrics.filter(m=>m.domain===p.domain),a.metricName,'Indicateur compatible'):null;if((p.metric||'')===(m?.id||''))throw Error('Association inchangée.');
   before=card('Avant',p.title,[metrics.find(m=>m.id===p.metric)?.name||'Aucun indicateur']);after=card('Après',p.title,[m?.name||'Aucun indicateur']);signatureData=[p.id,p.metric,m?.id||''];apply=()=>{p.metric=m?.id||'';};
  }
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 const title=hmActionSpec_(kind).title;apply();
 return {state,view:{title,before,after,dates:[],warning,summary:title+' · '+after.name}};
}

function hmAutonomyVisionExtraStep_(state,raw,now,seed,stamp){
 const a=hmVisionExtraDraft_(raw);if(!a)throw Error('Proposition invalide ou synchronisation non confirmée.');
 const objs=state.vision.objectives,metrics=state.okrCascade||[],paths=state.traguardo||[],projects=state.dailyPilot?.projects||[],norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase(),same=(a,b)=>norm(a)===norm(b);
 const find=(rows,label,what,field='name')=>{const m=rows.filter(x=>same(x[field],label));if(m.length!==1)throw Error(m.length?'Plusieurs '+what+' correspondent. Précise la date ou le nom exact.':what+' introuvable.');return m[0];};
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),uid=()=>{const id='obj-'+seed;if([...objs,...metrics,...paths].some(x=>x.id===id))throw Error('Identifiant déjà utilisé.');return id;},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const krLines=k=>[k.name,'Unité : '+(k.unit||'Sans unité'),'Départ : '+k.start,'Cible : '+k.target,'Valeur manuelle enregistrée : '+k.current,'Calcul : '+(k.mode||'manual'),'Périmètre : '+(k.finScope||'all')];
 const linkLines=l=>[l.label,l.kind,'Comptage : '+l.mode,'Début : '+l.from,'Fin : '+(l.until||'Sans fin')];
 const backup=(o,k,reason)=>{const history=state.vision.krHistory||[];if(history.length>=2000)throw Error('Limite d’archives KR atteinte. Exporte et vérifie avant de poursuivre.');return ()=>{state.vision.krHistory=[...history,{objectiveId:o.id,objectiveName:o.name,period:o.period,reason,recordedAt:stamp,kr:{name:k.name,unit:k.unit||'',start:k.start,target:k.target,current:k.current,mode:k.mode||'manual',finScope:k.finScope||'all'}}];};};
 let before=null,after=null,warning=null,signatureData=[],apply,dates=[];
 if(['change_objective_domain','edit_key_result','remove_key_result'].includes(a.kind)){
  const o=find(objs.filter(x=>x.period===a.period),a.objectiveName,'Objectif');
  if(a.kind==='change_objective_domain'){
   if(o.domain===a.domain)throw Error('Domaine inchangé.');
   const parent=objs.find(x=>x.id===o.parent);
   if(o.parent&&(!parent||parent.domain!==a.domain)||objs.some(x=>x.parent===o.id&&x.domain!==a.domain)||(state.calendarEvents||[]).some(e=>e.goal===o.id&&e.domain!==a.domain)||Object.values(state.calendarLinks||{}).includes(o.id))throw Error('Des missions, un parent ou des sous-objectifs sont liés à cet objectif. Détache d’abord les liens incompatibles.');
   before=card('Avant',o.name,[o.period,'Domaine : '+o.domain]);after=card('Après',o.name,[o.period,'Domaine : '+a.domain]);warning='Période, échéance, résultats clés et identifiant conservés. Les agrégats par domaine peuvent changer.';signatureData=[o,parent||null];apply=()=>{o.domain=a.domain;};
  }else{
   const k=find(o.krs,a.krName,'Résultat clé'),index=o.krs.indexOf(k);
   if(a.kind==='remove_key_result'){
    if(o.krs.length<=1)throw Error('Un objectif doit conserver au moins un résultat clé.');
    const archive=backup(o,k,'remove');before=card('Avant',o.name,krLines(k));after=card('Après',o.name,[o.krs.length-1+' résultat(s) clé(s) restant(s)',k.name+' retiré de l’objectif et archivé']);warning='Les taux calculés peuvent changer, y compris sur les anciennes périodes. La valeur précédente est archivée ; les données métier et bilans figés restent intacts.';signatureData=[o,index,state.vision.krHistory?.length||0];apply=()=>{archive();o.krs.splice(index,1);};
   }else{
    const next={...k,name:a.newName||k.name,unit:a.unit||k.unit,start:a.start??k.start,target:a.target??k.target,mode:a.krMode||k.mode||'manual',finScope:a.finScope||k.finScope||'all'};
    if(o.krs.some((x,i)=>i!==index&&same(x.name,next.name)))throw Error('Intitulé de résultat clé déjà utilisé.');
    if(next.start===next.target||['missions','deliverables','income','expense'].includes(next.mode)&&next.target<=next.start)throw Error('La cible doit être différente du départ et croissante pour ce mode automatique.');
    if(a.finScope&&!['income','expense','net'].includes(next.mode))throw Error('Périmètre financier applicable uniquement aux résultats financiers.');
    if(next.mode!=='manual'){if(a.current!==null)throw Error('Un résultat automatique ne reçoit pas de valeur manuelle.');next.current=next.start;}else{if((k.mode||'manual')!=='manual'&&a.current===null)throw Error('Indique la valeur manuelle souhaitée pour changer de mode.');if(a.current!==null)next.current=a.current;}
    if(eq(k,next))throw Error('Aucun changement.');
    const archive=backup(o,k,'edit');before=card('Avant',o.name,krLines(k));after=card('Après',o.name,krLines(next));warning='Les valeurs précédentes sont archivées. Les taux et valeurs automatiques seront recalculés à partir des sources, sans modifier les transactions, missions, validations ni bilans figés.';signatureData=[o,index,next,state.vision.krHistory?.length||0];apply=()=>{archive();o.krs[index]=next;};
   }
  }
 }else if(a.kind==='link_calendar_okr'){
  const m=find(metrics,a.metricName,'Indicateur'),events=(state.calendarEvents||[]).filter(e=>e.date&&!state.deletedMissionIds.includes(e.id)&&!e.base&&!e.pilot&&!/^(base\d+|routine-|pilot:)/.test(e.id)),e=find(events.filter(e=>!a.targetDate||e.date===a.targetDate),a.targetName,'Mission'),domain=x=>state.missionDomains?.[x.id]||x.domain;
  if(domain(e)!==m.domain)throw Error('La mission et l’indicateur doivent partager le même domaine.');
  if(a.sourceKind==='series'&&!e.series)throw Error('Cette mission ne possède pas de série.');
  const id=a.sourceKind==='series'?e.series:e.id,related=events.filter(x=>a.sourceKind==='series'?x.series===id:x.id===id);
  if(related.some(x=>domain(x)!==m.domain))throw Error('La série contient des domaines incompatibles.');
  const links=m.actionLinks||[],l={kind:a.sourceKind,id,label:(a.sourceKind==='series'?e.name+' (série)':e.date+' - '+e.name).slice(0,200),mode:a.countMode,from:a.from};
  if(id.length>200||a.from<m.since||a.from>now||links.length>=100||links.some(x=>x.kind===l.kind&&x.id===id&&(!x.until||x.until>=l.from)))throw Error('Date de suivi invalide ou lien déjà actif.');
  if(links.some(x=>x.kind!==l.kind&&(!x.until||x.until>=l.from)&&related.some(e=>x.kind==='mission'?x.id===e.id:x.kind==='series'&&x.id===e.series)))throw Error('Cette mission ou sa série est déjà suivie par un lien recouvrant la période.');
  before=card('Avant',m.name,['Aucun lien actif pour cette source']);after=card('Après',m.name,[...linkLines(l),related.length+' occurrence(s) actuellement enregistrée(s)']);warning='Le suivi peut recalculer les anciens taux à partir de la date choisie. Les résultats numériques OKR et validations restent inchangés.';signatureData=[m,related];apply=()=>{m.actionLinks=[...links,l];};
 }else if(a.kind==='manage_okr_link'){
  const m=find(metrics,a.metricName,'Indicateur'),links=m.actionLinks||[],l=find(links.filter(x=>!a.from||x.from===a.from),a.sourceLabel,'Lien OKR','label');
  before=card('Avant',m.name,linkLines(l));
  if(a.linkMode==='stop'){
   if(l.until)throw Error('Ce suivi est déjà arrêté.');if(l.from>now)throw Error('Date de début incompatible.');
   after=card('Après',m.name,linkLines({...l,until:now}));warning='Dernier jour suivi : aujourd’hui. Les résultats et taux jusqu’à cette date restent calculés selon les validations existantes.';apply=()=>{l.until=now;};
  }else{
   after=card('Après',m.name,[l.label,'Lien retiré']);warning='Retirer le lien modifie aussi les taux historiques de cet OKR. Les missions, journaux de validation, résultats numériques et bilans figés restent intacts. Pour conserver le suivi historique, préfère arrêter le lien.';apply=()=>{m.actionLinks=links.filter(x=>x!==l);};
  }signatureData=[m,l];
 }else if(a.kind==='create_project_okr'){
  const p=find(projects,a.projectName,'Projet');
  if(metrics.length>=100||p.metrics.length>=100||a.since>now||metrics.some(m=>same(m.name,a.metricName)))throw Error('Indicateur en doublon, limite atteinte ou date de début future.');
  const m={name:a.metricName,domain:p.domain,unit:a.unit,since:a.since,baseline:a.baseline,targets:{},days:{}};
  before=card('Avant',p.name,[p.metrics.length+' indicateur(s) associé(s)']);after=card('Après',m.name,[p.name,'Domaine : '+p.domain,'Unité : '+m.unit,'Début : '+m.since,'Valeur initiale : '+m.baseline,'Création et association dans une seule sauvegarde']);signatureData=[p,metrics.map(x=>[x.id,x.name]),m];apply=()=>{const id=uid();if(metrics.some(x=>x.id===id))throw Error('Identifiant déjà utilisé.');state.okrCascade=[...metrics,{id,...m}];p.metrics=[...p.metrics,id];};
 }else if(a.kind==='clone_traguardo'){
  const source=find(paths.filter(p=>p.date===a.sourceDate),a.sourceName,'Parcours source','title');
  if(a.date<now||a.date<=source.date||paths.length>=1000||paths.some(p=>p.date===a.date&&same(p.title,a.pathName)))throw Error('Choisis une date ultérieure au parcours source, actuelle ou future, et un nom distinct.');
  const start=a.pathMode==='inherit'?source.start:a.pathMode==='monthly'?3:0,metric=source.metric&&metrics.some(m=>m.id===source.metric&&m.domain===source.domain)?source.metric:'',next={title:a.pathName,domain:source.domain,date:a.date,start,answers:source.answers.slice(),reviewed:start-1,metric};
  before=card('Source',source.title,[source.date,source.domain,...source.answers.map((t,i)=>'Étape '+(i+1)+' : '+(t||'Vide'))]);after=card('Nouveau parcours',next.title,[next.date,next.domain,start===3?'Mensuel':'Complet','0 étape validée',...next.answers.map((t,i)=>'Étape '+(i+1)+' : '+(t||'Vide')),'OKR : '+(metrics.find(m=>m.id===metric)?.name||'Aucun')]);warning='Les textes sont repris, pas les validations ni les journaux. Les liens projet/action ne sont pas copiés. Le parcours source est conservé.';signatureData=[source,next];dates=[a.date];apply=()=>{const id=uid();if(paths.some(x=>x.id===id))throw Error('Identifiant déjà utilisé.');state.traguardo=[...paths,{id,...next}];};
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 const title=hmActionSpec_(a.kind).title;apply();
 return {state,view:{title,before,after,dates,warning,summary:title+' · '+after.name}};
}

function hmAutonomyRoutineStep_(state,raw,now,localTime,seed){
 const a=hmRoutineExtraDraft_(raw);if(!a)throw Error('Proposition invalide ou synchronisation non confirmée.');
 const db=state.dailyPilot||{projects:[],logs:{}},paths=state.traguardo||[],n=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase(),same=(a,b)=>n(a)===n(b);
 const add=(d,i)=>new Date(Date.parse(d+'T12:00:00Z')+i*86400000).toISOString().slice(0,10),uid=()=>{const id='pilot-'+seed;if(db.projects.some(p=>p.actions.some(x=>x.id===id)))throw Error('Identifiant déjà utilisé.');return id;};
 const find=(xs,label,what,field='name')=>{const m=xs.filter(x=>same(x[field],label));if(m.length!==1)throw Error(m.length?'Plusieurs '+what+' correspondent. Précise la date de début ou du parcours.':what+' introuvable.');return m[0];};
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),slot=s=>s.time?s.time+(s.end?' – '+s.end:' (fin estimée)'):'Sans horaire',eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const calendar=d=>hmOrgCalendar_(state,d);
 const minute=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||'')?Number(t.slice(0,2))*60+Number(t.slice(3)):null;
 const interval=e=>{const x=minute(e.time),y=minute(e.busyEnd||e.end);return x===null?null:[x,y!==null&&y>x?y:Math.min(1440,x+30)];};
 const clash=(d,s,exclude='')=>{if(!s.time)return;if(d===now&&s.time<localTime)throw Error('Créneau déjà passé le '+d);const i=interval(s);if(!i)throw Error('Horaire invalide.');const hit=calendar(d).find(e=>{const j=interval(e);return e.id!==exclude&&j&&i[0]<j[1]&&j[0]<i[1];});if(hit){const e=Error('Créneau occupé le '+d+' : '+hit.name);e.proposalIssue={field:'time',reason:e.message,code:'SCHEDULE_CONFLICT',date:d,freeSlots:hmOrgFree_(calendar(d),d,now,localTime).slice(0,8)};throw e;}};
 const due=(x,d)=>x.from<=d&&(!x.until||d<=x.until),key=(p,x,d)=>'pilot:'+d+':'+encodeURIComponent(p.id)+':'+encodeURIComponent(x.id);
 const protectedId=id=>!!(state.checks[id]||state.deliveryDates?.[id]||state.deliveryProofs?.[id]);
 const pilotProtected=(p,x,d)=>protectedId(key(p,x,d))||!!db.logs?.[d]?.[x.id];
 const futureDates=(start,end)=>{const max=add(start,366),last=end&&end<max?end:max;const ds=[];for(let d=start;d<=last;d=add(d,1))ds.push(d);return {ds,bounded:!end||end>max,last};};
 const noteHorizon=r=>r.bounded?'Contrôle des conflits borné au '+r.last+' ; au-delà, les nouveaux conflits ne sont pas prévisibles.':'Conflits vérifiés jusqu’au '+r.last+'.';
 let before=null,after=null,warning=null,signatureData=[],apply,dates=[];
 if(a.kind==='set_historical_routine_hours'){
  if(a.from<now)throw Error('Choisis une prise d’effet à partir d’aujourd’hui.');
  const r=find((hmOwnerLegacy_().routine||[]).map(([id,name])=>({id,name})),a.targetName,'Routine historique'),rules=state.routineRules?.[r.id]||[];
  const current=d=>rules.filter(x=>x.from<=d).sort((x,y)=>y.from.localeCompare(x.from))[0]||{enabled:true,time:'',end:''};
  const old=current(a.from),next={from:a.from,enabled:old.enabled,time:a.time,end:a.end},nextRule=rules.filter(x=>x.from>a.from).sort((x,y)=>x.from.localeCompare(y.from))[0];
  if(old.time===a.time&&old.end===a.end)throw Error('Aucun changement d’horaire.');
  const horizon=futureDates(a.from,nextRule?add(nextRule.from,-1):''),updated=[...rules.filter(x=>x.from!==a.from),next].sort((x,y)=>x.from.localeCompare(y.from));
  if(updated.length>10000)throw Error('Limite de règles atteinte.');
  const affects=d=>d>=a.from&&(!nextRule||d<nextRule.from);
  for(const id of new Set([...Object.keys(state.checks||{}),...Object.keys(state.deliveryDates||{}),...Object.keys(state.deliveryProofs||{})]))if(id.endsWith('-'+r.id)&&/^\d{4}-\d{2}-\d{2}-/.test(id)&&affects(id.slice(0,10))&&protectedId(id))throw Error('Occurrence protégée le '+id.slice(0,10)+'. Choisis une autre date de prise d’effet.');
  if(next.enabled)for(const d of horizon.ds){const id='routine-'+d+'-'+r.id;if(!state.deletedMissionIds.includes(id)&&!state.calendarEvents.some(e=>e.id===id))clash(d,next,id);}
  before=card('Avant',r.name,[a.from,slot(old),old.enabled?'Active':'Désactivée']);after=card('Après',r.name,[a.from,slot(next),next.enabled?'Active':'Désactivée',nextRule?'Règle suivante conservée : '+nextRule.from:'Sans date de fin']);
  warning='Historique, activation, exceptions et règles suivantes conservés. '+noteHorizon(horizon);signatureData=[r,rules,next];dates=[a.from];apply=()=>{state.routineRules=state.routineRules||{};state.routineRules[r.id]=updated;};
 }else if(a.kind==='set_generated_routine_reminder'){
  if(a.targetDate<now)throw Error('Choisis une occurrence actuelle ou future.');
  const e=find(calendar(a.targetDate).filter(e=>e.type==='Routine'&&hmGeneratedAlertKey(e.id)),a.targetName,'Routine générée'),g=hmGeneratedAlertKey(e.id);
  if(a.scope==='future'&&!hmAutonomyAlertCanRepeat_(state,e))throw Error('Cette occurrence ne possède pas de récurrence modifiable.');
  const old={at:hmAlertChoice(state,e.id,e.alertAt),text:hmNoticeChoice(state,e.id,e.alertText)},text=a.messageMode==='keep'?old.text:hmNoticeText({title:a.alertTitle,body:a.alertBody});
  const oldN=state.notifications||{},exceptions=Object.keys({...oldN.at,...oldN.texts}).filter(id=>{const z=hmGeneratedAlertKey(id);return z?.key===g.key&&z.date>=g.date;});
  const futureRules=Object.keys(oldN.seriesAlerts?.[g.key]||{}).filter(d=>d>=g.date);
  if(a.scope==='one'&&old.at===a.alertAt&&eq(old.text,text))throw Error('Rappel déjà configuré.');
  if(a.scope==='future'&&old.at===a.alertAt&&eq(old.text,text)&&!exceptions.length&&!futureRules.length)throw Error('Rappel déjà configuré.');
  if(a.scope==='future'){const count=Object.entries(oldN.seriesAlerts||{}).reduce((sum,[k,v])=>sum+Object.keys(v).filter(d=>k!==g.key||d<g.date).length,0)+1;if(count>5000)throw Error('Limite de règles de rappel atteinte.');}
  else if(!Object.hasOwn(oldN.at||{},e.id)&&Object.keys(oldN.at||{}).length>=10000||!Object.hasOwn(oldN.texts||{},e.id)&&Object.keys(oldN.texts||{}).length>=5000)throw Error('Limite de rappels personnalisés atteinte.');
  const desc=(at,t)=>['Rappel : '+at,'Titre : '+(t.title||'Par défaut'),'Message : '+(t.body||'Par défaut')];
  before=card('Avant',e.name,[a.targetDate,...desc(old.at,old.text),...(a.scope==='future'?[exceptions.length+' exception(s) et '+futureRules.length+' règle(s) à remplacer']:[])]);
  after=card('Après',e.name,[a.targetDate,...desc(a.alertAt,text),a.scope==='one'?'Cette occurrence uniquement':'Cette occurrence et les suivantes']);
  warning=a.scope==='future'?'Les exceptions et règles de rappel à partir de cette date seront remplacées ; les rappels antérieurs et les autres routines restent inchangés.':'Les autres occurrences restent inchangées.';
  signatureData=[e,old,a.scope==='future'?oldN.seriesAlerts?.[g.key]||{}:{},exceptions.map(id=>[id,oldN.at?.[id],oldN.texts?.[id]])];dates=[a.targetDate];apply=()=>hmAutonomyAlertApply_(state,e,a.alertAt,text,a.scope);
 }else{
  const p=find(db.projects,a.projectName,'Projet');
  if(a.kind==='set_pilot_project_path'){
   const path=find(paths.filter(x=>x.domain===p.domain&&(!a.pathDate||x.date===a.pathDate)),a.pathName,'Parcours','title'),linked=p.paths.includes(path.id);
   if(linked===(a.linkMode==='link'))throw Error('Association inchangée.');
   if(!linked&&p.paths.length>=1000)throw Error('Limite de parcours atteinte.');
   if(linked&&(p.actions.some(x=>x.dailyGoal===path.id)||state.calendarEvents.some(e=>!state.deletedMissionIds.includes(e.id)&&e.projectId===p.id&&e.dailyGoal===path.id)))throw Error('Des actions ou missions utilisent ce parcours. Détache d’abord leurs liens explicites.');
   before=card('Avant',p.name,[path.title,path.date,linked?'Associé':'Non associé']);after=card('Après',p.name,[path.title,path.date,a.linkMode==='link'?'Associé':'Détaché']);
   warning='Le parcours et les validations restent conservés ; les agrégats d’objectifs journaliers peuvent être recalculés.';signatureData=[p,path];apply=()=>{p.paths=a.linkMode==='link'?[...p.paths,path.id]:p.paths.filter(id=>id!==path.id);};
  }else{
   const candidates=p.actions.filter(x=>!a.sourceFrom||x.from===a.sourceFrom);
   const x=find(candidates,a.actionLabel,'Action','label');
   if(a.kind==='set_pilot_daily_goal'){
    const path=a.linkMode==='link'?find(paths.filter(g=>p.paths.includes(g.id)&&g.domain===p.domain&&(!a.pathDate||g.date===a.pathDate)),a.pathName,'Parcours lié','title'):null,next=path?.id||'';
    if(path&&!due(x,path.date))throw Error('Le parcours ne correspond pas à une date où cette action est programmée.');
    if((x.dailyGoal||'')===next)throw Error('Association inchangée.');
    before=card('Avant',x.label,[p.name,paths.find(g=>g.id===x.dailyGoal)?.title||'Automatique / aucun lien explicite']);after=card('Après',x.label,[p.name,path?path.title+' · '+path.date:'Automatique / aucun lien explicite']);
    warning='Le lien explicite est modifié ; aucune validation ni valeur OKR n’est modifiée. Les agrégats peuvent être recalculés.';signatureData=[p,x,path];apply=()=>{x.dailyGoal=next;};
   }else if(a.kind==='set_pilot_time_rule'){
    if(a.from<now||!due(x,a.from))throw Error('La date doit appartenir à la période active à partir d’aujourd’hui.');
    const old=hmSlotFor(x,a.from),rules={...(x.timeRules||{}),[a.from]:{time:a.time,end:a.end}},slots={...(x.slots||{})};delete slots[a.from];
    const next={...x,timeRules:rules,slots};
    if(eq(x.timeRules||{},rules)&&eq(x.slots||{},slots))throw Error('Aucun changement.');
    if(Object.keys(rules).length>10000)throw Error('Limite de règles atteinte.');
    const afterRule=Object.keys(rules).filter(d=>d>a.from).sort()[0],last=afterRule?(!x.until||add(afterRule,-1)<x.until?add(afterRule,-1):x.until):x.until,horizon=futureDates(a.from,last);
    const changed=d=>due(x,d)&&!eq(hmSlotFor(x,d),hmSlotFor(next,d));
    const known=new Set([...Object.keys(db.logs||{}),...Object.keys(x.slots||{})]);for(const id of new Set([...Object.keys(state.checks||{}),...Object.keys(state.deliveryDates||{}),...Object.keys(state.deliveryProofs||{})])){const g=hmGeneratedAlertKey(id);if(g?.key==='pilot:'+encodeURIComponent(p.id)+':'+encodeURIComponent(x.id))known.add(g.date);}
    for(const d of known)if(d>=a.from&&changed(d)&&pilotProtected(p,x,d))throw Error('Occurrence protégée le '+d);
    for(const d of horizon.ds)if(changed(d))clash(d,hmSlotFor(next,d),key(p,x,d));
    before=card('Avant',x.label,[p.name,'À partir du '+a.from,slot(old)]);after=card('Après',x.label,[p.name,'À partir du '+a.from,slot(hmSlotFor(next,a.from)),afterRule?'Règle suivante : '+afterRule:'Jusqu’à '+(x.until||'nouvelle règle')]);
    warning='Les jours antérieurs et les autres exceptions restent inchangés. L’exception du jour de départ est remplacée. '+noteHorizon(horizon);signatureData=[p,x,next];dates=[a.from];apply=()=>{x.timeRules=rules;x.slots=slots;};
   }else{
    const replace=a.kind==='replace_pilot_action',from=replace?add(now,1):a.from,until=replace?x.until||'':x.repeat==='once'?from:a.until||'',label=a.newLabel||x.label;
    if(from<now||until&&until<from||replace&&(x.repeat!=='daily'||!due(x,now)||!due(x,from))||!replace&&x.repeat==='once'&&a.until&&a.until!==from)throw Error('Dates ou action source incompatibles.');
    if(p.actions.length>=500)throw Error('Limite d’actions atteinte.');
    if(p.actions.some(y=>!(replace&&y.id===x.id)&&same(y.label,label)&&(!y.until||from<=y.until)&&(!until||y.from<=until)))throw Error('Une action de même nom chevauche cette période.');
    const inherited=hmSlotFor(x,replace?from:x.until&&x.until<from?x.until:from),schedule=a.scheduleMode==='inherit'?inherited:{time:a.time,end:a.end};
    const next={label,from,until,repeat:x.repeat,main:x.main,time:schedule.time||'',end:schedule.end||'',alertAt:x.alertAt||'default',alertText:hmNoticeText(x.alertText)};
    if(!hmSlotValid(next.time,next.end))throw Error('Horaire invalide.');
    if(replace){const suffix=':'+encodeURIComponent(p.id)+':'+encodeURIComponent(x.id);for(const id of new Set([...Object.keys(state.checks||{}),...Object.keys(state.deliveryDates||{}),...Object.keys(state.deliveryProofs||{})]))if(id.startsWith('pilot:')&&id.endsWith(suffix)&&id.slice(6,16)>=from&&protectedId(id))throw Error('Occurrence future protégée : '+id.slice(6,16));for(const [d,logs] of Object.entries(db.logs||{}))if(d>=from&&logs[x.id])throw Error('Journal futur incompatible.');}
    const horizon=futureDates(from,until);for(const d of horizon.ds)clash(d,next,replace?key(p,x,d):'');
    before=card('Avant',x.label,[p.name,x.from+' → '+(x.until||'sans fin'),replace?'Ancienne action active':'Action source conservée']);
    after=card('Après',label,[p.name,from+' → '+(until||'sans fin'),slot(next),next.main?'Prioritaire':'Normale',replace?'Ancienne action arrêtée après '+now:'Ancienne action inchangée','Nouvelle identité ; rappel de base copié']);
    warning='Aucune validation, preuve, exception horaire, association OKR ou objectif journalier n’est copiée. '+noteHorizon(horizon);signatureData=[p,x,next];dates=[from];apply=()=>{const id=uid();if(db.projects.some(q=>q.actions.some(y=>y.id===id)))throw Error('Identifiant déjà utilisé.');if(replace)x.until=now;p.actions.push({...next,id});};
   }
  }
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 const title=hmActionSpec_(a.kind).title;apply();
 return {state,view:{title,before,after,dates,warning,summary:title+' · '+after.name}};
}

function hmAutonomyPilotStep_(state,raw,n,now,seed){
 const a=hmPilotAgentDraft_(raw);if(!a)throw Error('Proposition invalide. Vérifie le projet, l’action, les dates et les horaires.');
 const db=state.dailyPilot||{projects:[],logs:{}},norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase(),kind=a.kind,find=(rows,name,label)=>{const found=rows.filter(x=>norm(x.name??x.label)===norm(name));if(found.length!==1)throw Error(found.length?'Plusieurs '+label+' correspondent. Utilise un intitulé non ambigu.':label+' introuvable.');return found[0];};
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text}))});
 const slotText=x=>x.time?x.time+(x.end?' – '+x.end:' (fin non précisée)'):'Sans horaire';
 const safeCalendar=(date,fn)=>fn(hmOrgCalendar_(state,date));
 const clash=(date,time,end,exclude='')=>{if(!time)return;hmAutonomyCheckSlot_(state,{date,time,end},n,now,new Set(exclude?[exclude]:[]));};
 let p=null,x=null,r=null,m=null,before=null,after=null,warning=null,signatureData=[];
 if(kind==='create_pilot_project'){
  if(db.projects.length>=100)throw Error('Limite de projets atteinte.');if(db.projects.some(y=>norm(y.name)===norm(a.projectName)))throw Error('Un projet porte déjà ce nom.');
  after=card('Nouveau projet',a.projectName,['Domaine : '+a.domain]);signatureData=[db.projects.map(y=>[y.id,y.name,y.domain])];
 }else{
  p=find(db.projects,a.projectName,'Projet');
  if(kind==='create_pilot_action'){
   if(p.actions.length>=500)throw Error('Limite d’actions atteinte.');if(a.from<n)throw Error('Choisis un début à partir d’aujourd’hui.');
   if(p.actions.some(y=>norm(y.label)===norm(a.actionLabel)))throw Error('Une action porte déjà ce nom dans le projet.');
   if(a.time){for(let d=a.from;d<=a.until;d=new Date(Date.parse(d)+86400000).toISOString().slice(0,10))clash(d,a.time,a.end);}
   after=card('Nouvelle action',a.actionLabel,[p.name,'Début : '+a.from,'Fin : '+(a.until||'sans date de fin'),a.repeat==='daily'?'Chaque jour':'Une seule journée',slotText(a),a.main?'Prioritaire':'Normale']);
   warning=a.time?'Les activités sans horaire ne bloquent pas de créneau. Vérification des dates de la période demandée.':'Action sans horaire. Elle ne réserve aucun créneau.';
   signatureData=[p];
  }else if(kind==='set_pilot_project_metric'){
   m=find((state.okrCascade||[]).filter(y=>y.domain===p.domain),a.metricName,'Indicateur du même domaine');
   const linked=p.metrics.includes(m.id);if(linked===(a.linkMode==='link'))throw Error('Cette association est déjà dans l’état demandé.');if(!linked&&p.metrics.length>=100)throw Error('Limite d’indicateurs atteinte.');
   before=card('Avant',p.name,[m.name,linked?'Associé au projet':'Non associé']);after=card('Après',p.name,[m.name,a.linkMode==='link'?'Associé au projet':'Détaché du projet']);warning='Cette opération ne modifie ni les résultats numériques ni les liens de comptage des actions.';signatureData=[p.metrics,m.id,m.domain];
  }else{
   const matches=p.actions.filter(y=>norm(y.label)===norm(a.actionLabel)),dated=a.date?matches.filter(y=>y.from<=a.date&&(!y.until||a.date<=y.until)):matches,active=dated.filter(y=>y.from<=n&&(!y.until||n<=y.until));x=find(!a.date&&active.length===1?active:dated,a.actionLabel,'Action');
   if(['complete_pilot_action','reopen_pilot_action','set_pilot_slot'].includes(kind)){
    r=hmPilotScheduleRows(state,a.date).find(y=>y.project.id===p.id&&y.action.id===x.id);
    if(!r||!r.action.source||r.action.historical)throw Error('Occurrence absente ou historique.');
    const log=db.logs?.[a.date]?.[x.id],proof=state.deliveryProofs?.[r.key];
    before=card('Avant',x.label,[p.name,a.date,slotText(r.action),r.done?'Validée':'Non validée']);
    if(kind==='set_pilot_slot'){
     if(a.date<n||r.done||log||proof||state.checks[r.key])throw Error('Occurrence passée ou protégée par une validation, un journal ou une preuve.');
     if((r.action.time||'')===a.time&&(r.action.end||'')===a.end)throw Error('Aucun changement de créneau.');
     clash(a.date,a.time,a.end,r.key);
     after=card('Après',x.label,[p.name,a.date,slotText(a),'Une seule occurrence']);warning='Les autres jours et leurs horaires restent inchangés.';
    }else{
     if(a.date>n)throw Error('Impossible de valider une occurrence future.');
     if(log&&(log.project!==p.id||log.label!==x.label))throw Error('Journal incompatible : vérification manuelle nécessaire.');
     if(r.done===(kind==='complete_pilot_action'))throw Error('Aucun changement de validation.');
     after=card('Après',x.label,[p.name,a.date,kind==='complete_pilot_action'?'Validée':'Non validée']);
     warning='Le journal quotidien et la date de validation seront synchronisés. Les preuves restent conservées.';
    }
    signatureData=[p.id,x,r.key,log||null,!!proof,state.checks[r.key]??null,state.deliveryDates?.[r.key]||''];
   }else if(kind==='stop_pilot_action'){
    if(x.repeat!=='daily'||x.from>n||x.until&&x.until<=n)throw Error('Cette action ne peut pas être arrêtée après aujourd’hui.');
    const prefix='pilot:',suffix=':'+encodeURIComponent(p.id)+':'+encodeURIComponent(x.id);
    if(Object.keys(state.deliveryProofs||{}).some(k=>k.startsWith(prefix)&&k.endsWith(suffix)&&k.slice(6,16)>n))throw Error('Des preuves futures sont liées à cette action.');
    before=card('Avant',x.label,[p.name,'Fin : '+(x.until||'sans date de fin')]);after=card('Après',x.label,[p.name,'Dernière occurrence : '+n]);warning='Les occurrences jusqu’à aujourd’hui et leur historique sont conservés ; les futures ne seront plus générées.';signatureData=[p.id,x];
   }else if(kind==='set_pilot_reminder'){
    const text=a.messageMode==='keep'?hmNoticeText(x.alertText):hmNoticeText({title:a.alertTitle,body:a.alertBody});
    if((x.alertAt||'default')===a.alertAt&&JSON.stringify(hmNoticeText(x.alertText))===JSON.stringify(text))throw Error('Rappel déjà configuré.');
    before=card('Avant',x.label,[p.name,'Rappel : '+(x.alertAt||'default')]);after=card('Après',x.label,[p.name,'Rappel : '+a.alertAt,...(text.title?[text.title]:[]),...(text.body?[text.body]:[])]);warning='Le rappel de base est modifié. Les exceptions et règles de rappel déjà enregistrées restent prioritaires.';signatureData=[p.id,x.alertAt,x.alertText,text];
   }else if(kind==='link_pilot_action_metric'){
    m=find((state.okrCascade||[]).filter(y=>y.domain===p.domain),a.metricName,'Indicateur du même domaine');
    const links=m.actionLinks||[];if(a.from<m.since||a.from>n||links.length>=100||links.some(l=>l.kind==='pilot'&&l.id===x.id&&(!l.until||l.until>=a.from)))throw Error('Date de suivi invalide ou lien déjà actif.');
    before=card('Avant',x.label,[p.name,'Indicateur : '+m.name,'Pas de lien actif sur la période demandée']);after=card('Après',x.label,[p.name,'Indicateur : '+m.name,'Suivi à partir du '+a.from,'Une action par occurrence']);warning='Le lien peut recalculer les taux historiques de cet indicateur à partir de la date choisie. Les résultats numériques restent inchangés.';signatureData=[p.id,x.id,m.id,m.since,links];
   }
  }
 }
 if(!after)throw Error('Action non prise en charge.');
 const title=hmActionSpec_(kind).title;hmAutonomyPilotMutate_(state,{a,p,x,r,m,currentDay:n});
 return {state,view:{title:title+' · '+(a.actionLabel||a.projectName),before,after,dates:[],warning,summary:title+' · '+a.projectName+(a.actionLabel?' · '+a.actionLabel:'')}};
}

function hmAutonomyPilotMutate_(state,plan){const {a,p,x,r,m}=plan,kind=a.kind;if(kind==='set_pilot_slot'){x.slots=x.slots||{};x.slots[a.date]={time:a.time,end:a.end};}
  else if(kind==='stop_pilot_action')x.until=plan.currentDay;
  else if(kind==='set_pilot_reminder'){x.alertAt=a.alertAt;x.alertText=a.messageMode==='keep'?hmNoticeText(x.alertText):hmNoticeText({title:a.alertTitle,body:a.alertBody});}
  else if(kind==='set_pilot_project_metric')p.metrics=a.linkMode==='link'?[...p.metrics,m.id]:p.metrics.filter(id=>id!==m.id);
  else if(kind==='link_pilot_action_metric')m.actionLinks=[...(m.actionLinks||[]),{kind:'pilot',id:x.id,label:(p.name+' - '+x.label).slice(0,200),mode:'occurrence',from:a.from}];}

function hmAutonomyReviewStep_(state,raw,today){
 const a=hmReviewDraft_(raw);if(!a)throw Error('Proposition invalide.');
 if(a.date>today)throw Error('Choisis une période déjà commencée.');
 const route={D:5,W:13,M:14,Y:15}[a.scope],r=hmCascadeRange(a.scope,a.date),key=[route,r.start,r.end,a.domain].join('|'),old=state.reviews[key]||{},snap=state.reportSnapshots?.[key],kind=a.kind;
 const title=hmActionSpec_(kind).title,heading=r.start+(r.start===r.end?'':' – '+r.end)+' · '+a.domain;
 const card=(h,lines)=>({heading:h,name:heading,lines:lines.map(text=>({text:String(text)}))}),reviewLines=o=>['Réussites : '+(o.rpWin||'Non renseigné'),'Obstacles : '+(o.rpBlock||'Non renseigné'),'Prochaine action : '+(o.rpNextAction||'Non renseignée')];
 let before=card('Avant',[snap?'Clôturé le '+snap.closedAt:'Ouvert',...reviewLines(old)]),after,warning,apply,signatureData=[old,snap||null];
 if(kind==='set_performance_review'||kind==='set_performance_correction'){
  if(snap)throw Error('Bilan clôturé. Rouvre-le avant de modifier la revue.');
  const next=kind==='set_performance_review'?{...old,rpWin:a.win||old.rpWin||'',rpBlock:a.block||old.rpBlock||'',rpNextAction:a.nextAction||old.rpNextAction||''}:{...old,rpNextAction:a.text};
  if(JSON.stringify(next)===JSON.stringify(old))throw Error('Aucun changement.');
  after=card('Après',reviewLines(next));warning='Les champs non fournis et les indicateurs calculés sont conservés. Une action corrective est une note de revue, pas une mission planifiée.';apply=()=>{state.reviews[key]=next;};
 }else if(kind==='reopen_performance_review'){
  if(!snap)throw Error('Bilan déjà ouvert.');
  after=card('Après',['Bilan ouvert',...reviewLines(old)]);warning='Le rapport figé sera retiré. Les résultats seront recalculés à partir des données actuelles ; la revue écrite sera conservée.';apply=()=>{delete state.reportSnapshots[key];};
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 apply();return {state,view:{title,before,after,dates:[],warning,summary:title+' · '+heading}};
}

function hmAutonomyNoticeStep_(state,raw){
 const a=hmNoticeAgentDraft_(raw);if(!a)throw Error('Proposition invalide.');
 const kind=a.kind,defaults={enabled:false,details:false,internal:true,mission:15,appointment:30,routine:5,finance:1440},prefs={...defaults,...state.notifications},labels={enabled:'Rappels push',internal:'Notifications internes',details:'Afficher le texte sur écran verrouillé',mission:'Missions',appointment:'Rendez-vous',routine:'Routines',finance:'Échéances financières'};
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),title=hmActionSpec_(kind).title;
 let before,after,warning,signatureData,apply;
 if(kind==='set_notification_switch'||kind==='set_notification_lead'){
  const key=a.preference||a.category,old=prefs[key],next=kind==='set_notification_switch'?a.enabled:a.minutes;
  if(old===next)throw Error('Préférence déjà configurée.');
  const display=v=>typeof v==='boolean'?(v?'Activé':'Désactivé'):v+' min avant'+(key==='finance'?' 09:00':'');
  before=card('Avant',labels[key],[display(old)]);after=card('Après',labels[key],[display(next)]);
  warning=key==='details'&&next?'Les textes de notification pourront être visibles sur l’écran verrouillé.':key==='enabled'&&next?'Ce réglage n’accorde aucune permission navigateur et n’associe aucun appareil.':'Les rappels personnalisés et les autres préférences restent inchangés.';
  signatureData=[key,old,next];apply=()=>{state.notifications={...state.notifications,[key]:next};};
 }else throw Error('Notification hors du périmètre de simulation.');
 apply();return {state,view:{title,before,after,dates:[],warning,summary:title+' · '+after.name}};
}

function hmAutonomyDeliverableStep_(state,raw,today,seed){
 const a=hmDeliverableAgentDraft_(raw);if(!a)throw Error('Proposition invalide.');
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase(),kind=a.kind;
 const structural=['add_mission_deliverable','rename_mission_deliverable','remove_mission_deliverable'].includes(kind),pool=!structural&&a.targetDate?hmOrgCalendar_(state,a.targetDate):state.calendarEvents;const found=pool.filter(e=>!state.deletedMissionIds.includes(e.id)&&norm(e.name)===norm(a.targetName)&&(!a.targetDate||e.date===a.targetDate));
 if(found.length!==1)throw Error(found.length?'Plusieurs missions correspondent. Précise la date exacte.':'Mission enregistrée introuvable.');
 const e=found[0];if((e.base||e.pilot||/^(base\d+|routine-|pilot:)/.test(e.id))&&(structural||!a.targetDate)||!e.items?.length||e.items.some(i=>!Array.isArray(i)||typeof i[0]!=='string'||typeof i[1]!=='string'||!i[0]||['__proto__','constructor','prototype'].includes(i[0])))throw Error('Mission générée ou protégée. Utilise son module.');
 const matches=e.items.filter(i=>norm(i[1])===norm(a.itemLabel)),ids=e.items.map(i=>i[0]);
 if(new Set(ids).size!==ids.length||[...state.calendarEvents,...pool].some(other=>other.id!==e.id&&!state.deletedMissionIds.includes(other.id)&&other.items?.some(i=>ids.includes(i[0]))))throw Error('Identifiants de livrables ambigus. Vérification manuelle nécessaire.');
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text}))}),description=[e.name,e.date||'Sans date'];
 let item=null,id=null,proof=null,before=null,after=null,warning=null,nextProof=null;
 const proofText=p=>[...(p.note?['Note : '+p.note]:[]),...(p.url?['Lien : '+p.url]:[]),...(p.file?['Pièce jointe : '+p.file.name]:[])];
 const describeProof=p=>proofText(p).length?proofText(p):['Aucune preuve'];
 if(kind==='add_mission_deliverable'){
  if(matches.length)throw Error('Un livrable porte déjà ce nom dans la mission.');
  if(e.date&&e.date<today||e.items.some(([id])=>state.checks[id]||state.deliveryDates?.[id]||state.deliveryProofs?.[id]))throw Error('Mission passée ou contenant des validations/preuves : ajout conversationnel bloqué pour préserver son historique.');
  if(e.items.length>=100)throw Error('Limite de 100 livrables par mission.');
  before=card('Avant',e.name,[...description,e.items.length+' livrable(s)']);
  after=card('Après',a.itemLabel,[...description,(e.items.length+1)+' livrable(s)','Nouveau livrable non validé']);
  warning='Seule cette occurrence est modifiée, y compris si elle appartient à une série.';
 }else{
  if(matches.length!==1)throw Error(matches.length?'Plusieurs livrables correspondent. Utilise le module manuel.':'Livrable introuvable.');
  item=matches[0];id=item[0];proof=state.deliveryProofs?.[id]||{};
  const done=!!state.checks[id],protectedItem=done||!!state.deliveryDates?.[id]||!!(proof.note||proof.url||proof.file);
  if(kind==='rename_mission_deliverable'||kind==='remove_mission_deliverable'){
   if(protectedItem||e.date&&e.date<today)throw Error('Livrable validé, avec preuve, date de validation ou mission passée : modification structurelle bloquée.');
   if(kind==='rename_mission_deliverable'){
    if(norm(a.newLabel)===norm(item[1])&&a.newLabel===item[1])throw Error('Intitulé inchangé.');
    if(e.items.some(i=>i[0]!==id&&norm(i[1])===norm(a.newLabel)))throw Error('Ce nouvel intitulé existe déjà.');
    before=card('Avant',item[1],description);after=card('Après',a.newLabel,[...description,'Identifiant conservé']);
   }else{
    if(e.items.length===1)throw Error('Une mission doit conserver au moins un livrable.');
    before=card('Avant',item[1],[...description,e.items.length+' livrable(s)']);after=card('Après','Livrable retiré',[...description,(e.items.length-1)+' livrable(s) conservé(s)']);
   }
   warning='Seule cette occurrence est modifiée. Les autres livrables et leurs preuves restent inchangés.';
  }else{
   if(typeof proof.note==='string'&&proof.note.length>2000||typeof proof.url==='string'&&proof.url.length>2048)throw Error('Preuve existante trop longue pour une confirmation complète : utilise le module manuel.');
   nextProof={...proof};
   if(kind==='set_deliverable_note'){if(proof.note===a.note)throw Error('Note inchangée.');nextProof.note=a.note;}
   else if(kind==='set_deliverable_url'){const u=hmAutonomySafeUrl_(a.url);if(!u)throw Error('Lien HTTP ou HTTPS invalide.');if(proof.url===u)throw Error('Lien inchangé.');nextProof.url=u;}
   else if(kind==='remove_deliverable_proof'){
    const keys=a.proofKind==='all'?['note','url','file']:[a.proofKind];if(!keys.some(k=>!!proof[k]))throw Error('Aucune preuve de ce type à retirer.');for(const k of keys)delete nextProof[k];
   }else throw Error('Action non prise en charge.');
   before=card('Avant',item[1],[...description,...describeProof(proof)]);after=card('Après',item[1],[...description,...describeProof(nextProof),]);
   warning=kind==='remove_deliverable_proof'?'Retrait explicite des justificatifs sélectionnés. La validation et sa date restent inchangées.':'Le justificatif est fourni par toi, non vérifié par HUMBLE AI. Les autres preuves et la validation restent inchangées.';
  }
 }
 const title=hmActionSpec_(kind).title;
 hmAutonomyDeliverableMutate_(state,{a,e,id,nextProof},seed);return {state,view:{title:title+' · '+a.itemLabel,before,after,dates:[],warning,summary:title+' · '+e.name+' · '+a.itemLabel}};
}

function hmAutonomyDeliverableMutate_(state,p,seed){const {a,e,id,nextProof}=p;if(a.kind==='add_mission_deliverable'){
   const newId=e.id+'-'+seed;
   if(state.calendarEvents.some(x=>x.items?.some(i=>i[0]===newId))||Object.hasOwn(state.checks,newId)||Object.hasOwn(state.deliveryProofs||{},newId))throw Error('Identifiant déjà utilisé.');
   e.items=[...e.items,[newId,a.itemLabel]];
  }else if(a.kind==='rename_mission_deliverable')e.items=e.items.map(i=>i[0]===id?[id,a.newLabel]:i);
  else if(a.kind==='remove_mission_deliverable'){e.items=e.items.filter(i=>i[0]!==id);delete state.checks[id];if(state.deliveryDates)delete state.deliveryDates[id];if(state.deliveryProofs)delete state.deliveryProofs[id];}
  else {state.deliveryProofs=state.deliveryProofs||{};if(nextProof.note||nextProof.url||nextProof.file||Object.keys(nextProof).some(k=>!['note','url','file'].includes(k)))state.deliveryProofs[id]=nextProof;else delete state.deliveryProofs[id];}}

function hmAutonomyDomain_(state,e){return state.missionDomains?.[e.id]||e.domain||(e.type==='Routine'?'work':'other');}
function hmAutonomySeriesKey_(state,e){if(!e)return '';if(e.series)return e.series;if(state.calendarEvents.some(x=>x.series===e.id&&x.id!==e.id&&!state.deletedMissionIds.includes(x.id)))return e.id;const m=/^(.+)-(\d{4}-\d{2}-\d{2})$/.exec(e.id);return m&&state.calendarEvents.some(x=>x.series===m[1]&&!state.deletedMissionIds.includes(x.id))?m[1]:'';}
function hmAutonomySeries_(state,e){const key=hmAutonomySeriesKey_(state,e);return key?state.calendarEvents.filter(x=>!state.deletedMissionIds.includes(x.id)&&(x.id===e.id||x.series===key)):[e];}
function hmAutonomyGoalRows_(state,date){return date?state.vision.objectives.filter(x=>x.period==='W:'+hmCascadeRange('W',date).start):[];}
function hmAutonomyCalendarProtected_(state,e){return (e.items||[]).some(([id])=>state.checks?.[id]||state.deliveryDates?.[id]||state.deliveryProofs?.[id])||!!hmTimeClosure_(state,e);}
function hmAutonomyCalendarExtraStep_(state,a,today,now,seed,created){
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))}),title=hmActionSpec_(a.kind).title,norm=hmCalendarNormalizeName_;
 if(a.kind==='create_exact_series'){
  const id='cal-'+seed;
  if(a.type==='Routine'||a.dates.some(d=>d<today||d>hmOrgAdd_(today,20)))throw Error('Série hors horizon J+20 ou routine réservée au module dédié.');
  const rows=a.dates.map((date,i)=>{const rid=i?id+'-'+date:id;return {id:rid,name:a.name,date,time:a.time,end:a.end,type:a.type,domain:a.domain,priority:a.priority,goal:'',projectId:'',dailyGoal:'',alertAt:'default',alertText:{},series:id,items:[[rid+'-0',a.item]]};});
  for(const e of rows){hmAutonomyCheckSlot_(state,e,today,now);if(state.calendarEvents.some(x=>x.id===e.id)||state.deletedMissionIds.includes(e.id))throw Error('Identifiant déjà utilisé.');const total=(created.get(e.date)||0)+hmOrgMinute_(e.end)-hmOrgMinute_(e.time);if(total>240)throw Error('Plus de 4 heures de nouvelles missions le '+e.date+'.');created.set(e.date,total);}
  state.calendarEvents.push(...rows);return {state,view:{title,before:null,after:card('Nouvelle série',a.name,rows.map(e=>e.date+' · '+e.time+' – '+e.end+' · '+e.items[0][1])),summary:rows.length+' occurrences · '+a.name,warning:'Toutes les dates exactes et les conflits sont vérifiés.'}};
 }
 const found=state.calendarEvents.filter(e=>!state.deletedMissionIds.includes(e.id)&&!e.base&&!e.pilot&&!/^(base\d+|routine-|pilot:)/.test(e.id)&&norm(e.name)===norm(a.targetName)&&(!a.targetDate||e.date===a.targetDate));
 if(found.length!==1)throw Error(found.length?'Mission ambiguë. Précise la date.':'Mission introuvable.');
 const e=found[0];
 if(!e.date||e.date<today)throw Error('Choisis une mission actuelle ou future.');
 if(a.kind==='set_mission_goal'){
  if(hmAutonomyCalendarProtected_(state,e)||state.calendarLinks?.[e.id])throw Error('Association historique ou protégée.');
  const matches=a.goalMode==='link'?hmAutonomyGoalRows_(state,e.date).filter(o=>norm(o.name)===norm(a.goalName)&&o.domain===hmAutonomyDomain_(state,e)&&e.date<=o.due):[];
  if(a.goalMode==='link'&&matches.length!==1)throw Error('Objectif hebdomadaire compatible introuvable ou ambigu.');
  const next=matches[0]?.id||'',old=e.goal||'';if(next===old)throw Error('Association inchangée.');
  const before=card('Avant',e.name,[state.vision.objectives.find(o=>o.id===old)?.name||'Aucun objectif']);e.goal=next;
  return {state,view:{title,before,after:card('Après',e.name,[matches[0]?.name||'Aucun objectif']),summary:title+' · '+e.name}};
 }
 if(a.kind==='set_mission_reminder'){
  const key=hmAutonomySeriesKey_(state,e),targets=a.scope==='future'&&key?hmAutonomySeries_(state,e).filter(x=>x.date>=e.date&&x.date>=today):a.scope==='one'?[e]:[];
  if(!targets.length)throw Error('Cette mission ne possède pas de série future.');
  const old=targets.map(x=>({date:x.date,at:hmAlertChoice(state,x.id,x.alertAt),text:hmNoticeChoice(state,x.id,x.alertText)})),text=a.messageMode==='keep'?old[0].text:hmNoticeText({title:a.alertTitle,body:a.alertBody});
  if(a.messageMode==='keep'&&old.some(x=>JSON.stringify(x.text)!==JSON.stringify(text)))throw Error('Textes de rappel différents : précise un texte commun ou une occurrence.');
  if(old.every(x=>x.at===a.alertAt&&JSON.stringify(x.text)===JSON.stringify(text)))throw Error('Rappel inchangé.');
  for(const x of targets){x.alertAt=a.alertAt;x.alertText={...text};if(state.notifications?.at)delete state.notifications.at[x.id];if(state.notifications?.texts)delete state.notifications.texts[x.id];}
  return {state,view:{title,before:card('Avant',e.name,old.map(x=>x.date+' · '+x.at+' · '+[x.text.title,x.text.body].filter(Boolean).join(' · '))),after:card('Après',e.name,targets.map(x=>x.date+' · '+a.alertAt+' · '+[text.title,text.body].filter(Boolean).join(' · '))),summary:title+' · '+targets.length+' occurrence(s)'}};
 }
 throw Error('Contrat de calendrier non pris en charge.');
}

function hmAutonomyFlexibleStep_(state,raw,today,clock,seed,created){
 const a=hmCalendarFlexibleDraft_(raw);if(!a)throw Error('Proposition invalide ou synchronisation non confirmée.');
 const now={day:today,time:clock},norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
 const same=(x,y)=>norm(x)===norm(y),active=state.calendarEvents.filter(e=>!state.deletedMissionIds.includes(e.id)),historical=e=>!e.pilot&&(e.base||/^(base\d+|routine-)/.test(e.id)||(hmOwnerLegacy_().extra||[]).some(x=>x.id===e.id));
 const canonical=d=>hmOrgCalendar_(state,d);
 const find=(rows,label,what,field='name')=>{const m=rows.filter(x=>same(x[field],label));if(m.length!==1)throw Error(m.length?'Plusieurs '+what+' correspondent. Précise la date ou le nom.':what+' introuvable.');return m[0];};
 const protectedEvent=e=>hmAutonomyCalendarProtected_(state,e);
 const bound=e=>!!(e.goal||e.projectId||e.dailyGoal||state.calendarLinks?.[e.id]);
 const checkSlot=(e,old,excluded,others=[])=>hmAutonomyCheckSlot_(state,e,today,clock,excluded,others);
 const card=(heading,name,lines)=>({heading,name,lines:lines.map(text=>({text:String(text)}))});
 const describe=e=>[e.date||'Sans date',e.time?e.time+(e.end?' – '+e.end:' (fin non précisée)'):'Sans horaire',e.type+' · '+(e.priority||'normal'),...(e.items||[]).map(x=>'Livrable : '+x[1]),...(e.goal?['Objectif : '+(state.vision.objectives.find(x=>x.id===e.goal)?.name||e.goal)]:[])];
 let before=null,after=null,warning=null,dates=[],sig=[],apply;
 if(a.kind==='create_flexible_mission'){
  if(a.type==='Routine'||a.date&&a.date>hmOrgAdd_(today,20))throw Error('Routine ou date hors horizon J+20.');
  if(a.date&&a.date<now.day)throw Error('Choisis une date à partir d’aujourd’hui ou une mission sans date.');
  const entry={name:a.name,date:a.date,time:a.time,end:a.end,type:a.type,domain:a.domain,priority:a.priority,goal:'',projectId:'',dailyGoal:'',alertAt:'default',alertText:{},series:'',items:a.items.map(t=>['',t])};
  checkSlot(entry,null,new Set());if(entry.time){const start=hmOrgMinute_(entry.time),end=hmOrgMinute_(entry.end),total=(created.get(entry.date)||0)+(end===null?30:end-start);if(total>240)throw Error('Plus de 4 heures de nouvelles missions le '+entry.date+'.');created.set(entry.date,total);}after=card('Nouvelle mission',entry.name,describe(entry));dates=a.date?[a.date]:[];sig=[entry];warning=!a.time?'Aucun créneau horaire réservé.':!a.end?'Heure de fin non précisée ; le calendrier utilise une durée estimée.':null;
  apply=()=>{const id='cal-'+seed;if(state.calendarEvents.some(e=>e.id===id)||state.deletedMissionIds.includes(id))throw Error('Identifiant déjà utilisé.');state.calendarEvents.push({...entry,id,items:a.items.map((v,i)=>[id+'-'+i,v])});};
 }else{
  const generated=a.kind==='set_historical_goal'||a.kind==='delete_historical_occurrence';
  const pool=generated?canonical(a.targetDate).filter(historical):active.filter(e=>!historical(e)&&(!a.targetDate||e.date===a.targetDate));
  const e=find(pool,a.targetName,'Mission');
  if(!e.items?.length||e.items.some(i=>!Array.isArray(i)||typeof i[0]!=='string'||typeof i[1]!=='string'))throw Error('Mission non vérifiable.');
  if(a.kind==='edit_calendar_mission'){
   const series=hmAutonomySeriesKey_(state,e);if(a.scope!=='one'&&!series)throw Error('Cette mission ne fait pas partie d’une série.');
   const targets=(a.scope==='one'?[e]:hmAutonomySeries_(state,e).filter(x=>x.date>=now.day&&(a.scope==='all'||x.date>=e.date))).sort((x,y)=>x.date.localeCompare(y.date)||x.id.localeCompare(y.id));
   if(!targets.length||targets.length>367||targets.some(historical))throw Error('Portée de modification invalide.');
   const changes=targets.map(x=>{
    const next={...x};for(const k of ['name','type','priority'])if(a[k])next[k]=a[k];
    if(a.scheduleMode==='clear_time'){next.time='';next.end='';}
    else if(a.scheduleMode==='clear_date'){if(series||bound(x))throw Error('Détache d’abord cette mission de sa série ou de ses objectifs.');next.date='';next.time='';next.end='';}
    else if(a.scheduleMode==='set'){if(a.date)next.date=a.date;if(a.time){next.time=a.time;next.end=a.end;} }
    const scheduleChanged=next.date!==x.date||next.time!==x.time||next.end!==x.end;
    if(next.date!==x.date&&bound(x))throw Error('Date liée à un objectif ou à un projet : '+x.name);
    if(scheduleChanged&&(protectedEvent(x)||x.date&&x.date<now.day||next.date&&next.date<now.day))throw Error('Créneau historique ou protégé : '+x.name+' '+x.date);
    if(next.type!==x.type&&protectedEvent(x))throw Error('Type historique protégé : '+x.name);
    if(next.date===''&&next.time)throw Error('Une heure exige une date.');
    return {old:x,next,scheduleChanged};
   });
   const actual=changes.filter(x=>JSON.stringify(x.old)!==JSON.stringify(x.next));if(!actual.length)throw Error('Aucun changement.');
   const excluded=new Set(actual.filter(x=>x.scheduleChanged).map(x=>x.old.id));
   const changedSlots=actual.filter(x=>x.scheduleChanged).map(x=>x.next);
   for(const x of actual)if(x.scheduleChanged)checkSlot(x.next,x.old,excluded,changedSlots);
   // Display the actual changed fields for every occurrence; never conceal heterogeneous rows.
   const line=x=>[x.date||'Sans date',x.name,x.time?x.time+(x.end?'–'+x.end:' (fin estimée)'):'Sans horaire',x.type,x.priority||'normal'].join(' · ');
   before=card('Avant',e.name,actual.map(x=>line(x.old)));after=card('Après',a.name||e.name,actual.map(x=>line(x.next)));dates=[...new Set(actual.map(x=>x.next.date).filter(Boolean))].sort();
   warning='Seuls les champs affichés et demandés changent. Identifiants, livrables, liens, preuves et validations conservés. Les occurrences passées hors sélection restent intactes.';
   sig=actual.map(x=>[x.old,x.next,x.old.items.map(([id])=>[id,!!state.checks[id],!!state.deliveryProofs?.[id],state.deliveryDates?.[id]||''])]);
   apply=()=>{const m=new Map(actual.map(x=>[x.old.id,x.next]));state.calendarEvents=state.calendarEvents.map(x=>m.get(x.id)||x);};
  }else if(a.kind==='set_calendar_project_goal'){
   if(protectedEvent(e)||e.date&&e.date<now.day)throw Error('Association historique protégée.');
   const projects=(state.dailyPilot?.projects||[]).filter(p=>p.domain===hmAutonomyDomain_(state,e)),paths=state.traguardo||[],oldProject=e.projectId||'',oldPath=e.dailyGoal||'';
   const projectId=a.projectMode==='keep'?oldProject:a.projectMode==='unlink'?'':find(projects,a.projectName,'Projet').id;
   const project=projects.find(p=>p.id===projectId),eligible=paths.filter(p=>project?.paths?.includes(p.id)&&p.domain===hmAutonomyDomain_(state,e)&&(!e.date||p.date===e.date));
   const pathId=a.dailyGoalMode==='keep'?oldPath:a.dailyGoalMode==='unlink'?'':find(eligible.filter(p=>!a.pathDate||p.date===a.pathDate),a.pathName,'Parcours Traguardo','title').id;
   if(projectId&&!project||pathId&&!eligible.some(p=>p.id===pathId))throw Error('Projet ou objectif journalier incompatible. Demande explicitement de remplacer ou détacher le lien.');
   if(projectId===oldProject&&pathId===oldPath)throw Error('Association inchangée.');
   const label=(p,g)=>['Projet : '+((state.dailyPilot?.projects||[]).find(x=>x.id===p)?.name||'Aucun'),'Objectif journalier : '+(paths.find(x=>x.id===g)?.title||'Automatique / aucun lien explicite')];
   before=card('Avant',e.name,label(oldProject,oldPath));after=card('Après',e.name,label(projectId,pathId));dates=e.date?[e.date]:[];sig=[e,project||null,eligible,pathId];apply=()=>{state.calendarEvents=state.calendarEvents.map(x=>x.id===e.id?{...x,projectId,dailyGoal:pathId}:x);};
  }else if(a.kind==='set_historical_goal'){
   // Only the canonical base/routine link supported by the manual calendar. Never rewrite a generated event.
   if(!e.base||protectedEvent(e))throw Error('Mission historique protégée ou non compatible avec ce lien.');
   const old=state.calendarLinks[e.id]||'',g=a.goalMode==='link'?find(hmAutonomyGoalRows_(state,e.date).filter(x=>x.domain===hmAutonomyDomain_(state,e)&&e.date<=x.due),a.goalName,'Objectif hebdomadaire compatible'):null,next=g?.id||'';
   if(old===next)throw Error('Association inchangée.');
   before=card('Avant',e.name,[e.date,state.vision.objectives.find(x=>x.id===old)?.name||'Aucun objectif']);after=card('Après',e.name,[e.date,g?.name||'Aucun objectif']);sig=[e,old,g];dates=[e.date];apply=()=>{if(next)state.calendarLinks[e.id]=next;else delete state.calendarLinks[e.id];};
  }else throw Error('Suppression réservée au LOT 7.');
 }
 if(!after||!apply)throw Error('Action non prise en charge.');
 const title=hmActionSpec_(a.kind).title;apply();
 return {state,view:{title,before,after,dates,warning,summary:title+' · '+after.name}};
}
