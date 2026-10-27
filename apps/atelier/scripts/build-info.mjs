// What Jarvis.app knows about itself: its version (the tag it is built from,
// else the package's followed by `-dev`), its commit, and the repository the
// updater pulls the next versions from.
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
