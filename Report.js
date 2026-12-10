/** V133 — Rapports PDF.
 * Le serveur calcule les chiffres (exacts, à partir du calendrier, des validations et du Daily Pilot) ;
 * HUMBLE AI rédige l'analyse (chemin de lecture, il peut consulter d'autres données) ; Apps Script convertit le HTML en PDF.
 * Sans nouvelle autorisation : le PDF est téléchargé dans le navigateur, ou envoyé par email au propriétaire (script.send_mail). */
const HMG_REPORT_={maxDays:62,overdue:12,emailTime:'20:30',window:20};
function hmReportDay_(d,n){return new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);}
function hmReportPeriod_(p,today){
 const dow=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7,monday=hmReportDay_(today,-dow),first=today.slice(0,8)+'01';
 const ok=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d));
 let from,to,label;
 if(p.period==='last_week'){from=hmReportDay_(monday,-7);to=hmReportDay_(monday,-1);label='Semaine du '+from+' au '+to;}
 else if(p.period==='month'){from=first;to=today;label='Mois en cours ('+from+' → '+to+')';}
 else if(p.period==='last_month'){to=hmReportDay_(first,-1);from=to.slice(0,8)+'01';label='Mois du '+from+' au '+to;}
 else if(p.period==='custom'){if(!ok(p.from)||!ok(p.to)||p.to<p.from)throw Error('Période invalide.');from=p.from;to=p.to;label='Du '+from+' au '+to;}
 else{from=monday;to=today;label='Semaine en cours ('+from+' → '+to+')';}
 if((Date.parse(to)-Date.parse(from))/86400000+1>HMG_REPORT_.maxDays)throw Error('Période trop longue (62 jours maximum).');
 return {from,to,label};
}
function hmReportMinutes_(e){const m=t=>/^\d\d:\d\d$/.test(t||'')?+t.slice(0,2)*60+ +t.slice(3):null,a=m(e.time),b=m(e.end);return a!==null&&b!==null&&b>a?b-a:0;}
/** Chiffres exacts de la période (aucune estimation du modèle). */
function hmReportMetrics_(s,from,to,today){
 const k={days:0,missions:0,missionsDone:0,deepPlanned:0,deepDone:0,appointments:0,routines:0,routinesDone:0,goalDone:0,itemsDone:0,items:0},domains={},overdue=[],perDay=[];
 for(let d=from;d<=to;d=hmReportDay_(d,1)){
  k.days++;let dayPlanned=0,dayDone=0;
  for(const e of hmOrgCalendar_(s,d)){
   const min=hmReportMinutes_(e),done=!!e.validated,items=(e.items||[]).length;k.items+=items;k.itemsDone+=e.validatedItems||0;
   if(e.type==='Rendez-vous'){k.appointments++;continue;}
   if(e.type==='Routine'||e.pilot||e.base){k.routines++;if(done)k.routinesDone++;continue;}
   k.missions++;dayPlanned++;if(done){k.missionsDone++;dayDone++;if(e.goal||e.projectId)k.goalDone++;const dm=domains[e.domain||'other']=domains[e.domain||'other']||0;domains[e.domain||'other']=dm+min;}
   if(e.type==='Deep Work'){k.deepPlanned+=min;if(done)k.deepDone+=min;}
   if(!done&&d<today&&overdue.length<HMG_REPORT_.overdue)overdue.push({date:d,name:String(e.name||'').slice(0,90),items:items-(e.validatedItems||0)});
  }
  perDay.push({date:d,planned:dayPlanned,done:dayDone});
 }
 const pct=(a,b)=>b?Math.round(a*100/b):null;
 return {...k,missionRate:pct(k.missionsDone,k.missions),routineRate:pct(k.routinesDone,k.routines),deepRate:pct(k.deepDone,k.deepPlanned),deepPlannedH:Math.round(k.deepPlanned/6)/10,deepDoneH:Math.round(k.deepDone/6)/10,domainsHours:Object.entries(domains).map(([d,m])=>({domain:d,hours:Math.round(m/6)/10})).sort((a,b)=>b.hours-a.hours),overdue,perDay};
}
function hmReportEsc_(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
/** Markdown simple → HTML sûr (titres, gras, italique, listes, tableaux, paragraphes). */
function hmReportMd_(md){
 const inline=t=>hmReportEsc_(t).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<i>$2</i>').replace(/`([^`]+)`/g,'<code>$1</code>');
 const lines=String(md||'').replace(/\r/g,'').split('\n'),out=[];let list=null;
 const close=()=>{if(list){out.push('</'+list+'>');list=null;}};
 for(let i=0;i<lines.length;i++){
  const l=lines[i];
  if(/^\s*\|.*\|\s*$/.test(l)&&i+1<lines.length&&/^\s*\|[\s:|-]+\|\s*$/.test(lines[i+1])){close();const cells=r=>r.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());const head=cells(l);i+=2;const body=[];while(i<lines.length&&/^\s*\|.*\|\s*$/.test(lines[i]))body.push(cells(lines[i++]));i--;out.push('<table class="t"><tr>'+head.map(c=>'<th>'+inline(c)+'</th>').join('')+'</tr>'+body.map(r=>'<tr>'+r.map(c=>'<td>'+inline(c)+'</td>').join('')+'</tr>').join('')+'</table>');continue;}
  let m;
  if((m=/^(#{1,4})\s+(.*)$/.exec(l))){close();const h=Math.min(4,Math.max(2,m[1].length));out.push('<h'+h+'>'+inline(m[2])+'</h'+h+'>');}
  else if((m=/^\s*[-*•]\s+(?:\[[ xX]\]\s*)?(.*)$/.exec(l))){if(list!=='ul'){close();out.push('<ul>');list='ul';}out.push('<li>'+inline(m[1])+'</li>');}
  else if((m=/^\s*\d+[.)]\s+(.*)$/.exec(l))){if(list!=='ol'){close();out.push('<ol>');list='ol';}out.push('<li>'+inline(m[1])+'</li>');}
  else if(!l.trim())close();
  else{close();out.push('<p>'+inline(l)+'</p>');}
 }
 close();return out.join('\n');
}
function hmReportQuestion_(per,k,focus){return 'Rapport '+per.label+', en lecture seule'+(focus?', centré sur : '+focus:'')+'. Les CHIFFRES EXACTS ci-dessous ont été calculés par le serveur : utilise-les tels quels, ne les recalcule pas et n’en invente aucun autre. '+JSON.stringify({missions:k.missions,missionsFaites:k.missionsDone,tauxMissions:k.missionRate,deepWorkPrevuH:k.deepPlannedH,deepWorkFaitH:k.deepDoneH,routinesFaites:k.routinesDone+'/'+k.routines,rendezVous:k.appointments,missionsObjectifFaites:k.goalDone,heuresParDomaine:k.domainsHours,nonFaites:k.overdue.slice(0,8)}).slice(0,3500)+' Consulte si utile : state path=priority et vision.objectives, dailyPilot.projects, meetings et memory de la période'+(focus?', et ce qui concerne '+focus:'')+'. Rédige en Markdown (titres ##, puces, au plus un petit tableau), 2 500 caractères maximum : ## En bref (3 phrases : la tendance, la réussite, le point faible) ; ## One Thing et objectifs (ce qui a avancé, ce qui n’a pas avancé) ; ## Ce qui a marché ; ## Ce qui a bloqué (avec la cause probable, sans culpabiliser) ; ## Décisions pour la suite (3 actions concrètes et datées au maximum). Ton direct et bienveillant, tutoiement.';}
function hmReportHtml_(per,k,narrative,focus,generated){
 const e=hmReportEsc_,tile=(v,l)=>'<td class="k"><div class="v">'+e(v)+'</div><div class="l">'+e(l)+'</div></td>',pct=v=>v==null?'—':v+' %';
 const maxH=Math.max(1,...k.domainsHours.map(x=>x.hours)),label={work:'Travail',family:'Famille',finance:'Finances',admin:'Administratif',spirit:'Spiritualité',calm:'Calme',study:'Études',health:'Santé',other:'Autre'};
 return '<html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;color:#1d2433;font-size:11pt;margin:28px}h1{font-size:20pt;margin:0}h2{font-size:13pt;margin:18px 0 6px;color:#0f5132;border-bottom:1px solid #d9e3dc;padding-bottom:3px}h3,h4{font-size:11.5pt;margin:12px 0 4px}.sub{color:#5b6475;margin:4px 0 16px}table{border-collapse:collapse;width:100%}.k{border:1px solid #d9e3dc;padding:8px;text-align:center;width:25%}.v{font-size:16pt;font-weight:bold;color:#0f5132}.l{font-size:9pt;color:#5b6475}.t th,.t td{border:1px solid #d9e3dc;padding:5px 7px;text-align:left;font-size:10pt}.t th{background:#eef4f0}.bar{background:#2f855a;height:10px}.foot{margin-top:22px;font-size:8.5pt;color:#8a93a5}ul,ol{margin:4px 0 8px 18px;padding:0}li{margin:2px 0}p{margin:5px 0}</style></head><body>'
 +'<h1>HUMBLE MG · Rapport</h1><div class="sub">'+e(per.label)+(focus?' · '+e(focus):'')+'</div>'
 +'<table><tr>'+tile(k.missionsDone+' / '+k.missions,'missions faites ('+pct(k.missionRate)+')')+tile(k.deepDoneH+' h / '+k.deepPlannedH+' h','Deep Work fait / prévu')+tile(k.routinesDone+' / '+k.routines,'routines et pilotage ('+pct(k.routineRate)+')')+tile(k.appointments,'rendez-vous')+'</tr></table>'
 +(narrative?hmReportMd_(narrative):'<h2>Analyse</h2><p>Analyse HUMBLE AI indisponible pour ce rapport : seuls les chiffres sont présentés.</p>')
 +(k.domainsHours.length?'<h2>Heures de missions faites par domaine</h2><table class="t">'+k.domainsHours.map(x=>'<tr><td style="width:28%">'+e(label[x.domain]||x.domain)+'</td><td style="width:57%"><div class="bar" style="width:'+Math.round(x.hours*100/maxH)+'%"></div></td><td style="width:15%">'+e(x.hours)+' h</td></tr>').join('')+'</table>':'')
 +(k.overdue.length?'<h2>Missions non validées</h2><table class="t"><tr><th>Date</th><th>Mission</th><th>Livrables restants</th></tr>'+k.overdue.map(x=>'<tr><td>'+e(x.date)+'</td><td>'+e(x.name)+'</td><td>'+e(x.items)+'</td></tr>').join('')+'</table>':'')
 +'<h2>Jour par jour</h2><table class="t"><tr><th>Jour</th><th>Missions prévues</th><th>Faites</th></tr>'+k.perDay.map(x=>'<tr><td>'+e(x.date)+'</td><td>'+x.planned+'</td><td>'+x.done+'</td></tr>').join('')+'</table>'
 +'<div class="foot">Généré le '+e(generated)+' par HUMBLE AI. Chiffres calculés à partir du calendrier, des validations et du Daily Pilot ; analyse rédigée par le modèle.</div></body></html>';
}
function hmReportBuild_(p,now){
 hmRequireOwner_();
 const today=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),per=hmReportPeriod_(p||{},today),focus=typeof p?.focus==='string'?hmAgentClean_(p.focus).replace(/\s+/g,' ').trim().slice(0,120):'';
 const s=hmWithSheetLock_(()=>hmReadSheetState_(hmStateSheet_()).state),k=hmReportMetrics_(s,per.from,per.to,today);
 let narrative='';
 if(hmAgentAuthorized_()){const cfg=hmAgentConfig_();if(cfg.ready){try{const r=hmOrgReadAsk_(cfg,hmReportQuestion_(per,k,focus),[],{orgRead:true,organization:false,revision:null,requireData:false},today);if(r&&r.ok)narrative=String(r.answer||'').slice(0,6000);}catch(_){}}}
 const html=hmReportHtml_(per,k,narrative,focus,Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd HH:mm'));
 const name='HUMBLE-rapport-'+per.from+'_'+per.to+(focus?'-'+focus.normalize('NFD').replace(/[^\w -]/g,'').trim().replace(/\s+/g,'-').slice(0,30):'')+'.pdf';
 return {blob:Utilities.newBlob(html,'text/html','rapport.html').getAs('application/pdf').setName(name),name,label:per.label,metrics:k,withAnalysis:!!narrative};
}
/** RPC propriétaire : PDF à télécharger (base64). */
function hmReportPdf_(p){const r=hmReportBuild_(p,new Date());if(p&&p.email===true){const to=hmOwnerEmail_();if(!to)throw Error('Adresse du propriétaire introuvable.');MailApp.sendEmail({to,subject:'HUMBLE MG · '+r.label,body:'Ton rapport ('+r.label+') est en pièce jointe.\n\nHUMBLE AI',attachments:[r.blob],name:'HUMBLE AI'});return {ok:true,emailed:to,name:r.name,label:r.label,withAnalysis:r.withAnalysis};}return {ok:true,name:r.name,label:r.label,withAnalysis:r.withAnalysis,base64:Utilities.base64Encode(r.blob.getBytes())};}
/** Dimanche 20 h 30 : rapport de la semaine envoyé par email au propriétaire, si activé dans les réglages. */
function hmReportWeeklyDue_(now,s,n){
 const b=n.briefing;if(!b.enabled||!b.weeklyReport)return;if(Utilities.formatDate(now,'Europe/Rome','u')!=='7')return;
 const min=t=>+t.slice(0,2)*60+ +t.slice(3),m=min(Utilities.formatDate(now,'Europe/Rome','HH:mm'))-min(HMG_REPORT_.emailTime);if(m<0||m>=HMG_REPORT_.window)return;
 const p=hmMemberProps_(),week=Utilities.formatDate(now,'Europe/Rome',"YYYY-'W'ww");let rec={};try{rec=JSON.parse(p.getProperty('HMG_REPORT_WEEKLY')||'{}')||{};}catch(_){rec={};}
 if(rec.week===week&&(rec.done||rec.tries>=3||now.getTime()-Number(rec.at||0)<HMG_BRIEF_.pendingMs))return;
 p.setProperty('HMG_REPORT_WEEKLY',JSON.stringify({week,tries:(rec.week===week?Number(rec.tries)||0:0)+1,at:now.getTime(),done:false}));
 const r=hmReportBuild_({period:'week'},now),to=hmOwnerEmail_();if(!to)return;
 MailApp.sendEmail({to,subject:'HUMBLE MG · Ton rapport de la semaine',body:'Ton rapport de la semaine ('+r.label+') est en pièce jointe : '+r.metrics.missionsDone+'/'+r.metrics.missions+' missions faites, '+r.metrics.deepDoneH+' h de Deep Work.\n\nHUMBLE AI',attachments:[r.blob],name:'HUMBLE AI'});
 p.setProperty('HMG_REPORT_WEEKLY',JSON.stringify({week,tries:0,at:now.getTime(),done:true}));
}
/* Contrat d'action report_v1 (module reports) : le modèle propose un rapport, l'utilisateur confirme, le PDF se télécharge. */
function hmReportFields_(k){return k==='generate_report'?['period','from','to','focus']:null;}
function hmReportDraft_(x){if(!x||typeof x!=='object'||Array.isArray(x)||x.kind!=='generate_report'||Object.keys(x).some(k=>k!=='kind'&&!hmReportFields_('generate_report').includes(k)))return null;const a={kind:x.kind};for(const k of hmReportFields_('generate_report')){if(typeof x[k]!=='string')return null;a[k]=x[k].trim();}if(!['week','last_week','month','last_month','custom'].includes(a.period))return null;const day=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d));if(a.period==='custom'?!(day(a.from)&&day(a.to)&&a.to>=a.from&&(Date.parse(a.to)-Date.parse(a.from))/86400000<62):a.from||a.to)return null;if(a.focus.length>120)return null;return a;}
function hmReportSchemas_(){return [{type:'object',additionalProperties:false,required:['kind','period','from','to','focus'],properties:{kind:{type:'string',enum:['generate_report']},period:{type:'string',enum:['week','last_week','month','last_month','custom']},from:{type:'string'},to:{type:'string'},focus:{type:'string'}}}];}
function hmReportGuide_(){return 'Rapports PDF : generate_report quand l’utilisateur demande un rapport, un bilan ou un compte rendu en PDF (ou « à télécharger », « à imprimer », « à partager »). period = week (semaine en cours, par défaut), last_week, month, last_month, ou custom avec from/to (YYYY-MM-DD, 62 jours maximum) ; from et to vides sinon. focus = thème ou projet demandé (ex. « AfriGreen24 », « Deep Work »), vide sinon. Le serveur calcule les chiffres et tu rédiges l’analyse au moment de la génération : ne promets aucun chiffre dans answer.';}
