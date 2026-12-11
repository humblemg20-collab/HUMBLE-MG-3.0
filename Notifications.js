/** Rappels V3.2. Ne transmet que les notifications arrivées à échéance. */
const HM_NOTIFY_DEFAULTS_ = {enabled:false,details:false,internal:true,mission:15,appointment:30,routine:5,finance:1440};

function hmAlertTimeValid(v){return v==='off'||v==='default'||typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)}
function hmAlertKeyValid(k){return typeof k==='string'&&k.length<=550&&/^[A-Za-z0-9:%_.!~*'()-]+$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)}
// V83: date-effective alert rules for dynamically generated routines.
function hmGeneratedAlertKey(id){
 const p=/^pilot:(\d{4}-\d{2}-\d{2}):([^:]+):([^:]+)$/.exec(id||'');
 if(p)return {key:'pilot:'+p[2]+':'+p[3],date:p[1]};
 const r=/^routine-(\d{4}-\d{2}-\d{2})-(linkedin|greenin)$/.exec(id||'');
 return r?{key:'routine:'+r[2],date:r[1]}:null;
}
function hmGeneratedAlertRule(s,id){
 const g=hmGeneratedAlertKey(id);if(!g)return null;
 const rules=s.notifications?.seriesAlerts?.[g.key];
 if(!rules||typeof rules!=='object')return null;
 const k=Object.keys(rules).filter(x=>x<=g.date&&/^\d{4}-\d{2}-\d{2}$/.test(x)).sort().at(-1),v=rules[k];
 return v&&hmAlertTimeValid(v.at)?v:null;
}
function hmAlertChoice(s,id,base='default'){const a=s.notifications?.at||{};return Object.hasOwn(a,id)&&hmAlertTimeValid(a[id])?a[id]:hmGeneratedAlertRule(s,id)?.at??(hmAlertTimeValid(base)?base:'default')}


function hmNoticeText(v){return {title:typeof v?.title==='string'?Array.from(v.title.trim()).slice(0,80).join(''):'',body:typeof v?.body==='string'?Array.from(v.body.trim()).slice(0,240).join(''):''}}
function hmNoticeChoice(s,id,base){return hmNoticeText(Object.hasOwn(s.notifications?.texts||{},id)?s.notifications.texts[id]:hmGeneratedAlertRule(s,id)?.text??base)}
function hmNoticeContent(x,details){const def=x.kind==='appointment'?'Rendez-vous à venir':x.kind==='finance'?'Échéance financière':x.kind==='routine'?'Routine à venir':'Mission à venir';const time='Le '+x.date.split('-').reverse().join('/')+' à '+(x.time||x.at)+(x.exact?' · alerte '+x.at:x.lead?' · rappel '+x.lead+' min':'');return details?{title:x.text?.title||def,body:x.text?.body||(x.label+' · '+time).slice(0,500)}:{title:'HUMBLE MG 3.0',body:'Un rappel vous attend. '+time}}

function hmNotificationSettings_(s){
 const x=s&&s.notifications||{},out={...HM_NOTIFY_DEFAULTS_};
 for(const k of ['enabled','details'])out[k]=x[k]===true;out.internal=x.internal!==false;
 for(const k of ['mission','appointment','routine','finance'])if(Number.isInteger(x[k])&&x[k]>=0&&x[k]<=10080)out[k]=x[k];
 out.overrides=Object.create(null);
 if(x.overrides&&typeof x.overrides==='object'&&!Array.isArray(x.overrides))for(const [k,v] of Object.entries(x.overrides).slice(0,5000))if(/^[A-Za-z0-9:_-]{1,150}$/.test(k)&&Number.isInteger(v)&&v>=-1&&v<=10080)out.overrides[k]=v;
 out.at=Object.create(null);if(x.at&&typeof x.at==='object'&&!Array.isArray(x.at))for(const [k,v] of Object.entries(x.at).slice(0,10000))if(hmAlertKeyValid(k)&&hmAlertTimeValid(v))out.at[k]=v;
 out.texts=Object.create(null);if(x.texts&&typeof x.texts==='object'&&!Array.isArray(x.texts))for(const [k,v] of Object.entries(x.texts).slice(0,5000))if(hmAlertKeyValid(k))out.texts[k]=hmNoticeText(v);
 out.seriesAlerts=Object.create(null);let count=0;
 if(x.seriesAlerts&&typeof x.seriesAlerts==='object'&&!Array.isArray(x.seriesAlerts))for(const [k,rules] of Object.entries(x.seriesAlerts)){
  if(!hmAlertKeyValid(k)||!/^pilot:[^:]+:[^:]+$|^routine:(?:linkedin|greenin)$/.test(k)||!rules||typeof rules!=='object'||Array.isArray(rules))continue;
  const valid=Object.create(null);
  for(const [d,v] of Object.entries(rules)){if(count>=5000)break;if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||!v||!hmAlertTimeValid(v.at))continue;valid[d]={at:v.at,text:hmNoticeText(v.text)};count++;}
  if(Object.keys(valid).length)out.seriesAlerts[k]=valid;
 }
 const bx=x.briefing&&typeof x.briefing==='object'&&!Array.isArray(x.briefing)?x.briefing:{},hhmm=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 out.briefing={enabled:bx.enabled!==false,morning:hhmm(bx.morning)?bx.morning:'07:30',evening:hhmm(bx.evening)?bx.evening:'21:30',meetingPrep:Number.isInteger(bx.meetingPrep)&&bx.meetingPrep>=0&&bx.meetingPrep<=240?bx.meetingPrep:0,debrief:bx.debrief!==false,study:bx.study===true,weeklyReport:bx.weeklyReport===true};
 return out;
}

function hmSlotValid(time='',end=''){const ok=x=>typeof x==='string'&&(x===''||/^([01]\d|2[0-3]):[0-5]\d$/.test(x));return ok(time)&&ok(end)&&(!end||!!time&&end>time)}
function hmSlotFor(a,date){let result={time:a.time||'',end:a.end||''};for(const k of Object.keys(a.timeRules||{}).filter(k=>k<=date).sort())result=a.timeRules[k];return a.slots?.[date]||result}
function hmPilotScheduleRows(data,date){
 const db=data.dailyPilot||{},logs=db.logs?.[date]||{},paths=data.traguardo||[],out=[];
 for(const p of db.projects||[]){
  const rows=new Map((p.actions||[]).filter(a=>a.from<=date&&(!a.until||date<=a.until)).map(a=>[a.id,{id:a.id,label:a.label,main:a.main,...hmSlotFor(a,date),source:a}]));
  for(const [id,r] of Object.entries(logs))if(r.project===p.id&&!rows.has(id)&&!id.startsWith('path:'))rows.set(id,{id,label:r.label,main:false,historical:true,time:r.time||'',end:r.end||''});
  for(const a of rows.values()){const key='pilot:'+date+':'+encodeURIComponent(p.id)+':'+encodeURIComponent(a.id);const old=logs[a.id];out.push({key,date,project:p,action:a,done:!!(old?.done&&old.project===p.id&&old.label===a.label)})}
 }return out;
}

function hmReminderPlan_(s,now,legacy=false){
 if(!s)return [];const p=hmNotificationSettings_(s),checks=s.checks||{},deleted=new Set(s.deletedMissionIds||[]),events=s.calendarEvents||[],out=[];
 const day=Utilities.formatDate(now,'Europe/Rome','yyyy-MM-dd');
 const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
 const lower=shift(day,-1),upper=shift(day,8);
 const add=(id,label,date,time,kind,base,text)=>{
  const choice=hmAlertChoice(s,id,base);if(choice==='off')return;const exact=choice!=='default';const at=exact?choice:time;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(at)||date<lower||date>upper)return;
  let alert;try{alert=Utilities.parseDate(date+' '+at,'Europe/Rome','yyyy-MM-dd HH:mm').getTime();}catch(e){return;}
  if(!Number.isFinite(alert)||Utilities.formatDate(new Date(alert),'Europe/Rome','yyyy-MM-dd HH:mm')!==date+' '+at)return;
  let start=alert;if(exact&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){try{start=Utilities.parseDate(date+' '+time,'Europe/Rome','yyyy-MM-dd HH:mm').getTime()}catch{}}
  const lead=exact?0:Object.prototype.hasOwnProperty.call(p.overrides,id)?p.overrides[id]:p[kind];
  out.push({id,label:String(label||'Activité').slice(0,180),date,time,at,exact,kind,lead,start,text:hmNoticeChoice(s,id,text),due:exact?alert:lead<0?start:start-lead*60000});
 };
 for(const e of events){if(deleted.has(e.id)||!e.items?.length||e.items.every(x=>checks[x[0]]))continue;add(e.id,e.name,e.date,e.time,e.type==='Rendez-vous'?'appointment':e.type==='Routine'?'routine':'mission',e.alertAt,e.alertText);}
 for(let i=-1;i<=8;i++){const d=shift(day,i);for(const r of hmPilotScheduleRows(s,d))if(!r.done)add(r.key,r.project.name+' - '+r.action.label,d,r.action.time,'routine',r.action.source?.alertAt,r.action.source?.alertText);}
 const existing=new Set(events.map(e=>e.id));
 if(legacy)for(let i=-1;i<=8;i++){const d=shift(day,i);if(d<='2026-12-01')continue;for(const [k,label] of [['linkedin','Publication LinkedIn'],['greenin','Publication GreenIN24']]){const id='routine-'+d+'-'+k;if(deleted.has(id)||existing.has(id)||checks[d+'-'+k])continue;const r=(s.routineRules?.[k]||[]).filter(x=>x.from<=d).sort((a,b)=>b.from.localeCompare(a.from))[0];if(r?.enabled)add(id,label,d,r.time,'routine');}}
 for(const o of s.finance?.obligations||[]){const cents=Math.round(o.amount*100),paid=(s.finance.transactions||[]).filter(t=>t.obligationId===o.id).reduce((a,t)=>a+Math.round(t.amount*100),0);if(paid<cents)add('fin:'+o.id,o.label,o.due,'09:00','finance');}
 return out.sort((a,b)=>a.due-b.due||a.id.localeCompare(b.id));
}

