/**
 * Renommer des déclarations dans tout le code de l'atelier, comme « Renommer »
 * d'un éditeur : le service de langage de TypeScript trouve chaque usage.
 *
 * node renommer.cjs <plan.json>
 * plan : [{ "file": "src/shared/demo.ts", "name": "jamais", "to": "neverTouch", "near"?: "texte avant" }]
 * `near` lève l'ambiguïté quand le même nom est déclaré plusieurs fois dans le fichier.
 */
const path = require('path'), fs = require('fs')
const racine = process.cwd()
const ts = require(require.resolve('typescript', { paths: [racine] }))
const fichiers = []
const walk = (d) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f)
    if (fs.statSync(p).isDirectory()) { if (f !== 'node_modules') walk(p) }
    else if (/\.(tsx?|mjs)$/.test(f)) fichiers.push(p)
  }
}
walk(path.join(racine, 'src'))
const contenu = new Map(fichiers.map((f) => [f, fs.readFileSync(f, 'utf8')]))
const versions = new Map(fichiers.map((f) => [f, 0]))
const options = {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX, strict: true, esModuleInterop: true, skipLibCheck: true, allowImportingTsExtensions: false,
  baseUrl: racine, paths: { '@/*': ['src/renderer/src/*'], cn: ['src/renderer/src/lib/cn.ts'] },
  types: ['node'],
  allowJs: true, checkJs: false,
}
const hote = {
  getScriptFileNames: () => fichiers,
  getScriptVersion: (f) => String(versions.get(f) ?? 0),
  getScriptSnapshot: (f) => {
    const c = contenu.has(f) ? contenu.get(f) : fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : undefined
    return c === undefined ? undefined : ts.ScriptSnapshot.fromString(c)
  },
  getCurrentDirectory: () => racine,
  getCompilationSettings: () => options,
  getDefaultLibFileName: (o) => ts.getDefaultLibFilePath(o),
  fileExists: (f) => contenu.has(f) || fs.existsSync(f),
  readFile: (f) => contenu.get(f) ?? fs.readFileSync(f, 'utf8'),
  readDirectory: ts.sys.readDirectory, directoryExists: ts.sys.directoryExists, getDirectories: ts.sys.getDirectories,
}
const ls = ts.createLanguageService(hote, ts.createDocumentRegistry())

function trouverDeclaration(fichier, nom, near) {
  const texte = contenu.get(fichier)
  const sf = ls.getProgram().getSourceFile(fichier)
  const candidats = []
  const visite = (n) => {
    if (n.name && ts.isIdentifier(n.name) && n.name.text === nom &&
      (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n) ||
       ts.isParameter(n) || ts.isPropertySignature(n) || ts.isPropertyDeclaration(n) || ts.isMethodDeclaration(n) ||
       ts.isPropertyAssignment(n) || ts.isBindingElement(n) || ts.isEnumDeclaration(n) || ts.isClassDeclaration(n) || ts.isShorthandPropertyAssignment(n) ||
       ts.isImportClause(n) || ts.isNamespaceImport(n) || ts.isImportSpecifier(n)))
      candidats.push(n.name.getStart(sf))
    ts.forEachChild(n, visite)
  }
  visite(sf)
  if (candidats.length === 0) return -1
  if (near) {
    const i = texte.indexOf(near)
    if (i === -1) return -2
    // La première déclaration APRÈS le repère : un même nom vit dans plusieurs types.
    const apres = candidats.filter((c) => c >= i)
    return apres.length ? Math.min(...apres) : -2
  }
  return candidats[0]
}

const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const echecs = []
// 1. Repérer chaque déclaration sur le code D'ORIGINE, avant toute modification.
const taches = []
for (const r of plan) {
  const fichier = path.join(racine, r.file)
  if (!contenu.has(fichier)) { echecs.push(`${r.file}: fichier inconnu`); continue }
  const pos = trouverDeclaration(fichier, r.name, r.near)
  if (pos < 0) { echecs.push(`${r.file}: ${r.name} introuvable${pos === -2 ? ' (near)' : ''}`); continue }
  taches.push({ ...r, fichier, pos })
}
// 2. Renommer une à une ; après chaque modification, les positions encore à traiter suivent.
let faits = 0, deja = 0
for (let k = 0; k < taches.length; k++) {
  const r = taches[k]
  if (r.pos < 0) { deja++; continue }
  const texte = contenu.get(r.fichier)
  if (texte.slice(r.pos, r.pos + r.name.length) !== r.name || /[\w$]/.test(texte[r.pos + r.name.length] ?? '')) {
    echecs.push(`${r.file}: ${r.name} n'est plus à sa place (renommé par une autre entrée ?)`); continue
  }
  let lieux
  try {
    lieux = ls.findRenameLocations(r.fichier, r.pos, false, false, { providePrefixAndSuffixTextForRename: true })
  } catch (e) {
    echecs.push(`${r.file}: ${r.name} → plantage du service de langage (${String(e.message).slice(0, 60)})`); continue
  }
  if (!lieux || lieux.length === 0) { echecs.push(`${r.file}: ${r.name} non renommable`); continue }
  const parFichier = new Map()
  for (const l of lieux) { if (!parFichier.has(l.fileName)) parFichier.set(l.fileName, []); parFichier.get(l.fileName).push(l) }
  for (const [f, ls_] of parFichier) {
    if (!contenu.has(f)) continue
    let t = contenu.get(f)
    const edits = ls_.map((l) => ({ start: l.textSpan.start, len: l.textSpan.length, txt: (l.prefixText ?? '') + r.to + (l.suffixText ?? '') }))
      .sort((a, b) => b.start - a.start)
    for (const e of edits) t = t.slice(0, e.start) + e.txt + t.slice(e.start + e.len)
    contenu.set(f, t)
    versions.set(f, versions.get(f) + 1)
    // Les déclarations encore à renommer dans ce fichier se décalent.
    for (let j = k + 1; j < taches.length; j++) {
      const o = taches[j]
      if (o.fichier !== f || o.pos < 0) continue
      let p = o.pos
      for (const e of edits) {
        if (o.pos >= e.start && o.pos < e.start + e.len) { p = -1; break } // celle-ci vient d'être renommée
        if (e.start < o.pos) p += e.txt.length - e.len
      }
      o.pos = p
    }
  }
  faits++
}
for (const [f, t] of contenu) if (t !== fs.readFileSync(f, 'utf8')) fs.writeFileSync(f, t)
console.log(`${faits} renommés, ${deja} déjà faits par une autre entrée, ${echecs.length} échecs`)
for (const e of echecs) console.log('  ' + e)
