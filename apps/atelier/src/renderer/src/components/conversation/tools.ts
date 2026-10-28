// A tool call in words: its verb, its target, its command made readable, the lines an edit changes.
import { categoryOf, isJarvis, type Category, type ToolCall } from '../../../../shared/chat'
import { t, type MessageKey } from '../../../../shared/i18n'
import { capitalize } from '../../../../shared/format'
import { roleOf, roleThe } from '@/components/conversation/members'

// ── Tool calls ─────────────────────────────────────────────────────────────

const shortName = (name: string): string => name.split('__').pop() ?? name

/** A call's verb, in French when we know it: 'reads', 'runs', 'searches'. */
export function verbOf(name: string): string {
  const key = `chatView.tool.${isJarvis(name) ? shortName(name) : name}` as MessageKey
  const v = t(key)
  if (v !== key) return v
  // Another server's tool: 'server · tool'.
  const parts = name.split('__')
  return parts.length >= 3 ? `${parts[1]} · ${parts.slice(2).join('__')}` : name
}

/**
 * A command without the agent's own words, made readable (Theo, 2026-10-23: these command lines
 * say nothing): an agent that names no description sends `cd <its folder> && …`, cut on screen before saying
 * anything. The leading `cd` goes, the folder's paths turn relative, the spaces fold.
 */
export function readableCommand(command: string, cwd: string): string {
  let c = command.replace(/\s+/g, ' ').trim()
  const cd = /^cd\s+("[^"]+"|'[^']+'|\S+)\s*(&&|;)\s*/.exec(c)
  if (cd && cd[0].length < c.length) c = c.slice(cd[0].length)
  if (cwd) c = c.split(`${cwd}/`).join('').replace(new RegExp(`${cwd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s'"])`, 'g'), '.')
  return c
}

/**
 * What an agent does, in French words, never its raw command (Theo, 2026-10-28: « pas terrible l'affichage de la preview
 * des commandes lancées »): the one sentence every live line says — a ticket's card, its agents, the journal, the
 * agent's line in the conversation. A command by the agent's own description, else by its first command; the other
 * tools by their verb and their file's name. The raw command stays in the conversation's opened tool line.
 */
export function doingOf(c: ToolCall, cwd: string): string {
  const i = c.input
  const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
  const base = (p: string): string => p.replace(/\/+$/, '').split('/').pop() ?? p
  switch (c.name) {
    case 'Bash':
      return commandDoing(s(i.command), s(i.description), cwd)
    case 'Read':
      return t('chatView.doing.read', { name: base(s(i.file_path)) })
    case 'Write':
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return t('chatView.doing.edit', { name: base(s(i.file_path) || s(i.notebook_path)) })
    case 'Grep':
    case 'Glob':
      return t('chatView.doing.search', { pattern: short(s(i.pattern)) })
    case 'WebFetch':
    case 'WebSearch':
      return t('chatView.doing.web')
    case 'Agent':
    case 'Task':
      return t('chatView.doing.agent', { role: roleThe(roleOf(i.subagent_type)) })
    // Its query is tool names (« select:mcp__atelier__… »): nothing a person reads.
    case 'ToolSearch':
      return t('chatView.doing.tools')
  }
  return verbOf(c.name)
}

/** A command in words: the agent's own description of it, else its first command's (`commandWords`). */
export function commandDoing(command: string, description: string, cwd: string): string {
  return description.trim() ? capitalize(description.trim()) : commandWords(command, cwd)
}

/** A pattern or a name cut to what a line can hold. */
const short = (x: string, max = 30): string => (x.length > max ? `${x.slice(0, max - 1).trimEnd()}…` : x)

/** The words of a command the agent didn't describe: by its first real command (a `cd` or an `echo` says nothing). */
export function commandWords(command: string, cwd: string): string {
  const first = readableCommand(command, cwd)
    .split(/\s*(?:&&|\|\||;|\|)\s*/)
    .map((x) => x.trim().replace(/^(?:[A-Z_]+=\S+\s+)+/, ''))
    .find((x) => x && !/^(cd|echo|export|set)\b/.test(x))
  if (!first) return t('chatView.doing.command')
  if (/^(?:(?:pnpm|npm|yarn|bun)\s+(?:-\S+\s+)*(?:run\s+)?test\b|(?:npx\s+|pnpm\s+(?:exec\s+)?)?(?:vitest|jest|pytest|playwright\s+test)\b|cargo\s+test|go\s+test)/.test(first))
    return t('chatView.doing.tests')
  const args = (from: number): string[] =>
    (first.match(/"(?:\\.|[^"])*"|'[^']*'|\S+/g) ?? []).slice(from).filter((a) => !a.startsWith('-')).map((a) => a.replace(/^(["'])([\s\S]*)\1$/, '$2'))
  const search = /^(git\s+grep|rg|grep|ag)\b/.exec(first)
  if (search) {
    const pattern = args(search[1].split(/\s+/).length)[0] ?? ''
    return t('chatView.doing.searchCode', { pattern: short(pattern.replace(/\\(.)/g, '$1')) })
  }
  if (/^git\s+(diff|log|status|show|blame)\b/.test(first)) return t('chatView.doing.git')
  const read = /^(ls|cat|head|tail|wc|less|bat|tree)\b/.exec(first)
  if (read) {
    const target = args(1)[0] ?? ''
    // A folder, or a name too short to say anything: with its parent.
    const parts = target.replace(/\/+$/, '').split('/').filter(Boolean)
    const name = parts.length > 1 && !/\./.test(parts.at(-1) ?? '') ? parts.slice(-2).join('/') : (parts.at(-1) ?? '')
    return name ? t('chatView.doing.read', { name }) : t('chatView.doing.command')
  }
  if (/\b(tsc|typecheck|build|lint|eslint|biome|check)\b/.test(first)) return t('chatView.doing.check')
  return t('chatView.doing.command')
}

