// Which inline code of a message names a file, and where that file may be: pure, so it is tested without a screen
// (fileLinks.tsx makes it a link).

/** A path's own line number written after it (`app.ts:42`), set apart. */
const LINE = /:(\d+)(?::\d+)?$/

/**
 * Whether inline code names a file: an absolute path (`/Users/…/x.md`), one from the home folder (`~/x/y.csv`), or a
 * name with an extension, alone or under folders (`a-risque.csv`, `src/app.ts:42`). Never a command (`open x.md`), an
 * address, a flag or a bare word.
 */
export function namesFile(code: string): boolean {
  const s = code.trim().replace(LINE, '')
  if (!s || s.length > 400 || /^[a-z]+:\/\//i.test(s) || s.startsWith('-')) return false
  if (s.startsWith('/') || s.startsWith('~/')) return /\/[^/\s][^/]*$/.test(s) && s.split('/').filter(Boolean).length >= 2 && !/\s{2}|[`$|;&<>]/.test(s)
  return /^(\.{1,2}\/)?([\w.@-]+\/)*[\w@-][\w.@-]*\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(s)
}

/** The folders a message names a file in: a name alone in the same message is looked for there too (« dans le même dossier »). */
export function foldersOf(text: string): string[] {
  const found = new Set<string>()
  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const s = m[1].trim().replace(LINE, '')
    if ((s.startsWith('/') || s.startsWith('~/')) && namesFile(s)) found.add(s.slice(0, s.lastIndexOf('/')))
  }
  return [...found]
}

/** Where a named file may be, in order: as written when absolute, else in the conversation's folder, then the message's folders. */
export function placesOf(code: string, cwd: string, folders: readonly string[]): string[] {
  const s = code.trim().replace(LINE, '')
  if (s.startsWith('/') || s.startsWith('~/')) return [s]
  const rel = s.replace(/^\.\//, '')
  return [...new Set([cwd, ...folders].filter(Boolean).flatMap((d) => under(d.replace(/\/$/, ''), rel)))]
}

/**
 * `rel` in `dir`, and in `dir` again when the name starts with the folder's own last part: `scratchpad/x.json` said after
 * `/tmp/…/scratchpad/` was named is `/tmp/…/scratchpad/x.json`, not `…/scratchpad/scratchpad/x.json`.
 */
function under(dir: string, rel: string): string[] {
  const parts = rel.split('/')
  const out = [`${dir}/${rel}`]
  for (let k = 1; k < parts.length; k++) if (dir.endsWith(`/${parts.slice(0, k).join('/')}`)) out.push(`${dir}/${parts.slice(k).join('/')}`)
  return out
}
