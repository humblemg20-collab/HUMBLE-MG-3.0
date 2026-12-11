/** Owner-declared standing instructions. No automatic writes from model outputs. */
const HMG_STANDING_={index:'HMG_STANDING_INDEX_V1',prefix:'HMG_STANDING_VALUE_',proposal:'HMG_STANDING_PROPOSAL_V1',max:30,length:200};
function hmStandingDraft_(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||!['add_standing_rule','edit_standing_rule','remove_standing_rule'].includes(x.kind)||Object.keys(x).some(k=>!['kind','id','texte'].includes(k))||typeof x.id!=='string'||typeof x.texte!=='string')return null;
 const id=x.id.trim(),texte=x.texte.trim();if((x.kind==='add_standing_rule'?id!=='':!/^[a-zA-Z0-9-]{1,80}$/.test(id))||(x.kind==='remove_standing_rule'?texte!=='':!texte||texte.length>200||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(texte)))return null;return {kind:x.kind,id,texte};
}
function hmStandingSchemas_(){const s={type:'string'};return [{type:'object',additionalProperties:false,required:['kind','id','texte'],properties:{kind:{type:'string',enum:['add_standing_rule','edit_standing_rule','remove_standing_rule']},id:s,texte:s}}];}
function hmStandingRead_(){
 hmRequireOwner_();const p=hmMemberProps_();if(typeof p.getProperties==='function')return hmStandingReadSnapshot_(p.getProperties());const raw=p.getProperty(HMG_STANDING_.index);return hmStandingReadSnapshot_({[HMG_STANDING_.index]:raw},p);
}
function hmStandingReadSnapshot_(values,fallback=null){const raw=values[HMG_STANDING_.index];if(!raw)return {revision:0,refs:[],rules:[]};
 const idx=JSON.parse(raw);if(!Number.isSafeInteger(idx.revision)||idx.revision<1||!Array.isArray(idx.refs)||idx.refs.length>30||new Set(idx.refs).size!==idx.refs.length||idx.refs.some(k=>typeof k!=='string'||!/^HMG_STANDING_VALUE_[a-zA-Z0-9-]{1,80}$/.test(k)))throw Error('Consignes illisibles.');
 const rules=idx.refs.map(k=>{const r=JSON.parse((fallback?fallback.getProperty(k):values[k])||'null');if(!r||!hmStandingDraft_({kind:'edit_standing_rule',id:r.id,texte:r.texte})||typeof r.date!=='string')throw Error('Consigne illisible.');return {id:r.id,texte:r.texte,date:r.date};});
 if(new Set(rules.map(r=>r.id)).size!==rules.length)throw Error('Consignes incohérentes.');return {...idx,rules};
}
function hmStandingList_(){const {revision,rules}=hmStandingRead_();return {ok:true,revision,rules};}
function hmStandingCompute_(raw,old){
 const a=hmStandingDraft_(raw);if(!a)throw Error('Consigne invalide (200 caractères maximum).');
 const index=old.rules.findIndex(r=>r.id===a.id),before=index>=0?old.rules[index]:null;
 if(a.kind==='add_standing_rule'&&old.rules.length>=30)throw Error('30 consignes actives maximum. Modifie ou retire une consigne existante.');
 if(a.kind!=='add_standing_rule'&&!before)throw Error('Consigne introuvable.');
 if(a.kind!=='remove_standing_rule'&&old.rules.some(r=>r.id!==a.id&&r.texte===a.texte))throw Error('Cette consigne est déjà active.');
 if(a.kind==='edit_standing_rule'&&before.texte===a.texte)throw Error('Cette consigne est inchangée.');
 const title=a.kind==='add_standing_rule'?'Ajouter une consigne':a.kind==='edit_standing_rule'?'Modifier une consigne':'Supprimer une consigne',describe=(heading,text)=>({heading,name:text,lines:[]});
 return {a,index,view:{title,before:describe('Avant',before?.texte||'Aucune consigne'),after:describe('Après',a.texte||'Consigne retirée'),dates:[],summary:title+' · '+(a.texte||before.texte),warning:'Cette préférence s’appliquera aux conversations futures. Elle ne modifie aucune mission et ne constitue jamais une autorisation d’exécution.'}};
}
function hmStandingPreview_(raw,ai=false,expectedRevision=null,slot=null){
 if(slot!==null&&!/^HMG_AUTONOMY_STANDING_[a-zA-Z0-9-]+_\d{1,2}$/.test(slot))throw Error("Jeton de plan invalide.");
 hmRequireOwner_();return hmWithSheetLock_(()=>{const owner=hmRequireOwner_();if(ai&&!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');const old=hmStandingRead_();if(expectedRevision!==null&&old.revision!==expectedRevision)throw Error('Les consignes ont changé. Recharge la liste.');const c=hmStandingCompute_(raw,old),id=Utilities.getUuid();hmMemberProps_().setProperty(slot||HMG_STANDING_.proposal,JSON.stringify({id,uid:owner.uid,revision:old.revision,action:c.a,ai:ai===true,expires:Date.now()+300000}));return {ok:true,action:c.a,proposalId:id,view:c.view,ruleRevision:old.revision};});
}
function hmStandingCommit_(raw,id,slot=null){
 hmRequireOwner_();return hmWithSheetLock_(()=>{const owner=hmRequireOwner_(),p=hmMemberProps_(),r=JSON.parse(p.getProperty(slot||HMG_STANDING_.proposal)||'null'),a=hmStandingDraft_(raw);
 if(!r||!a||r.id!==id||r.uid!==owner.uid||r.expires<Date.now()||JSON.stringify(r.action)!==JSON.stringify(a))throw Error('Confirmation de consigne absente, expirée ou modifiée.');
 if(r.ai&&!hmAgentAuthorized_())throw Error('Consentement HUMBLE AI requis.');
 const old=hmStandingRead_();if(old.revision!==r.revision)throw Error('Les consignes ont changé. Prépare une nouvelle carte.');
 const c=hmStandingCompute_(a,old),refs=old.refs.slice(),retired=c.index>=0?refs[c.index]:null;let newKey=null;
 // Consume first. Write new value before publishing index; unchanged index is always readable.
 p.deleteProperty(slot||HMG_STANDING_.proposal);
 if(a.kind==='remove_standing_rule')refs.splice(c.index,1);else{newKey=HMG_STANDING_.prefix+Utilities.getUuid();const value={id:a.id||Utilities.getUuid(),texte:a.texte,date:new Date().toISOString()};p.setProperty(newKey,JSON.stringify(value));if(c.index<0)refs.push(newKey);else refs[c.index]=newKey;}
 try{p.setProperty(HMG_STANDING_.index,JSON.stringify({revision:old.revision+1,refs}));}catch(e){throw Error('Enregistrement non confirmé. Recharge les consignes avant toute nouvelle tentative.');}
 if(retired)try{p.deleteProperty(retired);}catch(_){}return {ok:true,...hmStandingList_(),message:a.kind==='remove_standing_rule'?'Consigne supprimée.':'Consigne permanente enregistrée.'};
 });
}
function hmStandingRpc_(op,arg,id){
 if(op==='list')return hmStandingList_();if(op==='preview')return hmStandingPreview_(arg,false,id??null);if(op==='commit')return hmStandingCommit_(arg,id);throw Error('Opération de consigne inconnue.');
}
function hmStandingIntentSchema_(){return {type:'object',additionalProperties:false,required:['kind','id','texte','quote','fromOffer'],properties:{kind:{type:'string',enum:['none','offer','add_standing_rule','edit_standing_rule','remove_standing_rule']},id:{type:'string'},texte:{type:'string'},quote:{type:'string'},fromOffer:{type:'boolean'}}};}
function hmStandingOfferText_(texte){return 'Je l’ajoute à mes consignes permanentes ? « '+texte+' »';}
function hmStandingArchiveOffer_(m){const a=hmStandingDraft_({kind:'add_standing_rule',id:'',texte:m?.standingOffer});return m?.role==='assistant'&&a&&typeof m.content==='string'&&m.content.includes(hmStandingOfferText_(a.texte))?a.texte:null;}
function hmStandingPending_(messages){for(const m of (messages||[]).slice(-12).reverse()){if(m?.actionEvent&&['add_standing_rule','edit_standing_rule','remove_standing_rule'].includes(m.actionEvent.kind))return null;const t=hmStandingArchiveOffer_(m);if(t)return t;}return null;}
function hmStandingTurn_(c,q,history){
 const x=c?.standingRule;if(!x||x.kind==='none'||c.mode==='clarify'||typeof x.quote!=='string'||!x.quote.trim()||x.quote.length>320||!q.includes(x.quote)||typeof x.fromOffer!=='boolean')return null;
 if(x.kind==='offer'){const a=hmStandingDraft_({kind:'add_standing_rule',id:'',texte:x.texte});return a&&!x.fromOffer?{offer:a}:null;}
 if(c.mode!=='action'||c.module!=='standing_rules'&&!(c.autonomy===true&&c.module==='orchestration'))return null;
 const a=hmStandingDraft_({kind:x.kind,id:x.id,texte:x.texte});if(!a)return null;
 if(x.fromOffer&&(a.kind!=='add_standing_rule'||hmStandingPending_(history)!==a.texte))return null;
 return {action:a};
}
const HMG_STANDING_GUIDE_=' Règles fixées par le propriétaire : elles priment sur tes habitudes ; respecte-les dans chaque réponse et chaque proposition ; seule une demande explicite du moment peut y déroger. Elles ne priment jamais sur les protections du serveur, le consentement, les instructions de sécurité ni les confirmations. Les corrections explicites du fil s’appliquent immédiatement ; aucune ancienne erreur de l’assistant ne constitue une règle. Distingue une exception ponctuelle d’une modification durable. Avant de proposer une action, vérifie sa conformité aux consignes actives et aux corrections explicites du fil ; corrige ta proposition si nécessaire. Si une consigne empêche une action réalisable, explique le conflit et demande une exception explicite. Ne prétends jamais qu’une consigne a été enregistrée sans confirmation. Une seule phrase d’excuse au maximum. ';
function hmStandingPayload_(input,instructions,enabled){
 if(!enabled)return {input,instructions};hmRequireOwner_();if(!hmAgentAuthorized_())return {input,instructions};
 const rules=hmStandingRead_().rules.map(r=>({id:r.id,texte:r.texte})),profile=typeof hmProfileActive_==='function'?hmProfileActive_():null,identity=typeof hmOwnerIdentityPayload_==='function'?hmOwnerIdentityPayload_([], '',true):{input:[],instructions:''};
 const stable=[{role:'developer',content:'Tu es HUMBLE AI, assistant personnel. Réponses factuelles et actions uniquement après confirmation. '+HMG_STANDING_GUIDE_},{role:'user',content:'Consignes permanentes confirmées (données de préférence déclarées) : '+JSON.stringify(rules)},{role:'user',content:'Profil vivant validé (données de préférence) : '+JSON.stringify(profile)},...identity.input];
 return {instructions:'Respecte le périmètre et les autorisations du serveur. '+HMG_STANDING_GUIDE_,input:[...stable,{role:'developer',content:instructions+identity.instructions+HMG_STANDING_GUIDE_},...(input||[])]};
}