function hmInboxRead_(){const p=hmMemberProps_();let rows=[];try{rows=JSON.parse(p.getProperty('HMG_NOTICE_INBOX')||'[]')}catch{}return Array.isArray(rows)?rows:[]}
function hmInboxWrite_(rows){rows=rows.sort((a,b)=>b.at-a.at).slice(0,40);while(rows.length&&Utilities.newBlob(JSON.stringify(rows)).getBytes().length>7800)rows.pop();hmMemberProps_().setProperty('HMG_NOTICE_INBOX',JSON.stringify(rows));return rows}
function hmInboxRecord_(jobs){const rows=hmInboxRead_(),ids=new Set(rows.map(r=>r.id));let changed=false;for(const j of jobs){if(ids.has(j.id))continue;ids.add(j.id);rows.push({id:j.id,title:j.title,body:j.body,at:j.at||Date.now(),read:false});changed=true}return changed?hmInboxWrite_(rows):rows}
function hmInboxAction_(action,payload){return hmWithSheetLock_(()=>{let rows=hmInboxRead_();if(action==='read'){if(typeof payload!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(payload))throw Error('Identifiant invalide');for(const r of rows)if(r.id===payload)r.read=true;rows=hmInboxWrite_(rows)}else if(action==='readAll'){for(const r of rows)r.read=true;rows=hmInboxWrite_(rows)}else if(action==='agentRead'){const ids=payload?.ids,all=payload?.all;if(!Array.isArray(ids)||!ids.length||ids.length>40||typeof all!=='boolean'||(!all&&ids.length!==1)||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)))throw Error('Proposition invalide');const unread=rows.filter(r=>!r.read).map(r=>r.id);if(ids.some(id=>!unread.includes(id))||all&&unread.length!==ids.length)return {ok:false,stale:true,inbox:rows,unread:unread.length};for(const r of rows)if(ids.includes(r.id))r.read=true;rows=hmInboxWrite_(rows);return {ok:true,inbox:rows,unread:rows.filter(r=>!r.read).length};}else if(action==='test'){const p=hmMemberProps_(),t=Date.now();if(t-Number(p.getProperty('HMG_INBOX_TEST')||0)<5000)throw Error('Attendez avant de relancer le test');p.setProperty('HMG_INBOX_TEST',String(t));const v=hmNoticeText(payload);rows=hmInboxRecord_([{id:hmPushId_(Utilities.getUuid()),title:v.title||'HUMBLE MG 3.0',body:v.body||'Notification interne de test',at:t}])}else if(action!=='inbox')throw Error('Opération invalide');return {inbox:rows,unread:rows.filter(r=>!r.read).length}})}

