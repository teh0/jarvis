const ts=require('/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2/apps/atelier/node_modules/typescript')
const fs=require('fs'),path=require('path')
const REPO='/Users/theochampion/Sites/les-ignobles/internal/jarvis-discord-2'
const FR=new Set('ombre texte statut bouton encre etape jauge projet onglet onglets fenetre icone lecteur ambre demarrer haut brillant ecran clair liste etat actif succes survol lettre carre disque fait attente chemin ajout retrait panneau creux inactif vide reflet touche progres quoi controle coche lueur evaluer ajoute raison livraison ecrit faux couleur filet fond entree bord fort sortie pale principal choisie apparait visionneuse carte sur-fond sur-couleur rangee ligne doux grise vert rouge bleu jaune orange gris noir blanc taille largeur hauteur nom valeur fichier dossier dossiers fichiers sauver ouvrir fermer suivant precedent retour annuler valider erreur avertissement compte comptes reglages tache taches billet mission ton tons cellule cellules case cases moteur outil outils travail debut fin temps heure jour semaine mois annee nouveau nouvelle ancien vieux petit grand gros fine epais mince milieu gauche droite bas lien liens message messages reponse question questions demande demandes agent agents depot depots branche session'.split(' '))
// remove words that are also plain English to avoid false positives
for(const w of 'texte'.split(' '));
for(const w of ['mission','message','messages','question','questions','agent','agents','session','orange','principal','fort','pale','fin','ton','tons','case','cases','nom','fond','bord','sortie','liste','carte','ligne','temps','vide','fait','touche','lien','outil','compte','controle'].filter(w=>['mission','message','messages','question','questions','agent','agents','session','orange','principal','case','cases','fin','pale','fort'].includes(w)))FR.delete(w)
const roots=['apps/atelier/src','scripts'];const files=[];function w(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);const s=fs.statSync(p);if(s.isDirectory()){if(f!=='node_modules')w(p)}else if(/\.(tsx?|mjs|cjs|js|css)$/.test(f)||(!path.extname(f)&&d.endsWith('scripts')))files.push(p)}};roots.forEach(r=>w(path.join(REPO,r)))
const area=f=>{const r=path.relative(REPO,f);if(r.startsWith('scripts'))return 'scripts';return r.match(/^apps\/atelier\/src\/([^/]+)/)[1]}
const res={};const perWord={}
for(const f of files){const text=fs.readFileSync(f,'utf8');const ids=new Map()
 const addId=id=>{const parts=id.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().split(/[\s_\-$0-9]+/);if(parts.some(p=>FR.has(p))){ids.set(id,(ids.get(id)||0)+1);for(const p of parts)if(FR.has(p))perWord[p]=(perWord[p]||0)+1}}
 if(f.endsWith('.css')){for(const m of text.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/(?:--|\.)([a-z][a-z0-9-]+)/g))addId(m[1])}
 else if(/\.(tsx?|mjs|cjs|js)$/.test(f)){const kind=f.endsWith('x')?ts.ScriptKind.TSX:(f.endsWith('.ts')?ts.ScriptKind.TS:ts.ScriptKind.JS);const sf=ts.createSourceFile(f,text,ts.ScriptTarget.Latest,true,kind)
  ;(function v(n){if(ts.isIdentifier(n))addId(n.text);if((ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))&&!/\s/.test(n.text)===false){} // class strings
   if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)||ts.isTemplateHead(n)||ts.isTemplateMiddle(n)||ts.isTemplateTail(n)){for(const m of n.text.matchAll(/(?:--|\b)((?:bureau|anim|shell|jarvis|da|os)-[a-z0-9-]+)/g))addId(m[1])}
   ts.forEachChild(n,v)})(sf)}
 else {for(const m of text.matchAll(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g))addId(m[0])}
 res[path.relative(REPO,f)]={area:area(f),ids:[...ids.entries()]}}
const byArea={};for(const [f,o] of Object.entries(res)){const n=o.ids.reduce((a,b)=>a+b[1],0);const d=o.ids.length;byArea[o.area]??={refs:0,distinct:new Set(),files:0};byArea[o.area].refs+=n;o.ids.forEach(([i])=>byArea[o.area].distinct.add(i));if(n)byArea[o.area].files++}
console.log('BY AREA');for(const [a,v] of Object.entries(byArea))console.log(a,'refs',v.refs,'distinct',v.distinct.size,'files',v.files)
console.log('\nWORST FILES');Object.entries(res).map(([f,o])=>[f,o.ids.reduce((a,b)=>a+b[1],0),o.ids.length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,25).forEach(x=>console.log(' ',x.join(' ')))
console.log('\nWORDS',Object.entries(perWord).sort((a,b)=>b[1]-a[1]).map(x=>x.join(':')).join(' '))
console.log('\nSAMPLES');for(const f of ['scripts/capture.mjs','apps/atelier/src/renderer/src/bureau.css','apps/atelier/src/main/index.ts','apps/atelier/src/shared/types.ts'])console.log(f,(res[f]?.ids||[]).slice(0,30).map(x=>x[0]).join(' '))
const all=new Map();for(const o of Object.values(res))for(const [i,c] of o.ids)all.set(i,(all.get(i)||0)+c);console.log('\nTOP IDS',[...all].sort((a,b)=>b[1]-a[1]).slice(0,80).map(x=>x.join(':')).join(' '))
