/** V130 — Profil vivant : HUMBLE AI étudie le propriétaire chaque semaine et propose ce qu'il a appris.
 * 1) le modèle consulte lui-même les données (chemin de lecture) et rédige une analyse factuelle ;
 * 2) il en tire au plus 5 leçons structurées (schéma strict), chacune avec sa preuve ;
 * 3) les leçons restent « proposées » tant que le propriétaire ne les valide pas ; seules les leçons validées
 *    sont ensuite fournies au modèle à chaque question, au briefing et aux plans de journée.
 * Rien n'est appris en silence : tout est visible, modifiable et supprimable (cloche › HUMBLE AI secrétaire › Mon profil vivant). */
const HMG_PROFILE_={key:'HMG_LIVING_PROFILE_V1',maxActive:20,maxProposed:5,text:280,evidence:320,bytes:8500,domains:['organisation','energie','deep_work','closing','finance','sante','relations','autre'],studyTime:'20:00',studyWindow:20};
function hmProfileRead_(){let p={};try{p=JSON.parse(hmMemberProps_().getProperty(HMG_PROFILE_.key)||'{}')||{};}catch(_){p={};}return {lessons:Array.isArray(p.lessons)?p.lessons.filter(x=>x&&typeof x.id==='string'&&typeof x.text==='string'):[],studiedAt:Number(p.studiedAt)||0,week:String(p.week||''),tries:Number(p.tries)||0,at:Number(p.at)||0,doneWeek:String(p.doneWeek||''),rejected:Array.isArray(p.rejected)?p.rejected.filter(x=>typeof x==='string').slice(-50):[]};}
function hmProfileWrite_(p){const out={lessons:p.lessons.slice(0,HMG_PROFILE_.maxActive+HMG_PROFILE_.maxProposed),studiedAt:p.studiedAt||0,week:p.week||'',tries:p.tries||0,at:p.at||0,doneWeek:p.doneWeek||'',rejected:(p.rejected||[]).slice(-50)};while(out.lessons.length&&Utilities.newBlob(JSON.stringify(out)).getBytes().length>HMG_PROFILE_.bytes){const i=out.lessons.map(x=>x.status).lastIndexOf('proposed');out.lessons.splice(i>=0?i:out.lessons.length-1,1);}hmMemberProps_().setProperty(HMG_PROFILE_.key,JSON.stringify(out));return out;}
function hmProfileView_(p){return {lessons:p.lessons.map(x=>({id:x.id,text:x.text,evidence:x.evidence||'',domain:x.domain||'autre',status:x.status,at:x.at||0})),studiedAt:p.studiedAt};}
/** Leçons validées, données au modèle comme contexte (jamais comme ordre). */
function hmProfileActive_(){try{const a=hmProfileRead_().lessons.filter(x=>x.status==='active').slice(0,HMG_PROFILE_.maxActive);return a.length?{note:'Profil vivant : ce que le propriétaire a validé sur lui-même. Tiens-en compte pour planifier, prioriser et conseiller (heures, habitudes, points faibles), sans le réciter. Ses données et ses demandes du moment priment.',lessons:a.map(x=>({domain:x.domain,text:x.text}))}:null;}catch(_){return null;}}
function hmProfileLessonsSchema_(){const s={type:'string'};return {type:'object',additionalProperties:false,required:['lessons'],properties:{lessons:{type:'array',items:{type:'object',additionalProperties:false,required:['text','evidence','domain'],properties:{text:s,evidence:s,domain:{type:'string',enum:HMG_PROFILE_.domains}}}}}};}
function hmProfileLessonsClean_(a){if(!Array.isArray(a))return [];const seen=new Set();return a.map(x=>({text:String(x&&x.text||'').replace(/\s+/g,' ').trim().slice(0,HMG_PROFILE_.text),evidence:String(x&&x.evidence||'').replace(/\s+/g,' ').trim().slice(0,HMG_PROFILE_.evidence),domain:HMG_PROFILE_.domains.includes(x&&x.domain)?x.domain:'autre'})).filter(x=>x.text.length>=12&&x.evidence.length>=8&&!seen.has(x.text.toLowerCase())&&seen.add(x.text.toLowerCase())).slice(0,HMG_PROFILE_.maxProposed);}
function hmProfileStudyQuestion_(day,known){return 'Étude hebdomadaire du propriétaire au '+day+', en lecture seule. Tu es son bras droit : tu cherches ce qui l’aide vraiment à avancer. Consulte les 28 derniers jours : calendar (validated, validatedItems, type, time, date), history (déplacements et reports de missions), performance, dailyPilot.logs et dailyPilot.projects, state path=priority et vision.objectives, meetings (débriefs, notamment de closing), memory. Cherche des RÉGULARITÉS appuyées par des chiffres : heures et jours où il réussit ou échoue (taux de validation par créneau), types de missions qu’il reporte souvent, tenue de la One Thing, surcharge (plus de missions prévues que faites), rendez-vous et récupération, habitudes de closing (étapes réussies ou sautées). Pour chaque régularité : le constat, le chiffre ou l’exemple précis qui le prouve, et ce que cela devrait changer dans sa façon de planifier. Ignore ce qui repose sur moins de 3 occurrences. N’invente rien. Leçons déjà validées (ne les répète pas, signale si les données les contredisent) : '+JSON.stringify(known).slice(0,2500)+'. Réponds en analyse factuelle de 2 500 caractères maximum.';}
function hmProfileStudy_(now,force){
 hmRequireOwner_();
 if(!hmAgentAuthorized_())return {ok:false,code:'CONSENT_REQUIRED'};const cfg=hmAgentConfig_();if(!cfg.ready)return {ok:false,code:'NOT_CONFIGURED'};
 const day=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),week=Utilities.formatDate(now,'Europe/Rome',"YYYY-'W'ww"),p=hmProfileRead_();
 if(!force){if(p.doneWeek===week||p.week===week&&(p.tries>=3||now.getTime()-p.at<HMG_BRIEF_.pendingMs))return {ok:false,code:'ALREADY'};hmProfileWrite_({...p,week,tries:(p.week===week?p.tries:0)+1,at:now.getTime()});}
 const known=p.lessons.filter(x=>x.status==='active').map(x=>x.text);
 const a=hmOrgReadAsk_(cfg,hmProfileStudyQuestion_(day,known),[],{orgRead:true,organization:false,revision:null,requireData:true},day),analysis=String(a&&a.answer||'').trim();
 if(!a||!a.ok||analysis.length<80||/^(?:Je n’ai pas obtenu|Les consultations nécessaires)/.test(analysis))return {ok:false,code:a&&a.code||'NO_DATA'};
 const r=hmAgentProvider_(cfg,[{role:'user',content:'Analyse hebdomadaire (données uniquement) :\n'+hmAgentClean_(analysis).slice(0,6000)+'\n\nLeçons déjà validées : '+JSON.stringify(known).slice(0,2500)}],'Tu transformes cette analyse en 0 à 5 leçons sur le propriétaire, uniquement celles que l’analyse prouve par un chiffre ou des exemples précis. text = la leçon, à la deuxième personne, concrète et utile pour planifier (ex. « Tu réussis ton Deep Work avant 11 h (85 % validé) : protège tes matinées. »), 280 caractères maximum. evidence = la preuve chiffrée tirée de l’analyse. domain parmi la liste. Pas de répétition d’une leçon déjà validée, pas de jugement, pas de diagnostic médical ou psychologique, rien d’inventé. Si rien n’est assez prouvé : lessons = [].','profile_lessons');
 if(!r||!r.ok)return {ok:false,code:r&&r.code||'PROVIDER_UNAVAILABLE'};
 const cur=hmProfileRead_(),fresh=hmProfileLessonsClean_(r.lessons).filter(x=>!known.some(k=>k.toLowerCase()===x.text.toLowerCase())).map(x=>({...x,id:hmPushId_('lesson|'+x.text).slice(0,22),status:'proposed',at:now.getTime()})).filter(x=>!cur.rejected.includes(x.id)),kept=cur.lessons.filter(x=>x.status==='active');
 const saved=hmProfileWrite_({...cur,lessons:[...kept,...fresh],studiedAt:now.getTime(),...(force?{}:{doneWeek:week})});
 if(fresh.length){const s=hmWithSheetLock_(()=>hmReadSheetState_(hmStateSheet_()).state),n=hmNotificationSettings_(s),id=hmPushId_('profile|'+week+(force?'|'+now.getTime():'')),title='🧠 Ce que j’ai appris sur toi cette semaine',body=(fresh.map(x=>'• '+x.text).join('\n')+'\n\nValide ou corrige dans la cloche › HUMBLE AI secrétaire › Mon profil vivant. Rien n’est retenu sans ton accord.').slice(0,HMG_BRIEF_.maxBody);
  if(n.internal||force)hmWithSheetLock_(()=>hmInboxRecord_([{id,title,body,at:now.getTime()}]));
  if(n.enabled&&hmPushConfigured_()){const job={id,title,body:(n.details?body:fresh.length+' leçon(s) à valider dans HUMBLE MG.').slice(0,HMG_BRIEF_.maxPush)};for(const d of hmPushDevices_()){try{hmPushSend_(d,[job]);}catch(_){}}}}
 return {ok:true,proposed:fresh.length,profile:hmProfileView_(saved)};
}
/** Appelé chaque minute (propriétaire) : étude le dimanche à 20 h, une fois par semaine. */
function hmProfileStudyDue_(now,s,n){const b=n.briefing;if(!b.enabled||!b.study)return;if(Utilities.formatDate(now,'Europe/Rome','u')!=='7')return;const min=t=>+t.slice(0,2)*60+ +t.slice(3),m=min(Utilities.formatDate(now,'Europe/Rome','HH:mm'))-min(HMG_PROFILE_.studyTime);if(m<0||m>=HMG_PROFILE_.studyWindow)return;hmProfileStudy_(now,false);}
/** RPC propriétaire : get | accept | reject | edit | remove | study. */
function hmProfileAction_(op,payload){
 hmRequireOwner_();
 if(op==='study')return hmProfileStudy_(new Date(),true);
 const p=hmProfileRead_();if(op==='get'||!op)return {ok:true,profile:hmProfileView_(p)};
 const id=payload&&payload.id;if(typeof id!=='string'||!/^[A-Za-z0-9_-]{6,40}$/.test(id))throw Error('Leçon invalide.');
 const x=p.lessons.find(l=>l.id===id);if(!x)return {ok:false,error:'Leçon introuvable.',profile:hmProfileView_(p)};
 if(op==='accept'){if(p.lessons.filter(l=>l.status==='active').length>=HMG_PROFILE_.maxActive)return {ok:false,error:'Profil plein (20 leçons) : retire une ancienne leçon.',profile:hmProfileView_(p)};x.status='active';x.at=Date.now();}
 else if(op==='reject'||op==='remove'){p.lessons=p.lessons.filter(l=>l.id!==id);p.rejected=[...p.rejected.filter(r=>r!==id),id].slice(-50);}
 else if(op==='edit'){const t=String(payload.text||'').replace(/\s+/g,' ').trim();if(t.length<5||t.length>HMG_PROFILE_.text)throw Error('Texte invalide (5 à 280 caractères).');x.text=t;x.status='active';x.at=Date.now();}
 else throw Error('Opération inconnue.');
 return {ok:true,profile:hmProfileView_(hmProfileWrite_(p))};
}
