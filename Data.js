/** API interne google.script.run. Pas d'API publique ni de doPost. */
function hmSaveState_(payload,revision,expectedAccount){
 if(hmRequireMember_().email!==expectedAccount)throw Error('Session modifiée : rechargez votre espace.');
 if(typeof payload!=='string'||!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)throw Error('Requête invalide.');
 if(Utilities.newBlob(payload).getBytes().length>HMG_SHEETS_.maxBytes)throw Error('Sauvegarde supérieure à 8 Mio. Exportez vos données.');
 let d;try{d=JSON.parse(payload)}catch(e){throw Error('JSON invalide.');}
 d=hmValidateState_(d);
 return hmWithSheetLock_(()=>{
  hmRequireMember_();const s=hmStateSheet_(),old=hmReadSheetState_(s);
  if(old.revision!==revision)return {ok:false,code:'CONFLICT'};
  const row=hmStateRow_(d,revision+1);
  s.getRange(2,1,1,HMG_SHEETS_.columns).setValues([row]);SpreadsheetApp.flush();
  const saved=hmReadSheetState_(s);
  if(saved.revision!==revision+1)throw Error('Révision inattendue.');
  let brain;try{brain=hmBrainRecord_(old,saved)}catch(_){brain={ok:false,revision:saved.revision};}
  return {ok:true,revision:saved.revision,updatedAt:saved.updatedAt,brain};
 });
}
