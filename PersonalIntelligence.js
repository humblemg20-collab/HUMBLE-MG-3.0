
/** Personal Intelligence history adapter — read only; called inside the existing member lock. */
const HMG_PI_HISTORY_LIMIT_=120;
function hmPiHistoryRow_(r){
 const moves=(r.changes||[]).filter(c=>c.kind==='mission'&&c.action==='RESCHEDULED'&&c.before?.date&&c.after?.date&&c.id).map(c=>({id:c.id,label:c.label,before:{date:c.before.date,time:c.before.time},after:{date:c.after.date,time:c.after.time}}));
 return {revision:r.revision,at:r.at,omitted:r.omitted||0,moves};
}
function hmPiHistory_(snapshot){
 const out={ok:true,limit:HMG_PI_HISTORY_LIMIT_,rows:[],totalRows:0,missing:0,revision:snapshot.revision};
 try{
  const sheet=hmBrainSheet_(false);if(!sheet||sheet.getLastRow()<2)return out;
  const last=sheet.getLastRow(),start=Math.max(2,last-HMG_PI_HISTORY_LIMIT_+1);
  const items=sheet.getRange(start,1,last-start+1,5).getValues().map(hmBrainDecode_).filter(r=>r.revision<=snapshot.revision);
  const recent=items[items.length-1];out.totalRows=last-1;out.missing=(recent?.missing||0)+Math.max(0,snapshot.revision-(recent?.revision??snapshot.revision));
  out.rows=items.map(hmPiHistoryRow_);
  return out;
 }catch(_){return {...out,ok:false,rows:[]};}
}