function hmNotificationOverview_(action,payload){hmRequireMember_();if(action!==undefined&&action!==null&&action!=='')return hmInboxAction_(action,payload);const s=hmReadState_().state,now=new Date(),p=hmNotificationSettings_(s);const rows=hmInboxRead_();return {inbox:rows,unread:rows.filter(r=>!r.read).length,settings:p,items:hmReminderPlan_(s,now,hmEffectiveMember_().isOwner).filter(x=>Math.max(x.start,x.due)>=now.getTime()-86400000).slice(0,150),relay:hmPushConfigured_(),publicKey:hmPushConfigured_()?hmProps_().getProperty('HMG_VAPID_PUBLIC'):'',engine:hmRequireMember_().isOwner?ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='hmDispatchReminders_'):null,workersReady:hmRequireMember_().isOwner?['hmDispatchReminders_','hmDispatchBriefingWorker_','hmDispatchMeetingsWorker_','hmDispatchProfileWorker_','hmDispatchReportWorker_'].every(k=>ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()===k)):null};}
function hmPushConfigured_(){const p=PropertiesService.getScriptProperties();return /^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/hmg-notification-worker$/.test(p.getProperty('HMG_PUSH_URL')||'')&&/^[A-Za-z0-9_-]{43,}$/.test(p.getProperty('HMG_PUSH_SECRET')||'')&&/^[A-Za-z0-9_-]{87}$/.test(p.getProperty('HMG_VAPID_PUBLIC')||'');}
function hmPushId_(value){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,Utilities.newBlob(value).getBytes())).replace(/=+$/,'');}

