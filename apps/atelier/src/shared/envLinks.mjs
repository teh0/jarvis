import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** The repo's own `.env` files, ignored by git, at any depth: what `linkEnvs` points to. */
function envFilesOf(cwd) {
  return execFileSync('git', ['-C', cwd, 'ls-files', '--others', '--ignored', '--exclude-standard', '--directory'], { encoding: 'utf8' })
    .split('\n')
    .map((x) => x.trim())
    .filter((rel) => rel && !rel.endsWith('/') && (rel.split('/').pop() ?? '').startsWith('.env'))
}

/**
 * A working folder's `.env` files are LINKS to the repo's, not copies: environment variables describe the real
 * world (a key, the backend's address), not a branch — one changed anywhere is changed for every ticket. Run at
 * each session's start, it also links a `.env` added to the repo since, and turns an older folder's copy into a
 * link when it's still identical; one that differs was edited on purpose, and stays (`kept`). Shared by the main
 * process (a ticket's folder) and the MCP server (a mission's folder, at the go).
 */
export function linkEnvs(cwd, wt) {
  const out = { linked: 0, kept: [], errors: [] }
  let files = []
  try {
    files = envFilesOf(cwd)
  } catch (e) {
    out.errors.push(e instanceof Error ? e.message : String(e))
    return out
  }
  for (const rel of files) {
    const from = join(cwd, rel)
    const to = join(wt, rel)
    try {
      const there = lstatSync(to, { throwIfNoEntry: false })
      if (there?.isSymbolicLink()) continue
      if (there) {
        if (!there.isFile() || !readFileSync(to).equals(readFileSync(from))) {
          out.kept.push(rel)
          continue
        }
        rmSync(to)
      }
      mkdirSync(dirname(to), { recursive: true })
      symlinkSync(from, to)
      out.linked += 1
    } catch (e) {
      out.errors.push(`${rel} : ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return out
}
