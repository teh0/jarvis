// What a turn produced, read from its finished calls: the result cards' facts (cards.tsx draws them).
import { isJarvis, type ToolCall } from '../../../../shared/chat'

/**
 * Result cards (GLOSSARY.md, 'Result card'), as Discord's embeds: what a turn produced, set apart from the words. Only
 * what the calls say for sure: a commit's own line printed by git, a PR's link printed by gh or linked to a ticket, a
 * mission's ticket written on its map, a page opened in the preview. Nothing guessed from prose.
 */

export type Result =
  | { kind: 'commit'; id: string; sha: string; branch: string; subject: string; stat: string }
  | { kind: 'pr'; id: string; url: string; repo: string; number: string; title: string }
  | { kind: 'ticket'; id: string; position: number; title: string; type: string }
  | { kind: 'preview'; id: string; url: string; title: string }

const s = (v: unknown): string => (typeof v === 'string' ? v : '')
const PR = /https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/pull\/(\d+)/

/** The results of finished calls, in order. `seen`: the mission tickets already carded (a ticket is carded once, when first written). */
export function resultsOf(calls: ToolCall[], seen: Set<number>): Result[] {
  const out: Result[] = []
  for (const c of calls) {
    if (c.status !== 'done') continue
    const name = c.name.split('__').pop() ?? c.name
    if (c.name === 'Bash') {
      const command = s(c.input.command)
      // '[main 79cc0a3] The number of articles' then '2 files changed, 12 insertions(+)': git's own words.
      if (/\bgit\b[^|;]*\bcommit\b/.test(command)) {
        const m = /^\[([^\]\s]+)(?: \([^)]*\))? ([0-9a-f]{7,40})\] (.+)$/m.exec(c.result)
        // A quiet commit (`-q`) followed by `git log --oneline -1`: its sha and subject, no branch.
        const quiet = !m && /\bgit\b[^|;]*\blog\b[^|;]*--oneline/.test(command) ? /^([0-9a-f]{7,12}) (.+)$/m.exec(c.result) : null
        const stat = /^\s*(\d+ files? changed.*)$/m.exec(c.result)?.[1]?.trim() ?? ''
        if (m) out.push({ kind: 'commit', id: c.id, branch: m[1], sha: m[2], subject: m[3].trim(), stat })
        else if (quiet) out.push({ kind: 'commit', id: c.id, branch: '', sha: quiet[1], subject: quiet[2].trim(), stat })
      }
      if (/\bgh\s+pr\s+create\b/.test(command)) {
        const m = PR.exec(c.result)
        const title = /--title[ =](?:"((?:[^"\\]|\\.)*)"|'([^']*)')/.exec(command)
        if (m) out.push({ kind: 'pr', id: c.id, url: m[0], repo: m[1], number: m[2], title: (title?.[1] ?? title?.[2] ?? '').replace(/\\"/g, '"') })
      }
      continue
    }
    if (!isJarvis(c.name)) continue
    if (name === 'ticket_pr') {
      const m = PR.exec(s(c.input.url))
      if (m) out.push({ kind: 'pr', id: c.id, url: m[0], repo: m[1], number: m[2], title: s(c.input.ticket) })
    }
    if (name === 'mission_ticket') {
      const position = Number(c.input.position)
      if (s(c.input.title) && Number.isFinite(position) && !seen.has(position)) {
        seen.add(position)
        out.push({ kind: 'ticket', id: c.id, position, title: s(c.input.title), type: s(c.input.type) })
      }
    }
    if (name === 'preview' && s(c.input.url)) out.push({ kind: 'preview', id: c.id, url: s(c.input.url), title: s(c.input.title) })
  }
  return out
}
