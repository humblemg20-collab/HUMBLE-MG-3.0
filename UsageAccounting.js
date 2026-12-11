/** Standard GPT-6 Luna text rates in micro-dollars per token, checked 2026-12-11. */
function hmUsageParts_(usage,model){
 const i=usage?.input_tokens,o=usage?.output_tokens,valid=Number.isSafeInteger(i)&&i>=0&&i<=1000000&&Number.isSafeInteger(o)&&o>=0&&o<=100000;
 if(!valid)return null;
 const d=usage.input_tokens_details||{},c=d.cached_tokens??0,w=d.cache_write_tokens??0,long=d.cache_write_tokens_details?.ttl_12h_tokens??0,short=d.cache_write_tokens_details?.ttl_30m_tokens??w-long;
 const validCache=[c,w,long,short].every(x=>Number.isSafeInteger(x)&&x>=0)&&c+w<=i&&long+short===w,known=model==='gpt-6-luna';
 // If the provider doesn't report cache details, do not claim a discount. Unsupported model prices remain estimates at the existing baseline.
 const cached=validCache?c:0,written=validCache?w:0,write12=validCache?long:0,write30=validCache?short:0;
 const inputFactor=i>272000?2:1,outputFactor=i>272000?1.5:1;
 const micro=known?Math.ceil(((i-cached-written)*0.10+cached*0.01+write30*0.125+write12*0.25)*inputFactor+o*0.50*outputFactor):Math.ceil(i*HMG_AGENT_.inputRate+o*HMG_AGENT_.outputRate);
 return {input:i,output:o,cached,written,write12,micro,known,cacheReported:validCache&&Number.isSafeInteger(d.cached_tokens),writeReported:validCache&&Number.isSafeInteger(d.cache_write_tokens)};
}
function hmUsageLog_(ticket,usage,parts){try{console.log(JSON.stringify({event:'HMG_OPENAI_USAGE',model:ticket.model||HMG_AGENT_.model,profile:ticket.profile||'default',input_tokens:parts?.input??null,cached_tokens:parts?.cacheReported?parts.cached:null,cache_write_tokens:parts?.writeReported?parts.written:null,cache_write_12h_tokens:parts?.writeReported?parts.write12:null,output_tokens:parts?.output??null,estimatedUSD:parts?parts.micro/1e6:null,pricingKnown:parts?.known===true,cacheUsageReported:parts?.cacheReported===true}));}catch(_){}}
