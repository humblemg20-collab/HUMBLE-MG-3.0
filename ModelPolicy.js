/** LOT 4 — Known standard-rate models; micro-USD/token, verified 2026-12-11.
 * Models are server configuration only. No user text or regex is used for model routing.
 */
const HMG_MODEL_POLICY_=Object.freeze({light:'gpt-6-luna',heavy:'gpt-6.1-terra',threshold:0.8,lightMax:9000,heavyMax:12000});
function hmModelRates_(model){
 const rates={
  'gpt-6-luna':{input:.10,cached:.01,write30:.125,write12:.25,output:.50,none:true},
  'gpt-6.1-terra':{input:1,cached:.05,write30:1.25,write12:2.5,output:5,none:true},
  'gpt-6.2-sol':{input:2,cached:.10,write30:2.5,write12:5,output:10,none:false}
 };
 return Object.hasOwn(rates,model)?rates[model]:null;
}
function hmModelConfig_(props){
 const p=props||hmProps_(),light=String(p.getProperty('HMG_MODEL_LIGHT')||HMG_MODEL_POLICY_.light).trim(),heavy=String(p.getProperty('HMG_MODEL_HEAVY')||HMG_MODEL_POLICY_.heavy).trim(),lr=hmModelRates_(light),hr=hmModelRates_(heavy);
 // LIGHT must be the lowest-cost supported model, or a supported explicitly configured alternative.
 const valid=!!lr&&lr.none===true&&!!hr&&hr.input>=lr.input&&hr.output>=lr.output;
 return {light,heavy,valid};
}
function hmModelLevel_(profile,complexity){
 // Internal fixed-purpose calls are not ambiguous user requests. Classifier and rolling summary remain LIGHT.
 if(profile==='intent_classifier'||profile==='working_memory'||profile==='profile_lessons')return 'light';
 if(complexity==='light'||complexity==='heavy')return complexity;
 return ['meeting_analysis','meeting_full','meeting_audit','meeting_segment','meeting_reviewer','meeting_consolidate','meeting_query','file_read'].includes(profile)?'heavy':'light';
}
function hmModelOutputLimit_(profile,level){
 const base=hmMeetingLimits_(profile).maxOutput;
 return level==='heavy'?Math.min(HMG_MODEL_POLICY_.heavyMax,Math.max(base+2000,Math.ceil(base*1.5))):Math.min(HMG_MODEL_POLICY_.lightMax,base);
}
function hmModelReserveMicro_(payload,model,maxOutput){
 const bytes=Utilities.newBlob(payload).getBytes().length,r=hmModelRates_(model);if(!r)throw Error('Modèle non tarifé.');
 // Conservative reservation: byte-based text upper estimate, worst cache-write tariff and long-context multipliers.
 const long=bytes>272000;return Math.max(HMG_AGENT_.reserve,Math.ceil(bytes*r.write12*(long?2:1)+maxOutput*r.output*(long?1.5:1)));
}
function hmModelPlan_(template,profile,complexity,charged,models){
 if(!models.valid)return {ok:false,code:'MODEL_CONFIG'};
 const requested=hmModelLevel_(profile,complexity),threshold=Math.floor(HMG_AGENT_.monthBudget*HMG_MODEL_POLICY_.threshold);
 const make=level=>{const body=JSON.parse(template),model=models[level],effort=level==='heavy'?'medium':'none',maxOutput=hmModelOutputLimit_(profile,level);body.model=model;body.service_tier='default';body.reasoning={effort};body.max_output_tokens=maxOutput;const payload=JSON.stringify(body);if(Utilities.newBlob(payload).getBytes().length>hmMeetingLimits_(profile).maxBytes)throw Error('Contexte trop volumineux.');return {ok:true,payload,profile,model,level,requestedLevel:requested,effort,maxOutput,reserved:hmModelReserveMicro_(payload,model,maxOutput),downgrade:null};};
 let plan=make(requested);if(requested==='heavy'&&(charged>=threshold||charged+plan.reserved>threshold)){plan=make('light');plan.downgrade=charged>=threshold?'budget_80':'projected_80';}return plan;
}
function hmModelPolicyView_(l,props){
 const m=hmModelConfig_(props),charged=l?.charged||0;return {lightModel:m.light,heavyModel:m.heavy,modelConfigValid:m.valid,lightOnly:charged>=Math.floor(HMG_AGENT_.monthBudget*HMG_MODEL_POLICY_.threshold),thresholdPercent:80,lightMaxOutput:HMG_MODEL_POLICY_.lightMax,heavyMaxOutput:HMG_MODEL_POLICY_.heavyMax,lightCalls:l?.lightCalls||0,heavyCalls:l?.heavyCalls||0,downgradedCalls:l?.downgradedCalls||0,lightUSD:(l?.lightCharged||0)/1e6,heavyUSD:(l?.heavyCharged||0)/1e6,reasoningTokens:l?.reasoningTokens||0};
}
function hmModelRecordReservation_(l,plan){
 l.count++;l.calls++;l.pending++;l.charged+=plan.reserved;const calls=plan.level+'Calls',cost=plan.level+'Charged';l[calls]=(l[calls]||0)+1;l[cost]=(l[cost]||0)+plan.reserved;if(plan.downgrade)l.downgradedCalls=(l.downgradedCalls||0)+1;
}
function hmModelStatus_(){hmRequireOwner_();return hmWithSheetLock_(()=>{hmRequireOwner_();const p=hmProps_(),l=hmAgentLedger_(p,hmAgentClock_());return {ok:true,usage:hmAgentUsageView_(l)};});}
