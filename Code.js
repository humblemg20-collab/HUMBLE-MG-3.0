/** V3.4 — login shell only; no personal data before authentication. */
function doGet(){try{const t=HtmlService.createTemplateFromFile('Login');t.hmAuthConfig=JSON.stringify({url:HM_AUTH_ORIGIN_,key:hmPublicKey_()}).replace(/</g,'\\u003c');return t.evaluate().setTitle('HUMBLE MG 3.0 — Connexion').addMetaTag('viewport','width=device-width,initial-scale=1');}catch(e){return HtmlService.createHtmlOutput('HUMBLE MG — authentification indisponible.');}}
function hmRpc(token,method,args){if(!Array.isArray(args)||args.length>4)throw Error('Requête invalide.');const allowed={open:hmOpen_,hmSaveState:hmSaveState_,hmNotificationOverview:hmNotificationOverview_,hmPushListDevices:hmPushListDevices_,hmPushEnroll:hmPushEnroll_,hmPushRemove:hmPushRemove_,hmPushTest:hmPushTest_,hmInstallNotificationTrigger:hmInstallNotificationTrigger_,hmStopNotificationTrigger:hmStopNotificationTrigger_,hmMemberList:hmMemberList_,hmMemberSet:hmMemberSet_,hmInviteSend:hmInviteSend_,hmRecoveryCheck:hmRecoveryCheck_,hmMySheet:hmMySheet_,hmAgentAsk:hmAgentAsk_,hmBriefingNow:hmBriefingNow_,hmMailAction:hmMailAction_,hmMailConsent:hmMailConsent_,hmProfileAction:hmProfileAction_,hmOwnerIdentitySettings:hmOwnerIdentitySettings_,hmStandingRpc:hmStandingRpc_,hmReportPreview:hmReportPreview_,hmReportPdf:hmReportPdf_,hmFeedbackRecord:hmFeedbackRecord_,hmFeedbackSettings:hmFeedbackSettings_,hmSecretarySettings:hmSecretarySettings_,hmPlanCommit:hmPlanCommit_,hmCalendarReorganize:hmCalendarReorganize_,hmMissionCheckCommit:hmMissionCheckCommit_,hmAgentSmoke:hmAgentSmoke_,hmMemory:hmMemory_};if(!Object.prototype.hasOwnProperty.call(allowed,method))throw Error('Opération inconnue.');hmActor_=hmAuthenticate_(token);try{return allowed[method](...args);}finally{hmActor_=null;}}
function hmOpen_(){const member=hmRequireMember_();hmEnsureMemberSheet_();const boot=hmWithSheetLock_(()=>{const sheet=hmStateSheet_();let b=hmReadSheetState_(sheet);if(member.isOwner){try{b=hmDec07PlanningImportLocked_(sheet,b);}catch(_){b=hmReadSheetState_(sheet);b.weeklyImport={ok:false,code:'IMPORT_NOT_CONFIRMED'};}}const history=hmBootHistoryFast_(b);b.brain=history.brain;b.intelligence=history.intelligence;return b;});boot.agent=hmAgentStatus_();boot.actionRegistry=hmActionRegistry_();boot.account=member;boot.legacy=member.isOwner?hmOwnerLegacy_():{tasks:[],routine:[],extra:[]};return hmRenderBootFast_(boot);}
function include_(name) {
  const allowed = ["StylesExtension06", "StylesExtension05", "StylesExtension04", "StylesExtension03", "StylesExtension02", "StylesExtension01", "StylesSocle", "ScriptDate", "ScriptParametres", "ScriptBilans", "ScriptFinances", "ScriptLivrables", "ScriptMissions", "ScriptDailyRoutine", "ScriptVueEnsemble", "ScriptCalendrier", "ScriptSyncPilot", "ScriptSocleVision", "PageEspace", "DialogMission", "ScriptPersistance", "ScriptNotifications", "ScriptAccounts", "ScriptPersonalBrain", "ScriptPersonalIntelligence", "ScriptMarkdown", "ScriptAgentFiles", "ScriptPersonalAgent", "StylesResponsive", "ScriptResponsive"];
  if (allowed.indexOf(name) === -1) throw new Error('Fragment non autorisé');
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/** Owner editor only (underscore suffix excludes google.script.run). */
function hmInitializeOwnerFromEditor_(){const email=hmOwnerEmail_(),uid=hmProps_().getProperty('HMG_OWNER_AUTH_UID');if(!email||!hmUuid_(uid)||hmEmail_(Session.getActiveUser().getEmail())!==email||hmEmail_(Session.getEffectiveUser().getEmail())!==email)throw Error('Propriétaire non confirmé.');hmActor_={email,uid,isOwner:true};try{return hmInitializeSheets_();}finally{hmActor_=null;}}

function hmRenderBootFast_(boot){const json=JSON.stringify(boot).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');try{const shell=HtmlService.createHtmlOutputFromFile("IndexCompiled").getContent(),marker="__HMG_AUTHENTICATED_BOOT_V140_5e9f4d__",at=shell.indexOf(marker);if(at>=0&&shell.indexOf(marker,at+marker.length)<0)return shell.slice(0,at)+json+shell.slice(at+marker.length);}catch(_){}const t=HtmlService.createTemplateFromFile("Index");t.hmBootJson=json;return t.evaluate().getContent();}

function hmBootHistoryFast_(snapshot){
 try{
  const brain={ok:true,revision:snapshot.revision,sourceCounts:hmBrainCounts_(hmBrainProject_(snapshot.state)),records:0,missing:0,entries:[]};
  const intelligence={ok:true,limit:HMG_PI_HISTORY_LIMIT_,rows:[],totalRows:0,missing:0,revision:snapshot.revision};
  const sheet=hmBrainSheet_(false);if(!sheet)return {brain,intelligence};
  const last=sheet.getLastRow();if(last<2)return {brain,intelligence};
  const start=Math.max(2,last-HMG_PI_HISTORY_LIMIT_+1),raw=sheet.getRange(start,1,last-start+1,5).getValues(),decoded=raw.map(hmBrainDecode_);
  const recent=decoded.filter(r=>r.revision<=snapshot.revision),entries=decoded.slice(-20).filter(r=>r.revision<=snapshot.revision).reverse();
  brain.records=last-1;brain.entries=entries;const latest=entries[0];brain.missing=(latest?.missing||0)+Math.max(0,snapshot.revision-(latest?.revision??snapshot.revision));brain.lastRevision=latest?.revision??null;
  intelligence.totalRows=last-1;const newest=recent[recent.length-1];intelligence.missing=(newest?.missing||0)+Math.max(0,snapshot.revision-(newest?.revision??snapshot.revision));intelligence.rows=recent.map(hmPiHistoryRow_);
  return {brain,intelligence};
 }catch(_){return {brain:hmBrainSafeOverview_(snapshot),intelligence:hmPiHistory_(snapshot)};}
}
