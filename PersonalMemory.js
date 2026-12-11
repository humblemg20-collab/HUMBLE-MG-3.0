/** V31 — private conversation archive, separate from cockpit state. */
const HMG_MEMORY_=Object.freeze({tab:'HMG_AI_MEMORY_V1',maxThreads:100,maxNotes:100,maxMessages:2000,maxBytes:4000000,legacyBytes:34000,chunkSize:44000,maxChunks:122});
function hmMemoryText_(x,max){if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('Texte invalide.');return x;}
function hmMemoryBytes_(x){return Utilities.newBlob(JSON.stringify(x)).getBytes();}
function hmMemoryEncode_(x){const b=hmMemoryBytes_(x);if(b.length>HMG_MEMORY_.legacyBytes)throw Error('Archive simple trop volumineuse.');return 'b:'+Utilities.base64Encode(b);}
function hmMemoryDecode_(v){if(typeof v!=='string'||!/^b:[A-Za-z0-9+/=]+$/.test(v))throw Error('Archive invalide.');const b=Utilities.base64Decode(v.slice(2));if(b.length>HMG_MEMORY_.legacyBytes)throw Error('Archive simple trop volumineuse.');return JSON.parse(Utilities.newBlob(b).getDataAsString('UTF-8'));}
// V79: keep the original two-column format for small records; long threads use a manifest and
// contiguous base64 chunks in the same row. One setValues operation replaces the whole record.
function hmMemoryManifest_(v){
 if(typeof v!=='string'||!/^m:[A-Za-z0-9+/=]+$/.test(v)||v.length>14000)throw Error('Index archive invalide.');
 const a=JSON.parse(Utilities.newBlob(Utilities.base64Decode(v.slice(2))).getDataAsString('UTF-8'));
 if(a.kind!=='thread'||!Number.isSafeInteger(a.count)||a.count<1||a.count>HMG_MEMORY_.maxMessages||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>HMG_MEMORY_.maxBytes||!Number.isSafeInteger(a.chunks)||a.chunks!==Math.ceil(Math.ceil(a.bytes/3)*4/HMG_MEMORY_.chunkSize)||a.chunks<1||a.chunks>HMG_MEMORY_.maxChunks||typeof a.preview!=='string'||a.preview.length>1800)throw Error('Index archive incohérent.');
 return a;
}
function hmMemoryRows_(create){
 const m=hmRequireMember_(),ss=hmSpreadsheet_();let s=ss.getSheetByName(HMG_MEMORY_.tab);
 if(!s){if(!create)return {sheet:null,rows:[]};s=ss.insertSheet(HMG_MEMORY_.tab);s.getRange(1,1,1,2).setValues([['HMG_AI_MEMORY_V1','record']]);}
 const n=s.getLastRow();if(n<1||n>201||s.getRange(1,1,1,2).getValues()[0].join('|')!=='HMG_AI_MEMORY_V1|record')throw Error('Structure archive inattendue.');
 const seen=new Set(),rows=n===1?[]:s.getRange(2,1,n-1,2).getValues().map(([id,v],i)=>{
  const long=typeof v==='string'&&v.startsWith('m:'),a=long?hmMemoryManifest_(v):hmMemoryDecode_(v);
  if(!hmUuid_(id)||seen.has(id)||a.id!==id||a.uid!==m.uid||!['thread','note'].includes(a.kind)||!Number.isSafeInteger(a.rev)||a.rev<1)throw Error('Archive non valide.');
  seen.add(id);const row=i+2,r={...a,row};
  if(long){let cached=null;Object.defineProperty(r,'messages',{enumerable:true,get(){
   if(cached)return cached;
   if(s.getMaxColumns()<2+a.chunks)throw Error('Segments archive manquants.');
   const chunks=s.getRange(row,3,1,a.chunks).getValues()[0];
   if(chunks.some((c,j)=>typeof c!=='string'||!/^b:[A-Za-z0-9+/=]+$/.test(c)||c.length>HMG_MEMORY_.chunkSize+2||j<chunks.length-1&&c.length!==HMG_MEMORY_.chunkSize+2))throw Error('Segments archive invalides.');
   const bytes=Utilities.base64Decode(chunks.map(x=>x.slice(2)).join(''));
   if(bytes.length!==a.bytes)throw Error('Archive tronquée.');
   const data=hmMemoryMessages_(JSON.parse(Utilities.newBlob(bytes).getDataAsString('UTF-8')));
   if(data.length!==a.count)throw Error('Nombre de messages incohérent.');
   cached=data;return cached;
  }});}
  return r;
 });
 return {sheet:s,rows};
}
function hmMemoryCount_(a){return a.count===undefined?a.messages.length:a.count;}
function hmMemoryPublic_(r){const {uid,row,count,chunks,bytes,preview,...x}=r;return x;}
function hmMemoryReceipt_(a){return {id:a.id,rev:a.rev,count:a.messages.length,updated:a.updated};}
function hmMemoryListView_(threads,notes,p){const q=typeof p.query==='string'?p.query.trim().toLowerCase().slice(0,200):'';return {ok:true,threads:threads.filter(t=>!q||t.title.toLowerCase().includes(q)||t.messages.some(x=>x.content.toLowerCase().includes(q))).sort((a,b)=>b.updated.localeCompare(a.updated)).map(t=>({id:t.id,rev:t.rev,title:t.title,updated:t.updated,count:hmMemoryCount_(t),skillId:t.skillId||''})),notes:notes.sort((a,b)=>b.updated.localeCompare(a.updated)).map(hmMemoryPublic_)};}
function hmMemorySaveReply_(a,append,p,threads,notes){const r={ok:true,record:append?hmMemoryReceipt_(a):hmMemoryPublic_(a),conversationConstraints:hmWorkConstraintReceipt_(a.messages)};if(typeof p.listQuery==='string'&&p.listQuery.length<=200){try{r.list=hmMemoryListView_([...threads.filter(t=>t.id!==a.id),a],notes,{query:p.listQuery});r.listQuery=p.listQuery;}catch(_){/* A list failure never changes the confirmed save. */}}return r;}
function hmMemoryWriteThread_(sheet,row,a,old){
 const bytes=hmMemoryBytes_(a.messages);if(bytes.length>HMG_MEMORY_.maxBytes)return false;
 let values;
 if(hmMemoryBytes_(a).length<=HMG_MEMORY_.legacyBytes)values=[a.id,hmMemoryEncode_(a)];
 else{
  const {messages,...meta}=a,b64=Utilities.base64Encode(bytes),chunks=[];
  for(let i=0;i<b64.length;i+=HMG_MEMORY_.chunkSize)chunks.push('b:'+b64.slice(i,i+HMG_MEMORY_.chunkSize));
  if(chunks.length>HMG_MEMORY_.maxChunks)return false;
  const preview=[messages[0],...messages.slice(-3)].map(m=>m.content.slice(0,400)).join('\n').slice(0,1800);
  const manifest={...meta,count:messages.length,bytes:bytes.length,chunks:chunks.length,preview};
  let encoded='m:'+Utilities.base64Encode(hmMemoryBytes_(manifest));if(encoded.length>14000){manifest.preview=preview.slice(0,400);encoded='m:'+Utilities.base64Encode(hmMemoryBytes_(manifest));}if(encoded.length>14000)return false;values=[a.id,encoded,...chunks];
 }
 while(values.length<2+(old?.chunks||0))values.push('');
 if(sheet.getMaxColumns()<values.length)sheet.insertColumnsAfter(sheet.getMaxColumns(),values.length-sheet.getMaxColumns());
 sheet.getRange(row,1,1,values.length).setValues([values]);SpreadsheetApp.flush();return true;
}
function hmMemoryMessages_(a){if(!Array.isArray(a)||!a.length||a.length>HMG_MEMORY_.maxMessages)throw Error('Nombre de messages invalide.');return a.map(x=>{if(!x||!['user','assistant'].includes(x.role)||!['local','external','user'].includes(x.origin)||x.role==='user'&&x.origin!=='user'||x.role==='assistant'&&x.origin==='user')throw Error('Message invalide.');const scope=x.scope===null?null:x.scope;if(scope!==null&&!['planning','vision','finance','all'].includes(scope))throw Error('Périmètre invalide.');if(x.origin==='external'&&!scope||x.origin==='local'&&scope!==null)throw Error('Origine invalide.');if(x.visual!==undefined&&x.role!=='assistant')throw Error('Rapport visuel invalide.');return {role:x.role,content:hmMemoryText_(x.content,x.role==='assistant'?12000:6000),origin:x.origin,scope,...(x.visual!==undefined?{visual:hmVisualValidate_(x.visual)}:{}),...(x.role==='assistant'&&hmWorkEvent_(x.actionEvent)?{actionEvent:hmWorkEvent_(x.actionEvent)}:{}),...(typeof hmStandingArchiveOffer_==='function'&&hmStandingArchiveOffer_(x)?{standingOffer:hmStandingArchiveOffer_(x)}:{}),...(x.role==='user'&&hmWorkConstraintOps_(x.constraintOps,x.content)?.length?{constraintOps:hmWorkConstraintOps_(x.constraintOps,x.content)}:{})};});}
function hmMemory_(op,p,expectedAccount){const m=hmRequireMember_();if(m.email!==expectedAccount)throw Error('Session modifiée.');if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Requête invalide.');if(op==='aiConsent')return hmAgentSetConsent_(p.enabled);
 return hmWithSheetLock_(()=>{hmRequireMember_();const create=op==='save'||op==='addNote'||op==='agentAddNote',db=hmMemoryRows_(create),find=id=>db.rows.find(x=>x.id===id),threads=db.rows.filter(x=>x.kind==='thread'),notes=db.rows.filter(x=>x.kind==='note'),now=new Date().toISOString();
  if(op==='list')return hmMemoryListView_(threads,notes,p);
  if(op==='get'){const a=find(p.id);if(!a||a.kind!=='thread')return {ok:false,code:'NOT_FOUND'};const doc=m.isOwner&&a.skillId===HMG_MEETING_.id?hmMeetingRead_(a.id):null;return {ok:true,record:hmMemoryPublic_(a),conversationConstraints:hmWorkConstraintReceipt_(a.messages),meetingAvailable:!!doc,meetingTasks:doc?.record?.tasks||[]};}
  // Read an existing audit independently of conversation size, model budget or OpenAI consent.
  if(op==='meetingAuditPage'){hmRequireOwner_();const a=find(p.id);if(!a||a.kind!=='thread'||a.skillId!==HMG_MEETING_.id)return {ok:false,code:'NOT_FOUND'};if(!Number.isSafeInteger(p.page)||p.page<1||p.page>99)return {ok:false,code:'INVALID_PAGE'};const doc=hmMeetingRead_(a.id),audit=doc&&hmMeetingAuditLoad_(doc);if(!audit)return {ok:false,code:'NO_AUDIT'};if(p.page>audit.pages.length)return {ok:false,code:'PAGE_RANGE',total:audit.pages.length};return {ok:true,page:p.page,total:audit.pages.length,answer:audit.pages[p.page-1]};}
  if(op==='meetingSource'){hmRequireOwner_();const a=find(p.id);if(!a||a.kind!=='thread'||a.skillId!==HMG_MEETING_.id)return {ok:false,code:'NOT_FOUND'};const doc=hmMeetingRead_(a.id);return doc?{ok:true,source:doc.raw}:{ok:false,code:'NOT_FOUND'};}
  if(op==='save'){
   if(!hmUuid_(p.id)||!Number.isSafeInteger(p.rev)||p.rev<0)throw Error('Révision invalide.');
   const old=find(p.id),incoming=hmMemoryMessages_(p.messages),title=hmMemoryText_(p.title,100).trim(),skillId=p.skillId===undefined?(old?.skillId||''):p.skillId,append=p.appendFrom!==undefined;
   if(typeof skillId!=='string'||skillId.length>80||skillId&&!/^[a-zA-Z0-9_-]+$/.test(skillId)||old&&(old.skillId||'')!==skillId)throw Error('Skill de conversation invalide.');
   if(old&&old.kind!=='thread')throw Error('Type invalide.');
   if(append&&(!Number.isSafeInteger(p.appendFrom)||p.appendFrom<0||p.appendFrom>HMG_MEMORY_.maxMessages))throw Error('Position archive invalide.');
   if(old&&old.rev!==p.rev){
    const same=append?p.appendFrom+incoming.length===hmMemoryCount_(old)&&JSON.stringify(old.messages.slice(p.appendFrom))===JSON.stringify(incoming):JSON.stringify(old.messages)===JSON.stringify(incoming);
    if(old.rev===p.rev+1&&old.title===title&&same)return hmMemorySaveReply_(old,append,p,threads,notes);
    return {ok:false,code:'CONFLICT'};
   }
   if(!old&&(p.rev!==0||threads.length>=HMG_MEMORY_.maxThreads))return {ok:false,code:p.rev?'CONFLICT':'LIMIT'};
   if(append&&p.appendFrom!==(old?hmMemoryCount_(old):0))return {ok:false,code:'CONFLICT'};
   const messages=append?[...(old?.messages||[]),...incoming]:incoming;
   if(messages.length>HMG_MEMORY_.maxMessages||hmMemoryBytes_(messages).length>HMG_MEMORY_.maxBytes)return {ok:false,code:'THREAD_LIMIT'};
   const a={kind:'thread',id:p.id,uid:m.uid,rev:p.rev+1,title,created:old?.created||now,updated:now,messages,skillId,...(append&&old?.workingMemory?{workingMemory:old.workingMemory}:{})};
   if(!hmMemoryWriteThread_(db.sheet,old?.row||db.sheet.getLastRow()+1,a,old))return {ok:false,code:'THREAD_LIMIT'};
   return hmMemorySaveReply_(a,append,p,threads,notes);
  }
  if(op==='addNote'||op==='agentAddNote'){if(!hmUuid_(p.id))throw Error('Identifiant invalide.');const content=hmMemoryText_(p.content,1000).trim(),old=find(p.id);if(old){if(old.kind==='note'&&old.content===content)return {ok:true,record:hmMemoryPublic_(old)};return {ok:false,code:'CONFLICT'};}if(op==='agentAddNote'&&notes.some(n=>n.content===content))return {ok:false,code:'DUPLICATE'};if(notes.length>=HMG_MEMORY_.maxNotes)return {ok:false,code:'LIMIT'};const a={kind:'note',id:p.id,uid:m.uid,rev:1,content,created:now,updated:now};db.sheet.getRange(db.sheet.getLastRow()+1,1,1,2).setValues([[a.id,hmMemoryEncode_(a)]]);SpreadsheetApp.flush();return {ok:true,record:hmMemoryPublic_(a)};}
  if(op==='agentExportMeeting'||op==='agentDeleteMeeting'){hmRequireOwner_();const a=find(p.id);if(!a||a.kind!=='thread'||a.skillId!==HMG_MEETING_.id||a.rev!==p.rev)return {ok:false,code:'CONFLICT'};if(op==='agentExportMeeting'){const doc=hmMeetingRead_(a.id);if(!doc)return {ok:false,code:'NO_SOURCE'};return {ok:true,record:hmMemoryPublic_(a),source:doc.raw};}hmMeetingRemove_(a.id);SpreadsheetApp.flush();db.sheet.deleteRow(a.row);SpreadsheetApp.flush();return {ok:true};}
  if(op==='agentDelete'){const a=find(p.id);if(!a||!['note','thread'].includes(p.kind)||a.kind!==p.kind||a.rev!==p.rev||a.kind==='thread'&&a.skillId===HMG_MEETING_.id)return {ok:false,code:'CONFLICT'};db.sheet.deleteRow(a.row);SpreadsheetApp.flush();return {ok:true};}
  if(op==='delete'){const a=find(p.id);if(!a)return {ok:true};if(a.rev!==p.rev)return {ok:false,code:'CONFLICT'};if(m.isOwner&&a.kind==='thread'&&a.skillId===HMG_MEETING_.id)hmMeetingRemove_(a.id);db.sheet.deleteRow(a.row);SpreadsheetApp.flush();return {ok:true};}
  throw Error('Opération mémoire inconnue.');
 });
}
/** Only explicitly selected, owner-confirmed notes; no implicit retrieval of unrelated conversations. */
function hmMemorySelected_(ids){hmRequireOwner_();if(!Array.isArray(ids)||ids.length>5||ids.some(x=>!hmUuid_(x))||new Set(ids).size!==ids.length)throw Error('Sélection mémoire invalide.');if(!ids.length)return [];const notes=hmMemoryRows_(false).rows.filter(x=>x.kind==='note');return ids.map(id=>{const n=notes.find(x=>x.id===id);if(!n)throw Error('Décision supprimée : actualisez la mémoire.');return n.content;});}
