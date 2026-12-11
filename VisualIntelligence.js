// V106 - Typed visual reports. Model selects a report; server owns all values.
const HMG_VISUAL_KINDS_=Object.freeze(['none','finance_summary','finance_flow','finance_categories','performance','calendar','objectives']);
const HMG_VISUAL_FORMATS_=Object.freeze(['text','eur','count','percent','minutes']);
function hmVisualIntentFields_(){return {dataRequired:{type:'boolean'},view:{type:'string',enum:[...HMG_VISUAL_KINDS_]},from:{type:'string'},to:{type:'string'},group:{type:'string',enum:['day','month','year']},scope:{type:'string',enum:['all','personal','business']}};}
function hmVisualIntentValid_(x){
 return x&&typeof x.dataRequired==='boolean'&&HMG_VISUAL_KINDS_.includes(x.view)&&['day','month','year'].includes(x.group)&&['all','personal','business'].includes(x.scope)&&[x.from,x.to].every(d=>d===''||hmOrgDay_(d))&&(!x.from||!x.to||x.from<=x.to);
}
function hmVisualPlan_(x){
 if(!x||x.mode!=='question'||!x.view||x.view==='none')return null;
 const mod={finance_summary:['finance'],finance_flow:['finance'],finance_categories:['finance'],performance:['performance'],calendar:['calendar','missions'],objectives:['vision']}[x.view];
 if(!hmVisualIntentValid_(x)||!mod?.includes(x.module)||!x.dataRequired)return null;
 if(!x.from||!x.to)return {invalid:true};
 if(!x.view.startsWith('finance_')&&x.scope!=='all')return null;
 return {kind:x.view,from:x.from,to:x.to,group:x.group,scope:x.scope};
}
function hmVisualText_(s,max=240){return hmAgentClean_(String(s??'')).slice(0,max);}
function hmVisualMoney_(n){if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e12)throw Error('VISUAL_FINANCE_DATA');return Math.round(n*100);}
function hmVisualAdd_(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('VISUAL_FINANCE_DATA');return n;}
function hmVisualPeriod_(from,to,group){
 const key=d=>group==='year'?d.slice(0,4):group==='month'?d.slice(0,7):d;
 const out=[];let d=from;while(d<=to){if(out.length>=366)throw Error('VISUAL_RANGE');out.push(key(d));
  if(group==='day')d=hmOrgAdd_(d,1);else{const y=Number(d.slice(0,4)),m=Number(d.slice(5,7));d=group==='year'?String(y+1).padStart(4,'0')+'-01-01':(m===12?String(y+1).padStart(4,'0')+'-01':String(y).padStart(4,'0')+'-'+String(m+1).padStart(2,'0'))+'-01';}}
 return {keys:out,key};
}
function hmVisualReportData_(snapshot,p,today){
 if(!p||!HMG_VISUAL_KINDS_.includes(p.kind)||p.kind==='none'||!hmOrgDay_(p.from)||!hmOrgDay_(p.to)||p.from>p.to||!['day','month','year'].includes(p.group)||!['all','personal','business'].includes(p.scope))throw Error('VISUAL_RANGE');
 const d=snapshot.state||{},from=p.from,to=p.to,days=(Date.parse(to)-Date.parse(from))/86400000+1,fin=p.kind.startsWith('finance_');
 if(days>(fin?3660:366))throw Error('VISUAL_RANGE');
 if(fin&&to>today)throw Error('VISUAL_FUTURE');
 const labels={personal:'Personnel',business:'Professionnel'},domains={work:'Professionnel',family:'Famille',finance:'Finances',admin:'Administratif',spirit:'Spiritualité',calm:'Calme',study:'Études',health:'Santé',other:'Autre'};
 const col=(label,format='text')=>({label,format}),metric=(label,value,format)=>({label,value,format}),v={v:1,kind:p.kind,title:'',period:from+' — '+to,note:'',revision:String(snapshot.revision??''),columns:[],rows:[],metrics:[],series:[]};
 const series=(column,color)=>({column,color});
 if(fin){
  const scopes=p.scope==='all'?['personal','business']:[p.scope],f=d.finance||{},tx=f.transactions||[];
  if(!Array.isArray(tx))throw Error('VISUAL_FINANCE_DATA');
  const ids=new Set(),valid=[];
  for(const t of tx){
   if(!t||!['personal','business'].includes(t.scope)||!['income','expense'].includes(t.type)||!hmOrgDay_(t.date)||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.amount!=='number'||t.amount<0)throw Error('VISUAL_FINANCE_DATA');
   ids.add(t.id);const cents=hmVisualMoney_(t.amount);if(scopes.includes(t.scope))valid.push({...t,cents});
  }
  const inRange=valid.filter(t=>t.date>=from&&t.date<=to),totals={};
  for(const scope of scopes){
   const all=valid.filter(t=>t.scope===scope),range=inRange.filter(t=>t.scope===scope);let income=0,expense=0,balance=null;
   for(const t of range)if(t.type==='income')income=hmVisualAdd_(income,t.cents);else expense=hmVisualAdd_(expense,t.cents);
   const o=f.openings?.[scope];if(o){if(!hmOrgDay_(o.date))throw Error('VISUAL_FINANCE_DATA');const amount=hmVisualMoney_(o.amount);if(o.date<=to){balance=amount;for(const t of all)if(t.date>=o.date&&t.date<=to)balance=hmVisualAdd_(balance,t.type==='income'?t.cents:-t.cents);}}
   totals[scope]={income,expense,net:hmVisualAdd_(income,-expense),balance,count:range.length};
   for(const [name,value] of [['Entrées',income],['Sorties',expense],['Flux net',totals[scope].net],['Trésorerie au '+to,balance]])v.metrics.push(metric(labels[scope]+' · '+name,value===null?null:value/100,'eur'));
  }
  v.note='EUR · transactions enregistrées, pas de rapprochement bancaire. Le solde initial ne constitue pas un revenu ; trésorerie indisponible sans solde initial applicable. Zéro = aucun mouvement enregistré sur le périmètre, pas une preuve d’absence de mouvement réel.';
  if(p.kind==='finance_summary'){
   v.title='Bilan financier';v.columns=[col('Périmètre'),col('Entrées','eur'),col('Sorties','eur'),col('Flux net','eur'),col('Trésorerie','eur'),col('Transactions','count')];
   v.rows=scopes.map(s=>{const x=totals[s];return [labels[s],x.income/100,x.expense/100,x.net/100,x.balance===null?null:x.balance/100,x.count];});v.series=[series(1,'income'),series(2,'expense')];
  }else if(p.kind==='finance_flow'){
   const bins=hmVisualPeriod_(from,to,p.group),m=new Map(bins.keys.map(k=>[k,Object.fromEntries(scopes.map(s=>[s,[0,0]]))]));
   for(const t of inRange){const x=m.get(bins.key(t.date))[t.scope],i=t.type==='income'?0:1;x[i]=hmVisualAdd_(x[i],t.cents);}
   v.metrics.push(metric('Transactions sur la période',inRange.length,'count'));v.title='Cartographie des flux financiers';v.columns=[col(p.group==='day'?'Date':p.group==='month'?'Mois':'Année')];
   scopes.forEach((s,i)=>{const a=v.columns.length;v.columns.push(col(labels[s]+' · Entrées','eur'),col(labels[s]+' · Sorties','eur'),col(labels[s]+' · Net','eur'));v.series.push(series(a,i?'income2':'income'),series(a+1,i?'expense2':'expense'));});
   v.rows=bins.keys.map(k=>[k,...scopes.flatMap(s=>{const [a,b]=m.get(k)[s];return [a/100,b/100,hmVisualAdd_(a,-b)/100];})]);
  }else{
   v.title='Répartition des dépenses';v.columns=[col('Catégorie'),col('Périmètre'),col('Dépenses','eur'),col('Part des dépenses','percent')];v.series=[series(2,'expense')];
   const groups=new Map();for(const t of inRange.filter(t=>t.type==='expense')){const category=hmVisualText_(t.category||'Non classé',100),key=JSON.stringify([t.scope,category]);groups.set(key,hmVisualAdd_(groups.get(key)||0,t.cents));}
   v.rows=[...groups].map(([key,cents])=>{const [s,c]=JSON.parse(key);return [c,labels[s],cents/100,totals[s].expense?Math.round(cents/totals[s].expense*1000)/10:null];}).sort((a,b)=>b[2]-a[2]);if(v.rows.length>366)throw Error('VISUAL_RANGE');
   v.note+=' Parts calculées séparément pour chaque périmètre.';
  }
 }else if(p.kind==='performance'||p.kind==='calendar'){
  const bins=hmVisualPeriod_(from,to,p.group),map=new Map(bins.keys.map(k=>[k,[0,0,0,0,0]]));let total=0,done=0,items=0,valid=0,planned=0;
  if(p.kind==='calendar'){v.title='Calendrier des missions et rendez-vous';v.columns=[col('Date'),col('Horaire'),col('Intitulé'),col('Domaine'),col('Type'),col('Validation')];}
  const deadline=Date.now()+18000;
  for(let day=from;day<=to;day=hmOrgAdd_(day,1)){
   if(Date.now()>deadline)throw Error('VISUAL_RANGE');
   for(const e of hmOrgCalendar_(d,day)){
    const a=hmOrgMinute_(e.time),b=hmOrgMinute_(e.end),mins=a!==null&&b!==null&&b>a?b-a:0,n=e.items?.length||0,k=e.validatedItems||0,x=map.get(bins.key(day));total++;done+=Number(!!e.validated);items+=n;valid+=k;planned+=mins;x[0]++;x[1]+=Number(!!e.validated);x[2]+=n;x[3]+=k;x[4]+=mins;
    if(p.kind==='calendar'&&v.rows.length<100)v.rows.push([day,[e.time,e.end].filter(Boolean).join(' – ')||'Sans heure',hmVisualText_(e.name,180),domains[e.domain]||hmVisualText_(e.domain,40),hmVisualText_(e.type,40),e.validated?'Validé':'Non validé']);
   }
  }
  const rate=(a,b)=>b?Math.round(1000*a/b)/10:null;
  v.metrics=[metric('Éléments prévus',total,'count'),metric('Validés',done,'count'),metric('Taux de validation',rate(done,total),'percent'),metric('Livrables validés',valid,'count'),metric('Livrables prévus',items,'count'),metric('Temps planifié',planned,'minutes')];
  v.note='Calendrier actif, routines comprises. Validation actuelle, pas historique de validation ; minutes planifiées additionnées, pas heures travaillées. Un élément non validé peut avoir été exécuté.';
  if(p.kind==='performance'){v.title='Évolution des performances';v.columns=[col('Période'),col('Prévus','count'),col('Validés','count'),col('Taux','percent'),col('Livrables prévus','count'),col('Livrables validés','count'),col('Minutes planifiées','minutes')];v.series=[series(1,'neutral'),series(2,'income')];v.rows=bins.keys.map(k=>{const x=map.get(k);return [k,x[0],x[1],rate(x[1],x[0]),x[2],x[3],x[4]];});}
  else if(total>v.rows.length)v.note+=' Liste limitée aux '+v.rows.length+' premiers éléments sur '+total+' ; les indicateurs couvrent la période entière.';
 }else if(p.kind==='objectives'){
  v.title='Vue des objectifs et résultats clés';v.columns=[col('Objectif'),col('Période'),col('Échéance'),col('Domaine'),col('Résultats clés','count'),col('Avancement manuel','percent')];v.series=[series(5,'neutral')];
  const arr=d.vision?.objectives||[],period=o=>{const k=o.period||'';if(/^W:\d{4}-\d{2}-\d{2}$/.test(k)&&hmOrgDay_(k.slice(2)))return [k.slice(2),hmOrgAdd_(k.slice(2),6)];if(/^\d{4}-\d{2}$/.test(k)&&hmOrgDay_(k+'-01')){const a=k+'-01',n=new Date(a+'T12:00:00Z');return [a,new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth()+1,0,12)).toISOString().slice(0,10)];}if(/^\d{4}$/.test(k))return [k+'-01-01',k+'-12-31'];return null;};
  const matches=arr.filter(o=>{const z=period(o);return z&&z[0]<=to&&z[1]>=from;});
  let manual=0,complete=0;
  for(const o of matches.slice(0,100)){const ks=o.krs||[],values=ks.map(k=>(!k.mode||k.mode==='manual')&&[k.start,k.target,k.current].every(Number.isFinite)&&k.start!==k.target?Math.min(100,Math.max(0,100*(k.current-k.start)/(k.target-k.start))):null),pct=values.length&&values.every(x=>x!==null)?Math.round(values.reduce((a,b)=>a+b,0)/values.length*10)/10:null;if(pct!==null){manual++;if(pct===100)complete++;}v.rows.push([hmVisualText_(o.name,180),hmVisualText_(o.period,30),hmVisualText_(o.due,20),domains[o.domain]||hmVisualText_(o.domain,40),ks.length,pct]);}
  v.metrics=[metric('Objectifs sur la période',matches.length,'count'),metric('Avancement manuel calculable (affichés)',manual,'count'),metric('Atteints (manuels affichés)',complete,'count')];
  v.note='Objectifs dont la période chevauche les dates demandées. Avancement uniquement pour les objectifs entièrement à résultats clés manuels ; tiret = aucun calcul fiable pour cet objectif (KR automatiques ou incomplets). Pas de taux global inventé.'+(matches.length>100?' Liste limitée aux 100 premiers objectifs.':'');
 }
 return hmVisualValidate_(v);
}
function hmVisualValidate_(v){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=(x,n)=>typeof x==='string'&&x.length<=n,keys=(x,a)=>obj(x)&&Object.keys(x).length===a.length&&a.every(k=>Object.prototype.hasOwnProperty.call(x,k)),val=(x,f)=>x===null||(f==='text'?str(x,240):typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=Number.MAX_SAFE_INTEGER&&(f!=='percent'||x>=0&&x<=100));
 if(!keys(v,['v','kind','title','period','note','revision','columns','rows','metrics','series'])||v.v!==1||!HMG_VISUAL_KINDS_.includes(v.kind)||v.kind==='none'||!str(v.title,160)||!str(v.period,80)||!str(v.note,1200)||!str(v.revision,80)||!Array.isArray(v.columns)||!v.columns.length||v.columns.length>10||!v.columns.every(c=>keys(c,['label','format'])&&str(c.label,120)&&HMG_VISUAL_FORMATS_.includes(c.format))||!Array.isArray(v.rows)||v.rows.length>366||!v.rows.every(r=>Array.isArray(r)&&r.length===v.columns.length&&r.every((x,i)=>val(x,v.columns[i].format)))||!Array.isArray(v.metrics)||v.metrics.length>12||!v.metrics.every(m=>keys(m,['label','value','format'])&&str(m.label,120)&&HMG_VISUAL_FORMATS_.includes(m.format)&&val(m.value,m.format))||!Array.isArray(v.series)||v.series.length>4||!v.series.every(s=>keys(s,['column','color'])&&Number.isInteger(s.column)&&s.column>0&&s.column<v.columns.length&&v.columns[s.column].format!=='text'&&['income','expense','income2','expense2','neutral'].includes(s.color))||Utilities.newBlob(JSON.stringify(v)).getBytes().length>72000)throw Error('VISUAL_INVALID');
 return v;
}
function hmVisualFormat_(x,f){if(x===null)return 'Non disponible';if(f==='eur')return x.toFixed(2).replace('.',',')+' €';if(f==='percent')return x+' %';if(f==='minutes')return x+' min';return String(x);}
function hmVisualHasData_(v){
 if(!v||!Array.isArray(v.rows)||!Array.isArray(v.metrics)||!v.rows.length||!v.rows.every(Array.isArray)||!v.metrics.every(m=>m&&typeof m==='object'))return false;
 if(v.kind==='objectives'||v.kind==='calendar'||v.kind==='finance_categories')return true;
 if(v.kind==='performance')return v.rows.some(r=>Number.isFinite(r[1])&&r[1]>0);
 if(v.kind==='finance_summary')return v.rows.some(r=>Number.isFinite(r[5])&&r[5]>0||Number.isFinite(r[4]));
 if(v.kind==='finance_flow')return v.metrics.some(m=>m.label==='Transactions sur la période'&&Number.isFinite(m.value)&&m.value>0)||v.rows.some(r=>r.slice(1).some(n=>Number.isFinite(n)&&n!==0));
 return false;
}

