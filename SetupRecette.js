/** Réservé au projet de recette exact; à exécuter depuis l’éditeur par le propriétaire. */
function hmConfigureRecette_(){
 const owner='humblemg2.0@gmail.com';
 if(ScriptApp.getScriptId()!=='1EZBfISsWuosewYQMNaMh1IJx06pXT3S5mKKSJgz8Elm-6r7uqemXU5UF'||hmEmail_(Session.getActiveUser().getEmail())!==owner||hmEmail_(Session.getEffectiveUser().getEmail())!==owner)throw Error('Projet ou propriétaire de recette incorrect.');
 const p=hmProps_();p.setProperties({HMG_OWNER_EMAIL:owner,HMG_OWNER_AUTH_UID:'fcec2718-de0e-455e-98c1-2267d2f307ba',HMG_OWNER_SHEET_ID:'1mcgpJGVaqbny5-qFv1UvcySL0Gl8KxCCPD1UKuVmSyk',HMG_AUTH_PUBLIC_KEY:'sb_publishable_5whojfQyLeYbspmP95li_A_8nui6xA3','HMG_MEMBER_humblemg2@gmail.com':JSON.stringify({status:'ACTIVE',uid:'91f93bd5-25bd-416c-bcc1-aaf41eb02a0a'})},false);
 return hmInitializeOwnerFromEditor_();
}
