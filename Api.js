/** V3.5 Digital: HTTP bridge to the existing authenticated RPC dispatcher. */
function doPost(e){
  const reply=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
  try{
    const raw=e&&e.postData&&e.postData.contents;
    if(typeof raw!=='string'||raw.length>12*1024*1024)return reply({ok:false,code:'BAD_REQUEST'});
    const q=JSON.parse(raw);
    if(!q||typeof q!=='object'||Array.isArray(q)||typeof q.method!=='string'||!Array.isArray(q.args)||q.args.length>4||typeof q.token!=='string')return reply({ok:false,code:'BAD_REQUEST'});
    if(q.method==='hmInviteInfo'){if(q.token!==''||q.args.length!==1)throw Error('Invalid');return reply({ok:true,result:hmInviteInfo_(q.args[0])});}
    return reply({ok:true,result:hmRpc(q.token,q.method,q.args)});
  }catch(_){return reply({ok:false,code:'REQUEST_REFUSED'});}
}
