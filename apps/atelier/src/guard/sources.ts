// The files the guard reads: Jarvis's app sources, its catalogue (fr.json) and the repository's scripts, the guard itself aside.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { CATALOGUE, type Source } from './measure'

export const REPO = join(__dirname, '../../../..')
const ROOTS = ['apps/atelier/src', 'scripts']
const SKIPPED = new Set(['node_modules', 'guard'])

/** Code and style files, and the extension-less shell scripts of `scripts/`. */
const wanted = (path: string): boolean =>
  /\.(tsx?|[cm]?js|css)$/.test(path) || (extname(path) === '' && relative(REPO, path).startsWith('scripts/')) || relative(REPO, path) === CATALOGUE

export function readSources(): Source[] {
  const out: Source[] = []
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) {
        if (!SKIPPED.has(name)) walk(path)
      } else if (wanted(path)) out.push({ path: relative(REPO, path), text: readFileSync(path, 'utf8') })
    }
  }
  for (const root of ROOTS) walk(join(REPO, root))
  return out.sort((a, b) => a.path.localeCompare(b.path))
}
