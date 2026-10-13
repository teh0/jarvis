// Ce que Jarvis.app sait d'elle-même : sa version (le tag d'où elle est
// fabriquée, sinon celle du package suivie de « -dev »), son commit, et le
// dépôt d'où la mise à jour tire les versions suivantes.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()
const root = git('rev-parse', '--show-toplevel')
const commit = git('rev-parse', '--short', 'HEAD')
let tag = ''
try {
  tag = git('describe', '--tags', '--exact-match', '--match', 'jarvis-v*', 'HEAD')
} catch {}
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const version = tag ? tag.replace(/^jarvis-v/, '') : `${pkg.version}-dev`
let origin = ''
try {
  origin = git('remote', 'get-url', 'origin')
} catch {}
mkdirSync('out', { recursive: true })
writeFileSync(join('out', 'build-info.json'), JSON.stringify({ version, tag, commit, origin, builtFrom: root, builtAt: new Date().toISOString() }, null, 2))
console.log(`Jarvis ${version} (${commit})`)