function hmVisualAnswer_(v){
 const f=(n,t)=>hmVisualFormat_(n,t),period='Pour la période '+v.period+', ',has=hmVisualHasData_(v);
 let text='';
 if(v.kind==='objectives'){
  const n=v.metrics[0].value,manual=v.metrics[1].value,done=v.metrics[2].value;
  text=n?period+'tu as '+n+' objectif(s) enregistré(s). Parmi les objectifs affichés, '+manual+' ont un avancement manuel calculable et '+done+' sont atteints selon ce calcul.':period+'aucun objectif enregistré ne correspond aux dates. Je ne peux donc pas mesurer un avancement stratégique à partir de ces objectifs ; on peut examiner tes projets et ton calendrier pour définir la prochaine priorité.';
 }else if(v.kind==='calendar'||v.kind==='performance'){
  const total=v.metrics[0].value,done=v.metrics[1].value,rate=v.metrics[2].value;
  text=total?period+'le calendrier actif contient '+total+' activité(s), dont '+done+' validée(s), soit '+f(rate,'percent')+'. Il reste '+(total-done)+' activité(s) non validée(s), ce qui ne signifie pas nécessairement qu’elles n’ont pas été réalisées.':period+'aucune activité enregistrée ne correspond aux dates. Le taux de validation est donc non calculable, et non égal à zéro.';
 }else if(v.kind==='finance_summary'){
  text=period+v.rows.map(r=>r[0]+' : '+f(r[1],'eur')+' d’entrées, '+f(r[2],'eur')+' de sorties et '+f(r[3],'eur')+' de flux net').join(' ; ')+'. '+v.rows.map(r=>r[0]+' : '+(r[4]===null?'trésorerie non calculable faute de solde initial applicable':'trésorerie enregistrée calculée à '+f(r[4],'eur'))).join(' ; ')+'.';
 }else if(v.kind==='finance_flow'){
  const n=v.metrics.find(m=>m.label==='Transactions sur la période')?.value||0;
  text=period+(n?'les flux reposent sur '+n+' transaction(s) enregistrée(s). '+v.metrics.filter(m=>m.label.endsWith('Entrées')||m.label.endsWith('Sorties')).map(m=>m.label+' : '+f(m.value,m.format)).join(' ; ')+'.':'aucun mouvement financier enregistré ne correspond aux dates. Il n’y a donc pas de flux à représenter sur cette période.');
 }else if(v.kind==='finance_categories'){
  text=has?period+'les dépenses enregistrées se répartissent en '+v.rows.length+' catégorie(s) par périmètre. La première ligne par montant est « '+v.rows[0][0]+' » ('+v.rows[0][1]+'), avec '+f(v.rows[0][2],'eur')+'.':period+'aucune dépense enregistrée ne correspond aux dates. Il n’y a donc pas de répartition de dépenses à afficher.';
 }
 return text+(v.note?'\n\n'+v.note:'');
}

