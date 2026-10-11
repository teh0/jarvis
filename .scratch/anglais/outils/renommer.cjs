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
       ts.isPropertyAssignment(n) || ts.isBindingElement(n) || ts.isEnumDeclaration(n) || ts.isClassDeclaration(n) || ts.isShorthandPropertyAssignment(n)))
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
let faits = 0
const echecs = []
for (const r of plan) {
  const fichier = path.join(racine, r.file)
  if (!contenu.has(fichier)) { echecs.push(`${r.file}: fichier inconnu`); continue }
  const pos = trouverDeclaration(fichier, r.name, r.near)
  if (pos < 0) { echecs.push(`${r.file}: ${r.name} introuvable${pos === -2 ? ' (near)' : ''}`); continue }
  const lieux = ls.findRenameLocations(fichier, pos, false, false, { providePrefixAndSuffixTextForRename: true })
  if (!lieux) { echecs.push(`${r.file}: ${r.name} non renommable`); continue }
  const parFichier = new Map()
  for (const l of lieux) { if (!parFichier.has(l.fileName)) parFichier.set(l.fileName, []); parFichier.get(l.fileName).push(l) }
  for (const [f, ls_] of parFichier) {
    if (!contenu.has(f)) continue
    let t = contenu.get(f)
    for (const l of ls_.sort((a, b) => b.textSpan.start - a.textSpan.start))
      t = t.slice(0, l.textSpan.start) + (l.prefixText ?? '') + r.to + (l.suffixText ?? '') + t.slice(l.textSpan.start + l.textSpan.length)
    contenu.set(f, t)
    versions.set(f, versions.get(f) + 1)
  }
  faits++
}
for (const [f, t] of contenu) if (t !== fs.readFileSync(f, 'utf8')) fs.writeFileSync(f, t)
console.log(`${faits} renommés, ${echecs.length} échecs`)
for (const e of echecs) console.log('  ' + e)
