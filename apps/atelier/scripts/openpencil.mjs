// The design tool for Jarvis (main/designEditor.ts): OpenPencil's macOS app and its editor's web build, in
// ~/.jarvis/openpencil (or the folder given). The app comes from the release's .dmg, checked against the release's
// SHA256SUMS; the web build isn't in the release, so it is copied out of the project's web image (Docker needed once).
// Then the static weights of its variable fonts (scripts/openpencil-weights.py, run with uv): the editor can't vary
// them itself, see BRIDGE_EDITS in main/designEditor.ts. `--weights` makes only those, for a copy already there.
//   node scripts/openpencil.mjs [folder] [--version 0.8.5] [--weights]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir, arch } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const at = args.indexOf('--version')
const version = at >= 0 ? args[at + 1] : '0.8.5'
const dest = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--version') ?? join(homedir(), '.jarvis', 'openpencil')
const release = `https://github.com/zseven-w/openpencil/releases/download/v${version}`
const run = (cmd, a, opts = {}) => execFileSync(cmd, a, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', ...opts })

/** Every bundled variable font at each of its weights, in `jarvis-fonts/` beside the web build. */
function weights() {
  console.log('· static font weights')
  const out = join(dest, 'jarvis-fonts')
  rmSync(out, { recursive: true, force: true })
  const script = join(dirname(fileURLToPath(import.meta.url)), 'openpencil-weights.py')
  run('uv', ['run', '--quiet', '--with', 'fonttools', 'python', script, join(dest, 'web-bundle', 'assets', 'fonts'), out], { stdio: ['ignore', 'inherit', 'inherit'] })
}

if (args.includes('--weights')) {
  weights()
  process.exit(0)
}

mkdirSync(dest, { recursive: true })
const work = mkdtempSync(join(tmpdir(), 'openpencil-'))
try {
  // The app.
  const dmg = `OpenPencil-${version}-${arch() === 'arm64' ? 'arm64' : 'x64'}-mac.dmg`
  console.log(`· ${dmg}`)
  run('curl', ['-fsSLo', join(work, dmg), `${release}/${dmg}`])
  const sums = run('curl', ['-fsSL', `${release}/SHA256SUMS.txt`])
  const want = sums.split('\n').find((l) => l.endsWith(dmg))?.split(/\s+/)[0]
  const got = createHash('sha256').update(readFileSync(join(work, dmg))).digest('hex')
  if (!want || want !== got) throw new Error(`${dmg}: checksum ${got} is not the release's ${want ?? '(none)'}`)
  const mount = run('hdiutil', ['attach', '-nobrowse', '-readonly', join(work, dmg)]).trim().split('\n').pop().split('\t').pop()
  try {
    rmSync(join(dest, 'OpenPencil.app'), { recursive: true, force: true })
    run('cp', ['-R', join(mount, 'OpenPencil.app'), dest])
  } finally {
    run('hdiutil', ['detach', mount, '-quiet'])
  }
  // The editor's web build, from the web image.
  const image = `ghcr.io/zseven-w/openpencil-web:v${version}`
  console.log(`· ${image}`)
  run('docker', ['pull', '-q', '--platform', 'linux/amd64', image])
  const box = run('docker', ['create', '--platform', 'linux/amd64', image]).trim()
  try {
    rmSync(join(dest, 'web-bundle'), { recursive: true, force: true })
    run('docker', ['cp', `${box}:/app/web-bundle`, join(dest, 'web-bundle')])
  } finally {
    run('docker', ['rm', box])
  }
  if (!existsSync(join(dest, 'web-bundle', 'canvaskit', 'canvaskit.js'))) throw new Error('the web build has no canvaskit/')
  weights()
  writeFileSync(join(dest, 'VERSION'), `${version}\n`)
  console.log(`OpenPencil ${version} in ${dest}`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
