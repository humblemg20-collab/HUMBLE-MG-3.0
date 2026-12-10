/** V124 — HUMBLE AI secrétaire : briefing du matin et bilan du soir.
 * Le modèle consulte lui-même les données (lecture seule, via le chemin de lecture HUMBLE AI) et rédige le message ;
 * le serveur décide seulement QUAND l'envoyer (heure réglée, une fois par jour) et OÙ (notifications internes + push).
 * Rien n'est modifié : pour replanifier, l'utilisateur répond dans HUMBLE AI et confirme. */
const HMG_BRIEF_={windowMin:20,pendingMs:7*60000,maxTries:3,maxBody:1400,maxPush:280,kinds:['morning','evening']};
function hmBriefingQuestion_(kind,day,time){
 const common=' Tu es mon secrétaire personnel : tu portes la charge mentale pour que je reste concentré sur l’essentiel. Rédige en texte simple (pas de tableau, pas de titre), avec des puces « • », 900 caractères maximum, ton direct et bienveillant, sans culpabiliser. Une absence de validation n’est pas forcément un oubli : c’est peut-être fait mais pas coché. Ne modifie rien.';
 if(kind==='morning')return 'Briefing du matin du '+day+' ('+time+'), en lecture seule. Consulte : state path=priority (One Thing) et vision.objectives ; calendar du '+day+' (tout, rendez-vous et routines compris) ; free_slots du '+day+' ; calendar des 7 jours précédents (validated, validatedItems, items) ; dailyPilot.projects et dailyPilot.logs ; mail path=unread (si Gmail est autorisé).'+common+' Contenu : 1) la One Thing du jour en une phrase ; 2) le planning du jour (heures clés, rendez-vous) ; 3) les créneaux libres utiles (signale celui qui permet du Deep Work) ; 4) ce qui traîne, classé par priorité, avec garder / reporter / abandonner ; 5) les emails non lus qui demandent une réponse aujourd’hui (expéditeur + sujet, 3 maximum ; ignore newsletters et notifications) ; 6) 3 actions maximum pour aujourd’hui. Termine par : « Dis-moi “réorganise ma journée” si tu veux que je replanifie. »';
 return 'Bilan du soir du '+day+' ('+time+'), en lecture seule. Consulte : state path=priority et vision.objectives ; calendar du '+day+' (validated, validatedItems, items) ; dailyPilot.logs du '+day+' ; calendar et free_slots du lendemain.'+common+' Contenu : 1) ce qui est fait aujourd’hui (une phrase de reconnaissance) ; 2) ce qui reste, et pour chaque élément : demain dans un créneau libre précis, reporter, ou abandonner ; 3) le premier bloc de demain pour la One Thing ; 4) les rendez-vous de demain à préparer. Termine par : « Dis-moi “replanifie demain” si tu veux que je l’organise. »';
}
function hmBriefingPlain_(md){return String(md||'').replace(/\r/g,'').replace(/^\s*\|.*\|\s*$/gm,'').replace(/^#{1,6}\s*/gm,'').replace(/\*\*|__|`/g,'').replace(/^\s*[-*]\s+\[[ xX]\]\s*/gm,'• ').replace(/^\s*[-*]\s+/gm,'• ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\n{3,}/g,'\n\n').trim();}
function hmBriefingDue_(b,time){const min=t=>+t.slice(0,2)*60+ +t.slice(3),m=min(time);return HMG_BRIEF_.kinds.find(k=>m>=min(b[k])&&m-min(b[k])<HMG_BRIEF_.windowMin)||'';}
/** Appelé chaque minute par hmDispatchReminders_ pour le propriétaire ; n'interrompt jamais les rappels. */
function hmDispatchBriefingSafe_(){try{hmDispatchBriefing_(new Date(),'');}catch(e){console.warn('Briefing HUMBLE AI : '+String(e&&e.message||e).slice(0,200));}}
function hmDispatchBriefing_(now,force){
 hmRequireOwner_();
 const s=hmWithSheetLock_(()=>hmReadSheetState_(hmStateSheet_()).state),n=hmNotificationSettings_(s),b=n.briefing;
 if(!force&&!b.enabled)return {ok:false,code:'DISABLED'};
 const day=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd'),time=Utilities.formatDate(now,'Europe/Rome','HH:mm'),kind=force||hmBriefingDue_(b,time);
 if(!kind)return {ok:false,code:'NOT_DUE'};
 const p=hmMemberProps_(),key='HMG_BRIEF_'+kind.toUpperCase();let rec={};try{rec=JSON.parse(p.getProperty(key)||'{}')||{};}catch(_){rec={};}
 const tries=(rec.day===day?Number(rec.tries)||0:0)+1;
 if(!force&&rec.day===day&&(rec.done||tries>HMG_BRIEF_.maxTries||now.getTime()-Number(rec.at||0)<HMG_BRIEF_.pendingMs))return {ok:false,code:'ALREADY'};
 if(!force)p.setProperty(key,JSON.stringify({day,tries,at:now.getTime(),done:false}));
 if(!hmAgentAuthorized_())return {ok:false,code:'CONSENT_REQUIRED'};
 const cfg=hmAgentConfig_();if(!cfg.ready)return {ok:false,code:'NOT_CONFIGURED'};
 const r=hmOrgReadAsk_(cfg,hmBriefingQuestion_(kind,day,time),[],{orgRead:true,organization:false,revision:null,requireData:true},day);
 const raw=String(r&&r.answer||'').trim();
 if(!r||!r.ok||!raw||/^(?:Je n’ai pas obtenu|Les consultations nécessaires)/.test(raw))return {ok:false,code:r&&r.code||'NO_DATA'};
 const body=hmBriefingPlain_(raw).slice(0,HMG_BRIEF_.maxBody),title=kind==='morning'?'☀️ Briefing du matin':'🌙 Bilan du soir',id=hmPushId_('brief|'+kind+'|'+day+(force?'|'+now.getTime():''));
 if(n.internal||force)hmWithSheetLock_(()=>hmInboxRecord_([{id,title,body,at:now.getTime()}]));
 if(!force)p.setProperty(key,JSON.stringify({day,tries,at:now.getTime(),done:true}));
 let pushed=0;if(n.enabled&&hmPushConfigured_()){const job={id,title,body:(n.details?body:'Ton '+(kind==='morning'?'briefing du matin':'bilan du soir')+' est prêt dans HUMBLE MG.').slice(0,HMG_BRIEF_.maxPush)};for(const d of hmPushDevices_()){try{if(hmPushSend_(d,[job]).some(x=>x.id===id&&x.status==='sent'))pushed++;}catch(_){}}}
 return {ok:true,kind,title,body,pushed};
}
/** Bouton « Recevoir maintenant » des réglages de notifications (propriétaire). */
function hmBriefingNow_(kind){hmRequireOwner_();if(!HMG_BRIEF_.kinds.includes(kind))throw Error('Briefing invalide.');return hmDispatchBriefing_(new Date(),kind);}
/** Test depuis l'éditeur Apps Script : hmBriefingFromEditor_('morning') ou ('evening'). */
function hmBriefingFromEditor_(kind){
 const email=hmOwnerEmail_(),uid=hmProps_().getProperty('HMG_OWNER_AUTH_UID');if(!email||!hmUuid_(uid)||hmEmail_(Session.getActiveUser().getEmail())!==email||hmEmail_(Session.getEffectiveUser().getEmail())!==email)throw Error('Propriétaire non confirmé.');
 hmActor_={email,uid,isOwner:true};try{const r=hmDispatchBriefing_(new Date(),HMG_BRIEF_.kinds.includes(kind)?kind:'morning');console.log(JSON.stringify({ok:r.ok,code:r.code,pushed:r.pushed}));console.log(r.body||'');return {ok:r.ok,code:r.code||null};}finally{hmActor_=null;}
}
