import fs from 'fs'; import path from 'path'
const ROOT='/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2/apps/atelier/src/renderer/src'
const files=[];(function w(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())w(p);else if(/\.tsx$/.test(f))files.push(p)}})(ROOT)
const per={};const longCls=[];const rawBtnBig=[];let arb={};const sizes={};let styleCount=0;const stylePer={}
const bump=(o,k,n=1)=>o[k]=(o[k]||0)+n
for(const f of files){const rel=path.relative(ROOT,f);const src=fs.readFileSync(f,'utf8');const p=per[rel]={btn:0,btnBig:0,style:0,arb:0,long:0}
 // raw buttons
 for(const m of src.matchAll(/<button\b([\s\S]*?)>/g)){p.btn++;const cm=m[1].match(/className=(?:"([^"]*)"|\{cn\(([\s\S]*?)\)\}|\{`([^`]*)`\})/);if(cm){const s=(cm[1]||cm[2]||cm[3]||'').replace(/['"`,]/g,' ');const n=s.split(/\s+/).filter(x=>/^[!a-z\-\[]/.test(x)&&/[-:\[]/.test(x)||/^(flex|grid|block|hidden|truncate|relative|absolute|underline|italic|uppercase|shrink-0|grow|border|rounded|shadow|outline-none|sr-only|inline-flex|contents)$/.test(x)).length;if(n>8){p.btnBig++;rawBtnBig.push([rel+':'+(src.slice(0,m.index).split('\n').length),n])}}}
 // classnames strings
 for(const m of src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})|cn\(\s*'([^']*)'/g)){const s=m[1]||m[2]||m[3]||'';if(s.length>200){p.long++;longCls.push([rel+':'+(src.slice(0,m.index).split('\n').length),s.length])}}
 // arbitrary values: any token with [ ... ] in a class context, rough: scan all string literals
 for(const m of src.matchAll(/(?<![\w])([a-z][a-z0-9-]*:)*!?(-?[a-z][a-z0-9-]*)-\[([^\]\s]+)\]/g)){const util=m[2];const val=m[3];let kind
  if(/^var\(--|^--/.test(val))kind='var(--…)';else if(/^#|rgb|hsl|oklch|color-mix/.test(val))kind='raw colour';else if(/px$/.test(val))kind='px';else if(/rem$|em$/.test(val))kind='rem/em';else if(/%$|vh$|vw$|ch$|fr|calc|min\(|max\(|clamp/.test(val))kind='%/vh/calc/fr';else kind='other'
  bump(arb,util.replace(/-.*$/,'')+' '+kind);p.arb++
  if(util==='text'&&/px$|rem$/.test(val))bump(sizes,'text-['+val+']')}
 for(const m of src.matchAll(/\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl|tiny|micro|body|meta|caption|title|label|heading|display|small|big|huge)\b/g))bump(sizes,'text-'+m[1])
 for(const m of src.matchAll(/style=\{\{/g)){p.style++;styleCount++}
}
const tot=k=>Object.values(per).reduce((a,b)=>a+b[k],0)
console.log('raw <button:',tot('btn'),' with >8 utility classes:',tot('btnBig'),' long className>200:',tot('long'),' arbitrary:',tot('arb'),' inline style={{:',styleCount)
console.log('\nPER FILE (btn/btnBig/style/arb/long):');for(const [f,p] of Object.entries(per).sort((a,b)=>b[1].arb-a[1].arb))if(p.btn+p.style+p.arb+p.long)console.log(f.padEnd(40),p.btn,p.btnBig,p.style,p.arb,p.long)
console.log('\nARB by kind:');for(const [k,v] of Object.entries(arb).sort((a,b)=>b[1]-a[1]).slice(0,60))console.log(' ',k,v)
console.log('\nTEXT SIZES:');for(const [k,v] of Object.entries(sizes).sort((a,b)=>b[1]-a[1]))console.log(' ',k,v)
console.log('\nLONGEST classNames:');longCls.sort((a,b)=>b[1]-a[1]).slice(0,15).forEach(x=>console.log(' ',x.join(' ')))
console.log('\nBIGGEST raw buttons:');rawBtnBig.sort((a,b)=>b[1]-a[1]).slice(0,20).forEach(x=>console.log(' ',x.join(' ')))
