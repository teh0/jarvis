import fs from 'fs'; import path from 'path'
const ROOT='/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2/apps/atelier/src/renderer/src'
const all=[]; (function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())walk(p);else if(/\.(tsx?|css)$/.test(f))all.push(p)}})(ROOT)
function resolve(from,spec){let base
 if(spec.startsWith('@/'))base=path.join(ROOT,spec.slice(2));else if(spec==='cn')base=path.join(ROOT,'lib/cn');else if(spec.startsWith('.'))base=path.resolve(path.dirname(from),spec);else return null
 for(const ext of ['','.tsx','.ts','/index.tsx','/index.ts'])if(fs.existsSync(base+ext)&&fs.statSync(base+ext).isFile())return base+ext;return null}
const edges={}, named={} // named[file] = Set of imported names (or '*')
const re=/(?:import|export)\s+(type\s+)?([\s\S]*?)\s*from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g
for(const f of all){if(f.endsWith('.css'))continue;const src=fs.readFileSync(f,'utf8');edges[f]=[];let m
 while((m=re.exec(src))){const spec=m[3]||m[4]||m[5];const r=resolve(f,spec);if(!r)continue;edges[f].push(r);named[r]??=new Set()
  if(m[4]||m[5]){named[r].add('*');continue}
  const clause=m[2]||'';if(/\*/.test(clause)){named[r].add('*');continue}
  const def=clause.match(/^([A-Za-z_$][\w$]*)\s*(,|$)/);if(def&&!clause.startsWith('{'))named[r].add('default')
  const br=clause.match(/\{([\s\S]*)\}/);if(br)for(const n of br[1].split(',')){const nm=n.trim().replace(/^type\s+/,'').split(/\s+as\s+/)[0].trim();if(nm)named[r].add(nm)}}}
const isTest=f=>/\.test\.tsx?$/.test(f)
const seen=new Set();const q=[path.join(ROOT,'main.tsx')]
while(q.length){const f=q.pop();if(seen.has(f))continue;seen.add(f);for(const e of edges[f]||[])q.push(e)}
const rel=f=>path.relative(ROOT,f)
console.log('UNREACHABLE (non-test):');for(const f of all)if(!seen.has(f)&&!isTest(f))console.log('  ',rel(f),fs.readFileSync(f,'utf8').split('\n').length)
// who imports unreachable
console.log('\nIMPORTERS of each file (reachable-only):')
// unused exports among reachable files
console.log('\nUNUSED EXPORTS in reachable files (not imported by any reachable non-test file):')
const usedBy={};for(const f of seen){if(isTest(f))continue;const src=fs.readFileSync(f,'utf8')}
const namedReach={};
for(const f of seen){if(isTest(f)||f.endsWith('.css'))continue;const src=fs.readFileSync(f,'utf8');let m;const r2=new RegExp(re.source,'g')
 while((m=r2.exec(src))){const spec=m[3]||m[4]||m[5];const r=resolve(f,spec);if(!r)continue;namedReach[r]??=new Set();if(m[4]||m[5]){namedReach[r].add('*');continue}
  const clause=m[2]||'';if(/\*/.test(clause)){namedReach[r].add('*');continue}
  if(/^[A-Za-z_$][\w$]*\s*(,|$)/.test(clause)&&!clause.startsWith('{'))namedReach[r].add('default')
  const br=clause.match(/\{([\s\S]*)\}/);if(br)for(const n of br[1].split(',')){const nm=n.trim().replace(/^type\s+/,'').split(/\s+as\s+/)[0].trim();if(nm)namedReach[r].add(nm)}}}
for(const f of seen){if(f.endsWith('.css')||rel(f)==='main.tsx')continue;const src=fs.readFileSync(f,'utf8');const ex=[]
 for(const m of src.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm))ex.push([m[1],/^export\s+default/.test(m[0])])
 for(const m of src.matchAll(/^export\s*\{([^}]*)\}/gm))for(const n of m[1].split(','))if(n.trim())ex.push([n.trim().split(/\s+as\s+/).pop().trim().replace(/^type\s+/,''),false])
 const u=namedReach[f]||new Set();if(u.has('*'))continue
 // local use inside same file counts as used? report separately
 const unused=ex.filter(([n,d])=>!(d?u.has('default'):u.has(n))).map(([n,d])=>{const local=(src.match(new RegExp('\\b'+n+'\\b','g'))||[]).length>1;return n+(d?'(default)':'')+(local?'[used locally]':'')})
 if(unused.length)console.log('  ',rel(f),':',unused.join(', '))}
fs.writeFileSync(path.join(path.dirname(process.argv[1]),'reach.json'),JSON.stringify({reach:[...seen].map(rel),edges:Object.fromEntries(Object.entries(edges).map(([k,v])=>[rel(k),v.map(rel)]))},null,1))