function hmVisualReport_(plan,today,usage){
 const result=(answer,extra={})=>({ok:true,mode:'generative',action:null,actionState:'none',answer,usage,...extra});
 if(plan.invalid)return result('Précise la période et le périmètre à consulter pour que je puisse calculer un rapport fiable.');
 return hmWithSheetLock_(()=>{hmRequireOwner_();if(!hmAgentAuthorized_())return {ok:false,code:'CONSENT_REQUIRED',usage};const snap=hmReadSheetState_(hmStateSheet_());try{const visual=hmVisualReportData_(snap,plan,today);return result(hmVisualAnswer_(visual),{...(hmVisualHasData_(visual)?{visual}:{}),revision:snap.revision});}catch(e){const code=String(e?.message||'');const message=code==='VISUAL_RANGE'?'La période ou le volume dépasse la capacité de ce rapport. Demande une période plus courte ou un regroupement mensuel/annuel.':code==='VISUAL_FUTURE'?'Le rapport financier porte sur les mouvements enregistrés jusqu’à aujourd’hui. Choisis une date de fin au plus tard aujourd’hui.':code==='VISUAL_FINANCE_DATA'?'Des données financières incohérentes empêchent un calcul fiable. Vérifie les transactions et soldes initiaux.':'Rapport indisponible : je ne peux pas fournir de chiffres vérifiés.';return result(message,{revision:snap.revision});}});
}
