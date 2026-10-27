import fs from 'fs'; import path from 'path'
const ROOT='/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2/apps/atelier/src/renderer/src'
const r=JSON.parse(fs.readFileSync('reach.json'))
const DEAD=new Set(['System.tsx','Desktop.tsx','Shade.tsx','TaskManager.tsx'])
const re=/(?:import|export)\s+(type\s+)?([\s\S]*?)\s*from\s*['"]([^'"]+)['"]/g
function resolve(from,spec){let base;if(spec.startsWith('@/'))base=path.join(ROOT,spec.slice(2));else if(spec==='cn')base=path.join(ROOT,'lib/cn');else if(spec.startsWith('.'))base=path.resolve(path.dirname(from),spec);else return null
 for(const ext of ['','.tsx','.ts'])if(fs.existsSync(base+ext)&&fs.statSync(base+ext).isFile())return path.relative(ROOT,base+ext);return null}
// iterate: live symbols; start from main.tsx, a file's imports count only if file live; live file = imported by a live file with at least one name
const files=r.reach.filter(f=>!f.startsWith('..')&&!/test/.test(f)&&!f.endsWith('.css'))
const uses={} // file -> Set(names) from importers (excluding DEAD)
for(const f of files){if(DEAD.has(f))continue;const src=fs.readFileSync(path.join(ROOT,f),'utf8');let m
 while((m=re.exec(src))){const t=resolve(path.join(ROOT,f),m[3]);if(!t)continue;(uses[t]??=new Set());const c=m[2];if(/\*/.test(c)){uses[t].add('*');continue}
  if(/^[A-Za-z_$][\w$]*\s*(,|$)/.test(c)&&!c.startsWith('{'))uses[t].add('default');const br=c.match(/\{([\s\S]*)\}/);if(br)for(const n of br[1].split(',')){const nm=n.trim().replace(/^type\s+/,'').split(/\s+as\s+/)[0].trim();if(nm)uses[t].add(nm)}}}
for(const f of files){if(DEAD.has(f)||f==='main.tsx'||f==='App.tsx')continue;const src=fs.readFileSync(path.join(ROOT,f),'utf8');const u=uses[f]||new Set();if(u.has('*'))continue
 const out=[];for(const m of src.matchAll(/^export\s+(default\s+)?(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)){const n=m[2],d=!!m[1];if(d?u.has('default'):u.has(n))continue
  const local=(src.match(new RegExp('\\b'+n+'\\b','g'))||[]).length-1;if(local===0)out.push(n+(d?'(default)':''))}
 if(out.length)console.log(f.padEnd(40),out.join(', '))}
