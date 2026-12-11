/** HMG invitations, no Supabase admin key. Confirmed Auth identity remains authoritative. */
const HMG_INVITE_TTL_=7*24*60*60*1000;
function hmInviteHash_(token){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,Utilities.newBlob(token).getBytes())).replace(/=+$/,'');}
function hmInviteSend_(email,onlyNew=false){
 hmRequireOwner_();email=hmEmail_(email);
 if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||email.length>254||email===hmOwnerEmail_())throw Error('Adresse invalide.');
 return hmWithSheetLock_(()=>{
  hmRequireOwner_();const p=hmProps_(),key='HMG_MEMBER_'+email,old=hmRegistry_(email),now=Date.now();
  if(old?.uid||onlyNew&&(old||p.getProperty(key)!==null))throw Error('Compte déjà lié ou invitation existante : utilisez la gestion des accès.');
  if(!old&&hmMemberList_().length>=20)throw Error('Limite pilote.');
  if(old?.issued&&now-old.issued<60000)throw Error('Réessayez dans une minute.');
  const token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
  if(!/^[a-f0-9]{64}$/.test(token))throw Error('Jeton invalide.');
  const link='https://digital.afrigreen24.com/#invite='+token;
  p.setProperty(key,JSON.stringify({status:'PENDING',uid:null,hash:hmInviteHash_(token),issued:now,expires:now+HMG_INVITE_TTL_}));
  let sent=false;
  try{if(MailApp.getRemainingDailyQuota()>0){MailApp.sendEmail({to:email,subject:'Votre invitation à HUMBLE MG 3.0',body:'Vous avez été invité à rejoindre HUMBLE MG 3.0.\n\nOuvrez ce lien personnel, valable 7 jours :\n'+link+'\n\nCréez votre compte avec votre adresse invitée ou connectez-vous si vous avez déjà un compte Humble Client. Confirmez votre adresse si nécessaire. Ne partagez pas ce lien. Aucun mot de passe ne vous sera demandé par e-mail.',name:'HUMBLE MG 3.0'});sent=true;}}catch(_){/* Admin can share the link manually if mail is unavailable. */}
  return {ok:true,sent,link,expires:now+HMG_INVITE_TTL_};
 });
}
function hmInviteInfo_(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw Error('Invitation invalide.');
 const hash=hmInviteHash_(token),now=Date.now();
 for(const [k,v] of Object.entries(hmProps_().getProperties())){if(!k.startsWith('HMG_MEMBER_'))continue;let m;try{m=JSON.parse(v)}catch(_){continue;}if(m.status==='PENDING'&&m.expires>now&&m.hash===hash)return {email:k.slice(11),expires:m.expires};}
 throw Error('Invitation invalide ou expirée.');
}
function hmRecoveryCheck_(){const m=hmRequireMember_();return {email:m.email};}
function hmAuthorizeMailFromEditor(){const e=hmOwnerEmail_();if(!e||hmEmail_(Session.getActiveUser().getEmail())!==e||hmEmail_(Session.getEffectiveUser().getEmail())!==e)throw Error('Propriétaire non confirmé.');return MailApp.getRemainingDailyQuota();}