/** What a call worked on, in a few characters. */
export function targetOf(c: ToolCall, cwd: string): string {
  const i = c.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const rel = (p: string): string => (cwd && p.startsWith(`${cwd}/`) ? p.slice(cwd.length + 1) : p)
  switch (c.name) {
    case 'Read':
    case 'Write':
    case 'Edit':
    case 'MultiEdit':
      return rel(s(i.file_path))
    case 'NotebookEdit':
      return rel(s(i.notebook_path))
    case 'Bash':
      return readableCommand(s(i.command), cwd) || s(i.description)
    case 'Grep':
    case 'Glob':
      return s(i.pattern)
    case 'WebFetch':
      return s(i.url)
    case 'WebSearch':
      return s(i.query)
    // A search by words reads; a load by tool names (« select:… ») says nothing.
    case 'ToolSearch':
      return s(i.query).startsWith('select:') ? '' : s(i.query)
    case 'Skill':
      return s(i.skill) || s(i.command)
  }
  if (isJarvis(c.name)) return s(i.ticket) || s(i.name) || s(i.title) || s(i.state) || s(i.url) || s(i.what)
  const first = Object.values(i).find((v) => typeof v === 'string')
  return typeof first === 'string' ? first : ''
}

/** A search's target reads in quotes: 'Searches "worktree"'. */
export function shownTarget(c: ToolCall, cwd: string): string {
  const target = targetOf(c, cwd)
  return target && ['Grep', 'Glob', 'WebSearch', 'ToolSearch'].includes(c.name) ? `"${target}"` : target
}

/** 'I read 4 files and ran 2 searches': calls in a few words, in the order they came. */
export function burstSentence(calls: ToolCall[]): string {
  const counts = new Map<Category, number>()
  for (const c of calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
  const parts = [...counts.entries()].map(([k, n]) => t(`chatView.burst.${k}` as MessageKey, { count: n }))
  const said = parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${t('chatView.burst.and')}${parts.at(-1)}` : (parts[0] ?? '')
  return t('chatView.burst.sentence', { parts: said })
}

/** A change's count: what a Write adds, what an Edit adds and takes away; null for anything else. */
export function editStat(c: ToolCall): { plus: number; minus: number } | null {
  const lines = editDiff(c)
  return lines && countLines(lines)
}

/** Diff lines counted: how many added, how many taken away. */
export const countLines = (lines: { sign: ' ' | '-' | '+' }[]): { plus: number; minus: number } => ({
  plus: lines.filter((l) => l.sign === '+').length,
  minus: lines.filter((l) => l.sign === '-').length,
})

/** A change's lines: a Write's content all added, an Edit's sides compared, one edit after the other; null for anything else. */
export function editDiff(c: ToolCall): { sign: ' ' | '-' | '+'; text: string }[] | null {
  const i = c.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  if (c.name === 'Write') return s(i.content).split('\n').map((text) => ({ sign: '+' as const, text }))
  if (c.name !== 'Edit' && c.name !== 'MultiEdit') return null
  const edits = c.name === 'Edit' ? [i] : Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]) : []
  return edits.flatMap((e) => editLines(s(e.old_string), s(e.new_string)))
}

/** An edit as diff lines: what both sides share at the start and the end stays plain. */
export function editLines(before: string, after: string): { sign: ' ' | '-' | '+'; text: string }[] {
  const a = before.split('\n')
  const b = after.split('\n')
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  return [
    ...a.slice(0, head).map((text) => ({ sign: ' ' as const, text })),
    ...a.slice(head, a.length - tail).map((text) => ({ sign: '-' as const, text })),
    ...b.slice(head, b.length - tail).map((text) => ({ sign: '+' as const, text })),
    ...a.slice(a.length - tail).map((text) => ({ sign: ' ' as const, text })),
  ]
}
