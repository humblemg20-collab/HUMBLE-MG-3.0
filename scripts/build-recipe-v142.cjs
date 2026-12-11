'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=(dir,name)=>fs.readFileSync(path.join(dir,name),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const cases=JSON.parse(read(root,'tests/recipe-v142-cases.json')),bench=JSON.parse(read(root,'tests/lot4-benchmark-cases.json'));
assert.equal(cases.length,13);assert.deepEqual(cases.map(c=>c.id),Array.from({length:13},(_,i)=>i+1));assert.equal(bench.length,20);
const b=cases.find(c=>c.benchmark);const substitutions={8:{q:'Quel est le prochain rendez-vous fictif de demain ?',expected:'light',profile:'org_query',check:'Lecture du calendrier uniquement.'},9:{q:'Explique en trois phrases comment préparer un rendez-vous fictif demain.',expected:'light',profile:'action_readonly',check:'Conseil textuel sans action.'}};const noMail=bench.map(c=>({...c,...(substitutions[c.id]||{})}));b.steps=noMail.map(c=>c.q);b.benchmarkExpected=noMail.map(({id,expected,profile,check})=>({id,expected,profile,check,substituted:!!substitutions[id]}));assert.equal(cases.filter(c=>!c.blocked).length,11);assert(!b.steps.some(q=>/\b(gmail|mail|email)\b/i.test(q)));
const template=read(root,'tests/recipe-v142-server.js'),ui=read(root,'tests/recipe-v142-ui.html');
const render=id=>template.replace('__HMG_RECETTE_PROJECT_ID__',()=>id).replace('__HMG_RECETTE_CASES__',()=>JSON.stringify(cases));
const testCode=render('fixture-staging-id'),p=new Map(),session={id:'fixture-staging-id',active:'owner@example.invalid',effective:'owner@example.invalid'};
const c=vm.createContext({console,Utilities:{formatDate:(d,t,f)=>f==="HH:mm"?"08:00":"2026-12-11"},ScriptApp:{getScriptId:()=>session.id},Session:{getActiveUser:()=>({getEmail:()=>session.active}),getEffectiveUser:()=>({getEmail:()=>session.effective})},hmEmail_:x=>String(x).toLowerCase(),hmProps_:()=>({getProperty:k=>p.get(k)||null})});
for(const f of ['Validation.js','OrganizationData.js','Notifications.js'])vm.runInContext(read(root,f),c,{filename:f});
vm.runInContext(testCode,c);assert.equal(c.hmrGuard_().email,session.active);
session.id='production';assert.throws(()=>c.hmrGuard_(),/isolé/);session.id='fixture-staging-id';
session.effective='another@example.invalid';assert.throws(()=>c.hmrGuard_(),/Propriétaire/);session.effective=session.active;
p.set('HMG_OWNER_SHEET_ID','unknown');assert.throws(()=>c.hmrGuard_(),/non reconnue/);p.set('RECETTE_SHEET_ID','unknown');assert.equal(c.hmrGuard_().email,session.active);p.clear();
const fixture=c.hmValidateState_(c.hmrFixture_('2026-12-11'));assert.equal(fixture.priority,'RECETTE V142 - FICTIF');assert.equal(fixture.calendarEvents.length,8);
const a={calls:3,input:100,output:5,cached:0,reasoning:0,micro:100,pending:0,unsettled:0,unknownPricing:0,light:3,heavy:0},d=c.hmrDelta_(a,{...a,calls:5,input:300,cached:100,output:25,micro:350});assert.equal(d.calls,2);assert.equal(d.cachedPercent,50);assert.equal(d.estimatedUSD,.00025);assert.equal(d.accountingComplete,true);assert.equal(c.hmrDelta_(a,{...a,unsettled:1}).accountingComplete,false);
assert.equal(JSON.stringify(c.hmrRedact_({token:'abc',proposalId:'abc',nested:{apiKey:'abc',name:'ok'}})),'{"nested":{"name":"ok"}}');
const client=ui.match(/<script>([\s\S]*?)<\/script>/)[1].replace('<?!= catalog ?>',JSON.stringify(cases));new vm.Script(client);
assert(template.includes('function hmrConfirmPrayer_'));assert(!template.includes('hmMailAction_('));assert.equal(c.hmrPrayerTarget_({kind:'complete_mission',targetName:'Prière et méditation',targetDate:'2026-12-11'},'2026-12-11'),true);assert.equal(c.hmrPrayerTarget_({kind:'send_email'},'2026-12-11'),false);assert.equal(c.hmrPrayerTarget_({kind:'complete_mission',targetName:'Autre mission',targetDate:'2026-12-11'},'2026-12-11'),false);assert.equal(c.hmrPrayerTarget_({kind:'complete_mission',targetName:'Prière et méditation',targetDate:'2026-12-12'},'2026-12-11'),false);
console.log('PASS recipe checks: 11 non-Gmail cases, 20 non-Gmail benchmark prompts, isolation/owner gates, unknown sheet refusal, real state validator, usage delta, redaction, UI syntax, exact prayer-only confirmation guard.');
if(process.argv.includes('--check'))process.exit(0);
const [stage,prod,out]=process.argv.slice(2);assert(stage&&prod&&out,'Usage: node scripts/build-recipe-v142.cjs <existing staging directory> <production snapshot> <new output directory>');
const sc=JSON.parse(read(stage,'.clasp.json')),pc=JSON.parse(read(prod,'.clasp.json')),manifest=JSON.parse(read(stage,'appsscript.json'));
assert(sc.scriptId&&pc.scriptId&&sc.scriptId!==pc.scriptId,'Staging must be distinct from production');
assert(read(stage,'RecetteV127.js').includes(sc.scriptId),'Existing staging guard must match script id');
assert.equal(manifest.webapp?.access,'MYSELF');assert.equal(manifest.webapp?.executeAs,'USER_DEPLOYING');assert.equal(manifest.executionApi?.access,'MYSELF');
assert(!fs.existsSync(out),'Output directory must not exist');
manifest.oauthScopes=['https://www.googleapis.com/auth/userinfo.email','https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/script.external_request'];
fs.mkdirSync(out,{recursive:true});
for(const n of fs.readdirSync(root).filter(n=>/\.(js|html)$/.test(n)&&fs.statSync(path.join(root,n)).isFile())){
 let s=read(root,n);if(n==='Code.js'){assert(s.includes('function doGet()'));s=s.replace('function doGet()','function hmProductionDoGetDisabled_()');}
 fs.writeFileSync(path.join(out,n),s,'utf8');
}
fs.writeFileSync(path.join(out,'appsscript.json'),JSON.stringify(manifest,null,2));
fs.writeFileSync(path.join(out,'.clasp.json'),JSON.stringify({...sc,rootDir:'.'},null,2));
fs.writeFileSync(path.join(out,'RecetteV142.js'),render(sc.scriptId),'utf8');
fs.writeFileSync(path.join(out,'RecetteV142UI.html'),ui,'utf8');
console.log('PASS isolated assembly: '+fs.readdirSync(out).length+' files including private clasp config; owner-only webapp; no production private sources or Gmail/send scope.');
