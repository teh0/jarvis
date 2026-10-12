import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { RepoSkill } from '../shared/workflows.js'

/**
 * The folders a repo keeps its skills in: the standard one first (read by
 * Codex, Cursor, Copilot…), then Claude's (« Skills, MCP et architecture »).
 */
const FOLDERS = ['.agents/skills', '.claude/skills']

/** The front-matter of a SKILL.md, or nothing if it has none or it does not parse. */
function frontMatter(text: string): Record<string, unknown> {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (!m) return {}
  try {
    const d = parse(m[1]) as unknown
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/**
 * The skills the repo already carries, read-only: the atelier installs none
 * for now. A name met twice is read once, from the standard folder.
 */
export function repoSkills(root: string): RepoSkill[] {
  const seen = new Set<string>()
  const out: RepoSkill[] = []
  for (const folder of FOLDERS) {
    let dirs: string[]
    try {
      dirs = readdirSync(join(root, folder), { withFileTypes: true })
        .filter((e) => e.isDirectory() || e.isSymbolicLink())
        .map((e) => e.name)
        .sort()
    } catch {
      continue
    }
    for (const dir of dirs) {
      const file = join(root, folder, dir, 'SKILL.md')
      if (!existsSync(file)) continue
      const d = frontMatter(readFileSync(file, 'utf8'))
      const name = typeof d['name'] === 'string' && d['name'].trim() ? d['name'].trim() : dir
      if (seen.has(name)) continue
      seen.add(name)
      out.push({
        name,
        description: typeof d['description'] === 'string' ? d['description'].trim() : '',
        path: `${folder}/${dir}`,
      })
    }
  }
  return out
}
