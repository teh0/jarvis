// A tool call in words: its verb, its target, its command made readable, the lines an edit changes.
import { categoryOf, isJarvis, type Category, type ToolCall } from '../../../../shared/chat'
import { t, type MessageKey } from '../../../../shared/i18n'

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
  if (cwd) c = c.split(`${cwd}/`).join('').split(cwd).join('.')
  return c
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
    case 'ToolSearch':
      return s(i.query)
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
  return lines && { plus: lines.filter((l) => l.sign === '+').length, minus: lines.filter((l) => l.sign === '-').length }
}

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
