/** V3.1 — Stockage Google Sheets privé, dédié et versionné. */
const HMG_SHEETS_ = Object.freeze({tab:'HMG_STATE_V31', magic:'HMG_STATE_V31', chunk:40000, maxBytes:8*1024*1024, columns:285, header:['format','revision','updated_at','chunk_count','sha256']});
function hmWithSheetLock_(fn){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{return fn();}finally{lock.releaseLock();}
}
function hmOwnerSheetId_(){const id=PropertiesService.getScriptProperties().getProperty('HMG_OWNER_SHEET_ID');if(!id||! /^[A-Za-z0-9_-]{20,120}$/.test(id))throw Error('Base propriétaire non configurée.');return id;}
function hmSpreadsheet_(){const m=hmEffectiveMember_(),ownerId=hmOwnerSheetId_();const id=m.isOwner?ownerId:hmMemberProps_().getProperty('HMG_PERSONAL_SHEET_ID');if(!id||(!m.isOwner&&id===ownerId))throw Error('Espace non initialisé.');return SpreadsheetApp.openById(id);}
function hmEnsureMemberSheet_(){const m=hmRequireMember_();if(m.isOwner)return;return hmWithSheetLock_(()=>{hmRequireMember_();const p=hmMemberProps_();let id=p.getProperty('HMG_PERSONAL_SHEET_ID');if(!id){const ss=SpreadsheetApp.create('HUMBLE MG — Mon espace personnel',10,HMG_SHEETS_.columns);id=ss.getId();p.setProperty('HMG_PERSONAL_SHEET_ID',id);}const ss=hmSpreadsheet_();if(!ss.getSheetByName(HMG_SHEETS_.tab))hmCreateStateSheet_(ss);return {ok:true};});}
function hmCreateStateSheet_(ss){const s=ss.insertSheet(HMG_SHEETS_.tab);if(s.getMaxColumns()<HMG_SHEETS_.columns)s.insertColumnsAfter(s.getMaxColumns(),HMG_SHEETS_.columns-s.getMaxColumns());const header=Array(HMG_SHEETS_.columns).fill('');HMG_SHEETS_.header.forEach((v,i)=>header[i]=v);s.getRange(1,1,2,HMG_SHEETS_.columns).setValues([header,hmStateRow_(null,0)]);SpreadsheetApp.flush();return s;}
function hmMySheet_(){hmRequireOwner_();return {url:hmSpreadsheet_().getUrl()};}
function hmStateSheet_(){
 const s=hmSpreadsheet_().getSheetByName(HMG_SHEETS_.tab);
 if(!s)throw Error('Base non initialisée : exécutez hmInitializeSheets dans Apps Script.');
 if(s.getMaxColumns()<HMG_SHEETS_.columns||s.getLastRow()!==2||s.getRange(1,1,1,5).getValues()[0].some((v,i)=>v!==HMG_SHEETS_.header[i]))throw Error('Structure de stockage inattendue. Aucune donnée remplacée.');
 return s;
}
function hmHash_(bytes){return 'h:'+Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes));}
function hmStateRow_(state,revision){
 const row=Array(HMG_SHEETS_.columns).fill('');row[0]=HMG_SHEETS_.magic;row[1]=revision;row[2]='t:'+new Date().toISOString();row[3]=0;
 if(state===null){if(revision!==0)throw Error('État vide invalide.');return row;}
 const bytes=Utilities.newBlob(JSON.stringify(state)).getBytes();
 if(bytes.length>HMG_SHEETS_.maxBytes)throw Error('Sauvegarde supérieure à 8 Mio. Exportez vos données.');
 const b64=Utilities.base64Encode(bytes),chunks=b64.match(/.{1,40000}/g)||[];
 if(chunks.length>row.length-5)throw Error('Taille de stockage dépassée.');
 row[3]=chunks.length;row[4]=hmHash_(bytes);chunks.forEach((v,i)=>row[5+i]='b:'+v);return row;
}
function hmReadSheetState_(s){
 const r=s.getRange(2,1,1,HMG_SHEETS_.columns).getValues()[0],revision=r[1],n=r[3];
 if(r[0]!==HMG_SHEETS_.magic||!Number.isSafeInteger(revision)||revision<0||typeof r[2]!=='string'||!r[2].startsWith('t:')||!Number.isFinite(Date.parse(r[2].slice(2)))||!Number.isInteger(n)||n<0||n>r.length-5)throw Error('En-tête de sauvegarde invalide.');
 if(r.slice(5+n).some(v=>v!==''))throw Error('Données résiduelles inattendues.');
 let state=null;
 if(n===0){if(revision!==0||r[4]!=='')throw Error('Sauvegarde vide incohérente.');}
 else{
  if(revision===0||r.slice(5,5+n).some(x=>typeof x!=='string'||!/^b:[A-Za-z0-9+/=]+$/.test(x)))throw Error('Fragments de sauvegarde invalides.');
  const bytes=Utilities.base64Decode(r.slice(5,5+n).map(x=>x.slice(2)).join(''));
  if(bytes.length>HMG_SHEETS_.maxBytes||hmHash_(bytes)!==r[4])throw Error('Sauvegarde altérée.');
  state=hmValidateState_(JSON.parse(Utilities.newBlob(bytes).getDataAsString('UTF-8')));
 }
 return {revision,state,updatedAt:r[2].slice(2)};
}
function hmReadState_(){return hmWithSheetLock_(()=>hmReadSheetState_(hmStateSheet_()));}
/** À exécuter manuellement dans l'éditeur après configuration de HMG_OWNER_EMAIL. */
function hmInitializeSheets_(){
 hmRequireOwner_();
 return hmWithSheetLock_(()=>{
  const ss=hmSpreadsheet_(),existing=ss.getSheetByName(HMG_SHEETS_.tab);
  if(existing){const r=hmReadSheetState_(hmStateSheet_());const result={ok:true,created:false,tab:HMG_SHEETS_.tab,revision:r.revision};console.log(JSON.stringify(result));return result;}
  const s=ss.insertSheet(HMG_SHEETS_.tab);
  if(s.getMaxColumns()<HMG_SHEETS_.columns)s.insertColumnsAfter(s.getMaxColumns(),HMG_SHEETS_.columns-s.getMaxColumns());
  const header=Array(HMG_SHEETS_.columns).fill('');HMG_SHEETS_.header.forEach((v,i)=>header[i]=v);
  s.getRange(1,1,2,HMG_SHEETS_.columns).setValues([header,hmStateRow_(null,0)]);
  SpreadsheetApp.flush();
  const r=hmReadSheetState_(hmStateSheet_());const result={ok:true,created:true,tab:HMG_SHEETS_.tab,revision:r.revision};console.log(JSON.stringify(result));return result;
 });
}
/** Test de lecture non destructif, à exécuter depuis l'éditeur. */
function hmTestSheets_(){hmRequireMember_();const r=hmReadState_(),result={ok:true,tab:HMG_SHEETS_.tab,revision:r.revision,initialized:r.state!==null};console.log(JSON.stringify(result));return result;}
