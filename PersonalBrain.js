
/** Personal Brain V1 — private committed-state journal; no model or external requests.
 * Inspired by Humble Client Memory Check V3 and Universal Platform Context V10.
 * Uses the existing member-scoped Sheets adapter, never HC tables or credentials.
 */
const HMG_BRAIN_=Object.freeze({tab:'HMG_BRAIN_V1',header:['revision','previous_revision','observed_at','missing_revisions','payload'],detailLimit:100,cellLimit:39000});
function hmBrainText_(v,n=180){return typeof v==='string'?v.slice(0,n):'';}
function hmBrainNum_(v){return typeof v==='number'&&Number.isFinite(v)?v:null;}
function hmBrainProject_(d){
 d=d||{};const m=new Map(),add=(kind,id,label,fields)=>{if(typeof id!=='string'||!id)return;const key=JSON.stringify([kind,id]);m.set(key,{kind,id:hmBrainText_(id,180),label:hmBrainText_(label),fields});};
 const t=hmBrainText_,n=hmBrainNum_,entries=o=>Object.entries(o||{}),arr=o=>Array.isArray(o)?o:[];
 const slot=x=>({date:t(x.date,10),time:t(x.time,5),end:t(x.end,5)});
 for(const e of arr(d.calendarEvents))add('mission',e.id,e.name,{...slot(e),type:t(e.type,40),domain:t(e.domain,30),priority:t(e.priority,30),goal:t(e.goal,100),series:t(e.series,100),items:arr(e.items).map(x=>[t(x[0],180),t(x[1],180)])});
 for(const [id,v] of entries(d.checks))if(v===true)add('validation',id,'Livrable validé',{date:t(d.deliveryDates?.[id],30)});
 for(const [id,v] of entries(d.deliveryProofs))if(v)add('preuve',id,'Preuve de livrable',{present:true});
 for(const [id,v] of entries(d.calendarLinks))if(v)add('lien_objectif',id,'Lien mission / objectif',{goal:t(v,100)});
 for(const [id,v] of entries(d.missionDomains))if(v)add('domaine_mission',id,'Domaine de mission',{domain:t(v,30)});
 for(const id of arr(d.deletedMissionIds))add('mission_masquee',id,'Mission supprimée ou masquée',{deleted:true});
 for(const [id,rules] of entries(d.routineRules))for(const r of arr(rules))add('routine',JSON.stringify([id,r.from]),id,{date:t(r.from,10),time:t(r.time,5),end:t(r.end,5),enabled:r.enabled===true});
 for(const [id,v] of entries(d.dailyPriorities))if(v)add('priorite',id,'Priorité du jour',{text:t(v,500)});
 for(const k of ['priority','start','destination'])if(d[k])add('orientation',k,k,{text:t(d[k],500)});
 for(const [y,v] of entries(d.vision?.years)){if(v.vision)add('vision',y,'Vision annuelle '+y,{text:t(v.vision,1000)});for(const [domain,txt] of entries(v.domains))if(txt)add('vision_domaine',JSON.stringify([y,domain]),domain,{year:y,text:t(txt,1000)});}
 for(const [month,v] of entries(d.vision?.months))if(v.start||v.destination)add('vision_mois',month,month,{start:t(v.start,500),destination:t(v.destination,500)});
 for(const o of arr(d.vision?.objectives))add('objectif',o.id,o.name,{period:t(o.period,30),domain:t(o.domain,30),due:t(o.due,10),parent:t(o.parent,100),krs:arr(o.krs).map(k=>({name:t(k.name),start:n(k.start),current:n(k.current),target:n(k.target),unit:t(k.unit,30),mode:t(k.mode,30)}))});
 for(const o of arr(d.okrCascade)){add('okr',o.id,o.name,{domain:t(o.domain,30),unit:t(o.unit,30),since:t(o.since,10),baseline:n(o.baseline),plan:o.plan?{scope:t(o.plan.scope,3),date:t(o.plan.date,10),amount:n(o.plan.amount)}:null});for(const [day,value] of entries(o.days))add('okr_resultat',JSON.stringify([o.id,day]),o.name,{date:day,value:n(value)});for(const [period,value] of entries(o.targets))add('okr_cible',JSON.stringify([o.id,period]),o.name,{period,value:n(value)});}
 for(const o of arr(d.traguardo)){add('traguardo',o.id,o.title,{domain:t(o.domain,30),date:t(o.date,10),reviewed:n(o.reviewed),metric:t(o.metric,100),answers:arr(o.answers).map(x=>t(x,500))});for(const [day,v] of entries(o.slots))add('traguardo_creneau',JSON.stringify([o.id,day]),o.title,{date:day,time:t(v.time,5),end:t(v.end,5)});}
 for(const o of arr(d.dailyPilot?.projects)){add('projet',o.id,o.name,{domain:t(o.domain,30),metrics:arr(o.metrics).map(x=>t(x,100)),paths:arr(o.paths).map(x=>t(x,100))});for(const a of arr(o.actions)){add('action_routine',a.id,a.label,{project:t(o.id,100),from:t(a.from,10),until:t(a.until,10),repeat:t(a.repeat,20),main:a.main===true,time:t(a.time,5),end:t(a.end,5),dailyGoal:t(a.dailyGoal,100)});for(const [day,v] of entries(a.slots))add('action_creneau',JSON.stringify([a.id,day]),a.label,{date:day,time:t(v.time,5),end:t(v.end,5)});for(const [day,v] of entries(a.timeRules))add('action_regle',JSON.stringify([a.id,day]),a.label,{date:day,time:t(v.time,5),end:t(v.end,5)});}}
 for(const [day,rows] of entries(d.dailyPilot?.logs))for(const [id,r] of entries(rows))add('action_resultat',JSON.stringify([day,id]),r.label,{date:day,project:t(r.project,100),done:r.done===true,time:t(r.time,5),end:t(r.end,5)});
 for(const k of ['transactions','budgets','obligations','assets'])for(const x of arr(d.finance?.[k]))add('finance_'+k,x.id,x.label||x.category,{scope:t(x.scope,20),type:t(x.type,20),amount:n(x.amount),date:t(x.date||x.due||x.month,10),category:t(x.category),obligationId:t(x.obligationId,100)});
 for(const [scope,x] of entries(d.finance?.openings))if(x)add('finance_solde',scope,scope,{amount:n(x.amount),date:t(x.date,10)});
 for(const [id,v] of entries(d.reviews))add('bilan',id,'Bilan '+id,{summary:Object.fromEntries(entries(v).filter(([k,x])=>['string','number','boolean'].includes(typeof x)).map(([k,x])=>[t(k,80),typeof x==='string'?t(x,500):x]))});
 for(const [id,v] of entries(d.reportSnapshots))add('bilan_cloture',id,'Bilan clôturé '+id,{date:t(v.closedAt,10)});
 return m;
}
function hmBrainCounts_(m){const out={};for(const x of m.values())out[x.kind]=(out[x.kind]||0)+1;return out;}
function hmBrainStable_(v){return JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);}
function hmBrainDelta_(before,after){
 const counts={},changes=[];let total=0;const push=(kind,action,old,x)=>{total++;counts[kind]=(counts[kind]||0)+1;if(changes.length>=HMG_BRAIN_.detailLimit)return;const rec=x||old;const detail={kind,action,id:rec.id,label:rec.label};if(kind==='mission'){detail.before=old?{date:old.fields.date,time:old.fields.time,end:old.fields.end}:null;detail.after=x?{date:x.fields.date,time:x.fields.time,end:x.fields.end}:null;}else if(['action_creneau','action_regle','action_resultat','routine','validation','okr_resultat'].includes(kind)){detail.before=old?.fields||null;detail.after=x?.fields||null;}else if(kind.startsWith('finance_')){detail.before=old?{amount:old.fields.amount,date:old.fields.date}:null;detail.after=x?{amount:x.fields.amount,date:x.fields.date}:null;}changes.push(detail);};
 for(const [key,x] of after){const old=before.get(key);if(!old)push(x.kind,'CREATED',null,x);else if(hmBrainStable_(old)!==hmBrainStable_(x)){const moved=x.kind==='mission'&&['date','time','end'].some(k=>old.fields[k]!==x.fields[k]);push(x.kind,moved?'RESCHEDULED':'UPDATED',old,x);}}
 for(const [key,x] of before)if(!after.has(key))push(x.kind,'REMOVED',x,null);
 return {total,counts,changes,omitted:total-changes.length};
}
function hmBrainSheet_(create=false){
 const ss=hmSpreadsheet_();let s=ss.getSheetByName(HMG_BRAIN_.tab);
 if(!s&&create){s=ss.insertSheet(HMG_BRAIN_.tab);s.getRange(1,1,1,5).setValues([HMG_BRAIN_.header]);SpreadsheetApp.flush();}
 if(s&&JSON.stringify(s.getRange(1,1,1,5).getValues()[0])!==JSON.stringify(HMG_BRAIN_.header))throw Error('Mémoire privée : structure inattendue.');
 return s;
}
function hmBrainDecode_(r){const payload=r[4];if(typeof payload!=='string'||!payload.startsWith('b:'))throw Error('Mémoire illisible.');const j=JSON.parse(Utilities.newBlob(Utilities.base64Decode(payload.slice(2))).getDataAsString('UTF-8'));return {revision:r[0],previousRevision:r[1],at:String(r[2]).slice(2),missing:r[3],...j};}
function hmBrainRecord_(old,saved){
 const before=hmBrainProject_(old.state),after=hmBrainProject_(saved.state),delta=hmBrainDelta_(before,after),s=hmBrainSheet_(true),last=s.getLastRow(),prev=last>1?s.getRange(last,1,1,4).getValues()[0]:null;
 if(prev&&prev[0]>=saved.revision)throw Error('Révision mémoire inattendue.');
 const baseline=last===1,missing=(prev?Number(prev[3])||0:0)+(prev?Math.max(0,old.revision-prev[0]):0);
 const payload={baseline,baselineRevision:baseline?old.revision:null,sourceCounts:hmBrainCounts_(after),...delta};
 let encoded=()=> 'b:'+Utilities.base64Encode(Utilities.newBlob(JSON.stringify(payload)).getBytes()),cell=encoded();
 while(cell.length>HMG_BRAIN_.cellLimit&&payload.changes.length){payload.changes.pop();payload.omitted++;cell=encoded();}
 if(cell.length>HMG_BRAIN_.cellLimit)throw Error('Mémoire trop volumineuse.');
 if(last>=s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),Math.max(100,Math.ceil(s.getMaxRows()*.1)));s.getRange(last+1,1,1,5).setValues([[saved.revision,old.revision,'t:'+saved.updatedAt,missing,cell]]);SpreadsheetApp.flush();
 return {ok:true,revision:saved.revision,sourceCounts:payload.sourceCounts,entry:{revision:saved.revision,previousRevision:old.revision,at:saved.updatedAt,missing,...payload},records:last,missing};
}
function hmBrainOverview_(snapshot){
 const out={ok:true,revision:snapshot.revision,sourceCounts:hmBrainCounts_(hmBrainProject_(snapshot.state)),records:0,missing:0,entries:[]};
 const s=hmBrainSheet_(false);if(!s||s.getLastRow()<2)return out;
 const last=s.getLastRow(),start=Math.max(2,last-19),rows=s.getRange(start,1,last-start+1,5).getValues(),items=rows.map(hmBrainDecode_).filter(x=>x.revision<=snapshot.revision);
 out.records=last-1;out.entries=items.reverse();const latest=out.entries[0];out.missing=(latest?.missing||0)+Math.max(0,snapshot.revision-(latest?.revision??snapshot.revision));out.lastRevision=latest?.revision??null;return out;
}
function hmBrainSafeOverview_(snapshot){try{return hmBrainOverview_(snapshot)}catch(_){return {ok:false,revision:snapshot.revision,sourceCounts:{},records:0,entries:[]};}}
