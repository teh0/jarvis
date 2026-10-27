import { app } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { newer, type BuildInfo } from '../shared/update.js'
import { buildFolder } from './dataFolder.js'
import { t } from '../shared/i18n/index.js'

export type { BuildInfo, UpdateState } from '../shared/update.js'

/**
 * Updating Jarvis.app on this Mac (the "local version"). A version is a
 * `jarvis-v*` tag on the repo: Jarvis sees a newer one, builds it in a clone
 * of its own (`~/.jarvis/build`, never the repo you work in), then
 * swaps the app in Applications and reopens it. Nothing is signed by Apple: a
 * build made on this machine needs no notarisation.
 */

const BUILD_DIR = buildFolder(homedir())
const TAG_PREFIX = 'jarvis-v'

const run = (cmd: string, args: string[], cwd?: string): Promise<string> =>
  new Promise((resolve, reject) =>
    execFile(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }, (e, out, err) => (e ? reject(new Error(err || e.message)) : resolve(out))),
  )

/** What this Jarvis is: read from the app when installed, from git when it runs from the repo. */
export async function buildInfo(): Promise<BuildInfo> {
  const shipped = join(process.resourcesPath ?? '', 'build-info.json')
  if (app.isPackaged && existsSync(shipped)) return JSON.parse(readFileSync(shipped, 'utf8')) as BuildInfo
  const repo = join(app.getAppPath(), '..', '..')
  const git = (...a: string[]): Promise<string> => run('git', a, repo).then((s) => s.trim()).catch(() => '')
  return {
    version: `${app.getVersion()}-dev`,
    tag: '',
    commit: await git('rev-parse', '--short', 'HEAD'),
    origin: await git('remote', 'get-url', 'origin'),
    builtFrom: repo,
    builtAt: '',
  }
}

/** The newest version tagged on the repo, read without fetching anything into it. */
export async function latestVersion(origin: string): Promise<string | null> {
  const out = await run('git', ['ls-remote', '--tags', '--refs', origin, `${TAG_PREFIX}*`])
  const versions = out
    .split('\n')
    .map((l) => /refs\/tags\/jarvis-v(\d+(?:\.\d+)*)$/.exec(l.trim())?.[1])
    .filter((v): v is string => !!v)
  return versions.reduce<string | null>((best, v) => (best === null || newer(v, best) ? v : best), null)
}

/**
 * Build a version in Jarvis's own clone, line by line into `onLog`. Resolves
 * with the built app's path.
 */
export async function buildVersion(version: string, origin: string, onLog: (line: string) => void): Promise<string> {
  const step = (cmd: string, args: string[], cwd?: string): Promise<void> =>
    new Promise((resolve, reject) => {
      onLog(`$ ${cmd} ${args.join(' ')}`)
      const p = spawn(cmd, args, { cwd, env: process.env })
      const lines = (b: Buffer): void => b.toString().split('\n').filter(Boolean).forEach(onLog)
      p.stdout.on('data', lines)
      p.stderr.on('data', lines)
      p.on('error', reject)
      p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args[0] ?? ''} : code ${code}`))))
    })
  if (!existsSync(join(BUILD_DIR, '.git'))) await step('git', ['clone', origin, BUILD_DIR])
  else await step('git', ['fetch', '--tags', '--force', origin], BUILD_DIR)
  await step('git', ['checkout', '--force', `${TAG_PREFIX}${version}`], BUILD_DIR)
  await step('pnpm', ['install', '--frozen-lockfile'], BUILD_DIR)
  const atelier = join(BUILD_DIR, 'apps', 'atelier')
  await step('pnpm', ['run', 'dist:mac'], atelier)
  const built = join(atelier, 'dist', 'mac-arm64', 'Jarvis.app')
  if (!existsSync(built)) throw new Error(t('main.update.appMissing', { path: built }))
  return built
}

/** Where this Jarvis lives once installed: its own bundle, or Applications when it runs from the repo. */
export function installedPath(): string {
  if (!app.isPackaged) return '/Applications/Jarvis.app'
  // …/Jarvis.app/Contents/MacOS/Jarvis
  return join(app.getPath('exe'), '..', '..', '..')
}

/**
 * Swap the app and reopen it: a detached shell waits for this Jarvis to quit,
 * replaces the bundle, opens the new one. From the repo, it only installs: the
 * dev Jarvis keeps running (the new one would hand over to it).
 */
export function install(built: string): void {
  const target = installedPath()
  const script = [
    app.isPackaged ? `while kill -0 ${process.pid} 2>/dev/null; do sleep 0.3; done` : 'true',
    `rm -rf "${target}"`,
    `ditto "${built}" "${target}"`,
    app.isPackaged ? `open "${target}"` : 'true',
  ].join(' && ')
  spawn('/bin/sh', ['-c', script], { detached: true, stdio: 'ignore' }).unref()
  if (app.isPackaged) app.quit()
}
