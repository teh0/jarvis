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

/** La position d'une valeur littérale `'x'` : la première après le repère, à l'intérieur des guillemets. */
function trouverValeur(fichier, valeur, near) {
  const texte = contenu.get(fichier)
  const depart = near ? texte.indexOf(near) : 0
  if (depart < 0) return -2
  const re = new RegExp(`(['"])${valeur.replace(/[-]/g, '\\-')}\\1`, 'g')
  re.lastIndex = depart
  const m = re.exec(texte)
  return m ? m.index + 1 : -1
}

const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const echecs = []
let faits = 0
for (const r of plan) {
  const fichier = path.join(racine, r.file)
  const pos = trouverValeur(fichier, r.value, r.near)
  if (pos < 0) { echecs.push(`${r.file}: '${r.value}' introuvable${pos === -2 ? ' (near)' : ''}`); continue }
  let lieux
  try {
    lieux = ls.findRenameLocations(fichier, pos, false, false, {})
  } catch (e) { echecs.push(`${r.file}: '${r.value}' plantage (${String(e.message).slice(0, 50)})`); continue }
  if (!lieux || lieux.length === 0) { echecs.push(`${r.file}: '${r.value}' non renommable`); continue }
  const parFichier = new Map()
  for (const l of lieux) { if (!parFichier.has(l.fileName)) parFichier.set(l.fileName, []); parFichier.get(l.fileName).push(l) }
  for (const [f, ls_] of parFichier) {
    if (!contenu.has(f)) continue
    let t = contenu.get(f)
    for (const l of ls_.sort((a, b) => b.textSpan.start - a.textSpan.start)) {
      const avant = t.slice(l.textSpan.start, l.textSpan.start + l.textSpan.length)
      // Une clé de propriété sans guillemets (`a_faire: …`) ou une valeur : on remplace le mot exact.
      if (avant !== r.value) { echecs.push(`${f}: span inattendu « ${avant} »`); continue }
      const cle = /^[A-Za-z_$][\w$]*$/.test(r.to) || !/^[A-Za-z_$][\w$]*$/.test(avant) ? r.to : `'${r.to}'`
      const nu = t[l.textSpan.start - 1] !== "'" && t[l.textSpan.start - 1] !== '"'
      t = t.slice(0, l.textSpan.start) + (nu && !/^[A-Za-z_$][\w$]*$/.test(r.to) ? `'${r.to}'` : r.to) + t.slice(l.textSpan.start + l.textSpan.length)
    }
    contenu.set(f, t)
    versions.set(f, versions.get(f) + 1)
  }
  faits++
}
for (const [f, t] of contenu) if (t !== fs.readFileSync(f, 'utf8')) fs.writeFileSync(f, t)
console.log(`${faits} valeurs renommées, ${echecs.length} échecs`)
for (const e of echecs) console.log('  ' + e)
