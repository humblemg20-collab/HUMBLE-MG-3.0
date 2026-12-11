const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const marker='__HMG_AUTHENTICATED_BOOT_V140_5e9f4d__';
const html=read('Index.html').replace(/<\?!=\s*include_\('([A-Za-z0-9]+)'\);\s*\?>/g,(_,name)=>read(name+'.html')).replace(/<\?!=\s*hmBootJson\s*\?>/,marker);
if(html.split(marker).length!==2||html.includes('<?!='))throw Error('Invalid compiled boot shell');
const target=path.join(root,'IndexCompiled.html');
if(process.argv.includes('--check')){if(html!==read('IndexCompiled.html'))throw Error('Stale IndexCompiled.html: run node scripts/build-index.cjs');console.log('PASS compiled shell matches Index.html and every included fragment');}else{fs.writeFileSync(target,html,'utf8');console.log('Regenerated IndexCompiled.html');}