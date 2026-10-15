import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * How a ticket's folder gets its dependencies, read from the repo as it is today (Theo, 2026-10-15:
 * nothing copied into a config that would lie once the repo moves). A JavaScript lockfile gives its
 * strict install, once per workspace; each Dart or Flutter package gets its `pub get`, held to its
 * lockfile. A tool Jarvis doesn't know: nothing here, the session installs.
 */
export type Install = { path: string; command: string }

const SKIP = new Set(['node_modules', '.git', 'build', 'dist', '.next', '.dart_tool', 'Pods', '.turbo', 'example', '.jarvis'])
const JS: [string, string][] = [
  ['pnpm-lock.yaml', 'pnpm install --frozen-lockfile'],
  ['package-lock.json', 'npm ci'],
  ['yarn.lock', 'yarn install --frozen-lockfile'],
  ['bun.lock', 'bun install --frozen-lockfile'],
  ['bun.lockb', 'bun install --frozen-lockfile'],
]

export function installsOf(repo: string, depth = 4): Install[] {
  const out: Install[] = []
  const walk = (rel: string, left: number, underJs: boolean): void => {
    const dir = join(repo, rel)
    let names: string[]
    try {
      names = readdirSync(dir).sort()
    } catch {
      return
    }
    const path = rel || '.'
    const js = underJs ? undefined : JS.find(([lock]) => names.includes(lock))
    if (js) out.push({ path, command: js[1] })
    if (names.includes('pubspec.yaml')) {
      const flutter = /^\s*flutter\s*:/m.test(readFileSync(join(dir, 'pubspec.yaml'), 'utf8'))
      const held = names.includes('pubspec.lock') ? ' --enforce-lockfile' : ''
      out.push({ path, command: `${flutter ? 'flutter' : 'dart'} pub get${held}` })
    }
    if (left === 0) return
    for (const n of names) {
      if (n.startsWith('.') || SKIP.has(n)) continue
      try {
        if (!statSync(join(dir, n)).isDirectory()) continue
      } catch {
        continue
      }
      walk(rel ? `${rel}/${n}` : n, left - 1, underJs || Boolean(js))
    }
  }
  if (existsSync(repo)) walk('', depth, false)
  return out
}
