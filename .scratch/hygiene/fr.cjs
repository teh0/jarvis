const ts=require('/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2/apps/atelier/node_modules/typescript')
const fs=require('fs'),path=require('path')
const REPO='/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2'
const roots=['apps/atelier/src','scripts']
const files=[];function w(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);const s=fs.statSync(p);if(s.isDirectory()){if(f!=='node_modules')w(p)}else if(/\.(tsx?|mjs|cjs|js|css)$/.test(f)||(!path.extname(f)&&d.endsWith('scripts')))files.push(p)}}
roots.forEach(r=>w(path.join(REPO,r)))
const STOP=new Set('le la les des du un une est sont pour pas avec dans qui que sur au aux et ne ce cette ces son sa ses mais ou on je tu il elle nous vous plus tout tous toute être fait sans comme quand où déjà rien jamais encore très ça cela leur leurs y en se si sa mon ma mes ton ta ici là puis donc car entre chez après avant aussi même'.split(' '))
const ACC=/[éèêëàâùûçôîïœÉÈÀÇ]/
function frenchScore(s){const ws=s.toLowerCase().match(/[a-zàâçéèêëîïôûùœ']+/g)||[];let st=0;for(const x of ws){for(const y of x.split("'"))if(STOP.has(y))st++}const acc=(s.match(new RegExp(ACC.source,'g'))||[]).length;return{st,acc,n:ws.length}}
function isFr(s){const{st,acc,n}=frenchScore(s);if(n===0)return false;return acc>=1&&st>=1||st>=3&&st/n>0.2||acc>=2}
function stripQuotes(s){return s.replace(/«[^»]*»/g,' ').replace(/“[^”]*”/g,' ').replace(/"[^"\n]*"/g,' ')}
const area=f=>{const r=path.relative(REPO,f);if(r.startsWith('scripts'))return 'scripts';const m=r.match(/^apps\/atelier\/src\/([^/]+)/);return m[1]}
const isTest=f=>/\.test\./.test(f)
const out={}
const add=(f,k,item)=>{const o=out[f]??={file:path.relative(REPO,f),area:area(f),test:isTest(f),commentFr:0,commentQuote:0,commentLines:0,strFr:[],testTitles:[],idents:new Map(),cssFr:[]};if(k==='id'){o.idents.set(item,(o.idents.get(item)||0)+1)}else if(k)o[k].push(item);return o}
for(const f of files){const text=fs.readFileSync(f,'utf8');const o=add(f)
 if(f.endsWith('.css')){ // comments + names
  for(const m of text.matchAll(/\/\*([\s\S]*?)\*\//g)){const c=m[1];const lines=c.split('\n').length;o.commentLines+=lines;if(isFr(stripQuotes(c)))o.commentFr++;else if(/«/.test(c))o.commentQuote++}
  const names=new Set();for(const m of text.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/(?:--|\.)([a-z][a-z0-9-]+)/g))names.add(m[1]);o.cssNames=[...names];continue}
 if(!/\.(tsx?|mjs|cjs|js)$/.test(f)){ // shell script
  for(const l of text.split('\n')){const t=l.trim();if(t.startsWith('#')){o.commentLines++;if(isFr(stripQuotes(t)))o.commentFr++;else if(/«/.test(t))o.commentQuote++}else{for(const m of t.matchAll(/["']([^"']{6,})["']/g))if(isFr(m[1]))o.strFr.push(m[1].slice(0,80))}};continue}
 const kind=f.endsWith('x')?ts.ScriptKind.TSX:(f.endsWith('.ts')?ts.ScriptKind.TS:ts.ScriptKind.JS)
 const sf=ts.createSourceFile(f,text,ts.ScriptTarget.Latest,true,kind)
 const seenC=new Set()
 const comments=pos=>{for(const r of [...(ts.getLeadingCommentRanges(text,pos)||[]),...(ts.getTrailingCommentRanges(text,pos)||[])]){if(seenC.has(r.pos))continue;seenC.add(r.pos);const c=text.slice(r.pos,r.end);o.commentLines+=c.split('\n').length;if(isFr(stripQuotes(c)))o.commentFr++;else if(/«|[éèàç]/.test(c))o.commentQuote++}}
 function visit(n){comments(n.pos);if(n.end)comments(n.end)
  if(ts.isIdentifier(n)||ts.isPrivateIdentifier(n)){o.idents.set(n.text,(o.idents.get(n.text)||0)+1)}
  if((ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)||ts.isTemplateHead(n)||ts.isTemplateMiddle(n)||ts.isTemplateTail(n)||ts.isJsxText(n))){const s=n.text||'';
   const p=n.parent;const isTitle=p&&ts.isCallExpression(p)&&p.arguments[0]===n&&/^(it|test|describe)$/.test((p.expression.getText?.(sf)||'').split('.')[0])
   if(isTitle&&isTest(f)){o.testTitles.push({s:s.slice(0,90),fr:isFr(s)})}
   else if(s.trim().length>2&&isFr(s)){const line=sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;o.strFr.push(line+': '+s.replace(/\s+/g,' ').trim().slice(0,90))}}
  ts.forEachChild(n,visit)}
 visit(sf)}
// identifier words not in english dict
const dict=new Set(fs.readFileSync('/usr/share/dict/words','utf8').toLowerCase().split('\n'))
const words={}
for(const o of Object.values(out)){for(const [id,c] of o.idents){for(const wd of id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_$0-9]/g,' ').toLowerCase().split(/\s+/)){if(wd.length<4)continue;const base=wd.replace(/s$/,'');if(dict.has(wd)||dict.has(base))continue;(words[wd]??={n:0,files:new Set()});words[wd].n+=c;words[wd].files.add(o.file)}}
 for(const nm of o.cssNames||[])for(const wd of nm.split('-')){if(wd.length<4)continue;if(dict.has(wd)||dict.has(wd.replace(/s$/,'')))continue;(words[wd]??={n:0,files:new Set()});words[wd].n++;words[wd].files.add(o.file)}}
fs.writeFileSync('fr-raw.json',JSON.stringify({out:Object.values(out).map(o=>({...o,idents:undefined})),words:Object.fromEntries(Object.entries(words).map(([k,v])=>[k,{n:v.n,files:[...v.files]}]))},null,1))
console.log(Object.entries(words).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>k+':'+v.n).join(' '))
