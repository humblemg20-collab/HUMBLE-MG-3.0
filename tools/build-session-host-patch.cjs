'use strict';
// Rebuild the Hostinger patch from the public, exact deployed frontend baseline and the shared Apps Script session core.
// No private key, relay, or production setting is copied or published.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const input=process.argv[2],output=process.argv[3];if(!input||!output)throw Error('Usage: node tools/build-session-host-patch.cjs <verified-host-baseline> <output-directory>');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n').replace(/^\uFEFF/,'');
const rep=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing/duplicate source marker: '+a.slice(0,100));return s.replace(a,b);};
const login=read(path.join(__dirname,'..','Login.html')),begin=login.indexOf('let hmSession=null'),end=login.indexOf('async function hmCall(',begin);if(begin<0||end<0)throw Error('Session core missing');
const core=login.slice(begin,end).trim(),loader=login.match(/<section id="hmSessionLoading"[\s\S]*?<\/section>/)?.[0],style=login.match(/<style>#hmLogin\[hidden\][\s\S]*?<\/style>/)?.[0];if(!loader||!style)throw Error('Loader missing');
let index=read(path.join(input,'index.html'));index=rep(index,'<main id="hmLogin">',loader+'<main id="hmLogin" hidden>');index=rep(index,'</head>',style+'</head>');index=rep(index,'/hmg-digital.js?v=36','/hmg-digital.js?v=session-1');
let s=read(path.join(input,'hmg-digital.js'));const i=s.indexOf('let hmSession=null,hmRefreshing=null;'),j=s.indexOf('async function hmCall(',i);if(i<0||j<0)throw Error('Auth baseline changed');s=s.slice(0,i)+core+'\n'+s.slice(j);
const x=s.lastIndexOf('async function hmSignOut(){'),y=s.indexOf('\nfunction hmMount(',x);if(x<0||y<0)throw Error('Signout baseline changed');s=s.slice(0,x)+s.slice(y);
const m=s.indexOf("document.getElementById('hmLoginForm').onsubmit=",s.indexOf('function hmMount(')),n=s.indexOf('\n',m);if(m<0||n<0)throw Error('Form baseline changed');s=s.slice(0,m)+s.slice(n);
s=rep(s,'// V3.6: invite-only HMG access;', "function hmSessionAfterMount(){const brand=document.querySelector('.brand .logo');if(brand){const img=document.createElement('img');img.src='/icon-192.png';img.alt='';img.style.cssText='width:100%;height:100%;object-fit:contain;border-radius:inherit';brand.replaceChildren(img);}document.title='HUMBLE MG 3.0';}\n// V3.6: invite-only HMG access;");
s=rep(s,"const fragment=new URLSearchParams(location.hash.slice(1)), code=fragment.get('invite'), token=fragment.get('access_token'), type=fragment.get('type');","const fragment=new URLSearchParams(location.hash.slice(1)), code=fragment.get('invite'), token=fragment.get('access_token'), type=fragment.get('type');hmSessionEntryFlow=!!(code||token||fragment.has('error'));if(hmSessionEntryFlow)hmSessionShowLogin();");
s=rep(s,"done('Mot de passe modifié. Reconnectez-vous avec votre nouveau mot de passe.","await hmSessionLock(()=>hmSessionForget());done('Mot de passe modifié. Reconnectez-vous avec votre nouveau mot de passe.");
s=s.trimEnd()+"\nhmSessionBind();\n";new vm.Script(s);
fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'index.html'),index);fs.writeFileSync(path.join(output,'hmg-digital.js'),s);console.log('Host patch generated: index.html + hmg-digital.js');