function hmPushSubscriptionValid_(s){return s&&typeof s.endpoint==='string'&&s.endpoint.length<2048&&(/^https:\/\/fcm\.googleapis\.com\/(?:wp|fcm\/send)\/[A-Za-z0-9_:%-]+$/.test(s.endpoint)||/^https:\/\/(?:[a-z0-9-]+\.)+notify\.windows\.com\/\?[^#\s]+$/i.test(s.endpoint))&&s.keys&&/^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh)&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth);}
function hmPushDevices_(){const p=hmMemberProps_();return Object.entries(p.getProperties()).filter(([k])=>/^HMG_PUSH_DEV_[A-Za-z0-9_-]{43}$/.test(k)).map(([k,v])=>({id:k.slice(13),...JSON.parse(v)}));}
function hmPushListDevices_(){hmRequireMember_();return hmWithSheetLock_(()=>hmPushDevices_().map(d=>({id:d.id,label:d.label,createdAt:d.createdAt})));}
function hmPushEnroll_(raw,label){hmRequireMember_();if(!hmPushConfigured_())return {ok:false,status:'relay'};if(typeof raw!=='string'||raw.length>4000||typeof label!=='string'||!label.trim()||label.length>60)return {ok:false,status:'invalid'};let x;try{x=JSON.parse(raw)}catch(e){return {ok:false,status:'invalid'}}const config=PropertiesService.getScriptProperties(),p=hmMemberProps_();if(x?.version!==1||x.publicKey!==config.getProperty('HMG_VAPID_PUBLIC'))return {ok:false,status:'key'};if(!hmPushSubscriptionValid_(x.subscription))return {ok:false,status:'provider'};return hmWithSheetLock_(()=>{const member=hmRequireMember_(),sub=x.subscription,id=hmPushId_(sub.endpoint),k='HMG_PUSH_DEV_'+id,claim='HMG_PUSH_CLAIM_'+id;const holder=config.getProperty(claim);if((holder&&holder!==member.email)||(!member.isOwner&&config.getProperty(k)))return {ok:false,status:'claimed'};if(!p.getProperty(k)&&hmPushDevices_().length>=3)return {ok:false,status:'limit'};p.setProperty(k,JSON.stringify({label:label.trim(),createdAt:new Date().toISOString(),subscription:{endpoint:sub.endpoint,keys:{p256dh:sub.keys.p256dh,auth:sub.keys.auth}}}));config.setProperty(claim,member.email);return {ok:true,id};});}
function hmPushRemove_(id,expected=null){hmRequireMember_();if(typeof id!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(id))throw Error('Identifiant invalide.');return hmWithSheetLock_(()=>{const member=hmRequireMember_(),p=hmMemberProps_(),c=PropertiesService.getScriptProperties();if(expected!==null){const device=hmPushDevices_().find(x=>x.id===id);if(!device||hmCalendarDigest_(device)!==expected)throw Error('Appareil modifié.');}p.deleteProperty('HMG_PUSH_DEV_'+id);p.deleteProperty('HMG_PUSH_SENT_'+id);if(c.getProperty('HMG_PUSH_CLAIM_'+id)===member.email)c.deleteProperty('HMG_PUSH_CLAIM_'+id);return {ok:true};});}
function hmPushSend_(device,jobs){const p=PropertiesService.getScriptProperties();const response=UrlFetchApp.fetch(p.getProperty('HMG_PUSH_URL'),{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+p.getProperty('HMG_PUSH_SECRET')},payload:JSON.stringify({subscription:device.subscription,jobs}),followRedirects:false,muteHttpExceptions:true});if(response.getResponseCode()!==200)throw Error('Relais indisponible : '+response.getResponseCode());const b=JSON.parse(response.getContentText());if(b.ok!==true||!Array.isArray(b.results))throw Error('Réponse invalide.');return b.results;}

function hmPushTest_(id,text){
 hmRequireMember_();if(!hmPushConfigured_())return {ok:false,status:'relay'};
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(id))return {ok:false,status:'unknown'};
 return hmWithSheetLock_(()=>{hmRequireMember_();const d=hmPushDevices_().find(x=>x.id===id);if(!d)return {ok:false,status:'unknown'};
 const p=hmMemberProps_(),k='HMG_TEST_'+id,now=Date.now(),wait=30000-(now-Number(p.getProperty(k)||0));if(wait>0)return {ok:false,status:'rate',seconds:Math.ceil(wait/1000)};
 p.setProperty(k,String(now));const v=hmNoticeText(text),job={id:hmPushId_(Utilities.getUuid()),title:v.title||'HUMBLE MG 3.0',body:v.body||'Notification de test'};
 try{const r=hmPushSend_(d,[job]).find(x=>x.id===job.id);if(r?.status==='expired'){const member=hmRequireMember_(),config=hmProps_(),claim='HMG_PUSH_CLAIM_'+id;p.deleteProperty('HMG_PUSH_DEV_'+id);p.deleteProperty('HMG_PUSH_SENT_'+id);if(config.getProperty(claim)===member.email)config.deleteProperty(claim)}return {ok:r?.status==='sent',status:r?.status||'unknown',code:Number(r?.code)||0}}catch(e){const code=String(e?.message||'').match(/(\d{3})$/);return {ok:false,status:'relay',code:code?Number(code[1]):0}}
 });
}
function hmDispatchForMember_(){
 let member;try{member=hmEffectiveMember_()}catch(e){return;}const p=hmMemberProps_();
 return hmWithSheetLock_(()=>{hmEffectiveMember_();const s=hmReadSheetState_(hmStateSheet_()).state,settings=hmNotificationSettings_(s);if(!settings.enabled&&!settings.internal)return;
 const now=new Date(),t=now.getTime(),items=hmReminderPlan_(s,now,hmEffectiveMember_().isOwner).filter(x=>x.lead>=0&&x.due<=t&&x.due>=t-10*60000&&(x.exact||x.start>=t-60000));if(!items.length)return;
 const id=x=>hmPushId_(x.id+'|'+x.due+'|'+x.lead);
 if(settings.internal)hmInboxRecord_(items.map(x=>({id:id(x),...hmNoticeContent(x,true),at:x.due})));
 if(!settings.enabled||!hmPushConfigured_())return;
 const jobs=items.map(x=>({id:id(x),...hmNoticeContent(x,settings.details)}));
 let errors=0;for(const d of hmPushDevices_()){const k='HMG_PUSH_SENT_'+d.id,ledger=JSON.parse(p.getProperty(k)||'{}');for(const [id,v] of Object.entries(ledger))if(v<t-15*60000)delete ledger[id];const capacity=Math.max(0,100-Object.keys(ledger).length);const batch=jobs.filter(j=>!Object.prototype.hasOwnProperty.call(ledger,j.id)).slice(0,Math.min(12,capacity));if(batch.length){try{const r=hmPushSend_(d,batch);if(r.some(x=>batch.some(j=>j.id===x.id)&&x.status==='expired')){p.deleteProperty('HMG_PUSH_DEV_'+d.id);p.deleteProperty(k);const config=PropertiesService.getScriptProperties();if(config.getProperty('HMG_PUSH_CLAIM_'+d.id)===member.email)config.deleteProperty('HMG_PUSH_CLAIM_'+d.id);continue;}for(const x of r)if(batch.some(j=>j.id===x.id)&&x.status==='sent')ledger[x.id]=t;if(r.some(x=>x.status==='retry'))errors++;}catch(e){errors++;}}p.setProperty(k,JSON.stringify(ledger));}if(errors)throw Error('Certains envois restent à réessayer.');});
}
/** Exécuter dans l’éditeur uniquement après avoir configuré les deux propriétés PUSH. */
function hmInstallNotificationTrigger_(){hmRequireOwner_();hmReadState_();return hmWithSheetLock_(()=>{hmRequireOwner_();const spec=[['hmDispatchReminders_',1],['hmDispatchBriefingWorker_',5],['hmDispatchMeetingsWorker_',5],['hmDispatchProfileWorker_',5],['hmDispatchReportWorker_',5]],installed=[];for(const [name,minutes] of spec){const existing=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===name);if(!existing.length)ScriptApp.newTrigger(name).timeBased().everyMinutes(minutes).create();else for(const t of existing.slice(1))ScriptApp.deleteTrigger(t);installed.push(name);}return {ok:true,installed};});}
function hmStopNotificationTrigger_(){hmRequireOwner_();for(const t of ScriptApp.getProjectTriggers())if(['hmDispatchReminders_','hmDispatchBriefingWorker_','hmDispatchMeetingsWorker_','hmDispatchProfileWorker_','hmDispatchReportWorker_'].includes(t.getHandlerFunction()))ScriptApp.deleteTrigger(t);return {ok:true};}

function hmDispatchReminders_(){if(hmEmail_(Session.getEffectiveUser().getEmail())!==hmOwnerEmail_())return;const p=hmProps_();const rows=[hmOwnerEmail_(),...Object.keys(p.getProperties()).filter(k=>k.startsWith('HMG_MEMBER_')).map(k=>k.slice(11))];let failed=0;for(const email of rows){const r=hmRegistry_(email);if(!r||r.status!=='ACTIVE'||!hmUuid_(r.uid))continue;hmActor_={email,uid:r.uid,isOwner:r.isOwner};try{if(!r.isOwner&&!hmMemberProps_().getProperty('HMG_PERSONAL_SHEET_ID'))continue;hmDispatchForMember_();}catch(e){failed++;}finally{hmActor_=null;}}if(failed)throw Error('Échec de certains rappels.');}
