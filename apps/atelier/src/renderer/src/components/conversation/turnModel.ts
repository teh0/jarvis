// A turn's work in few words, and its detail in actions: pure, so it is tested without a screen (turnWork.tsx draws it).
import { categoryOf, type ChatItem, type ToolCall } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'

/** The work of a turn: its thoughts and its tool calls, in the order they came. */
export type WorkItem = Extract<ChatItem, { kind: 'thinking' | 'tools' }>

/** The calls of a turn's work, in order. */
export const callsOf = (items: readonly WorkItem[]): ToolCall[] => items.flatMap((x) => (x.kind === 'tools' ? x.calls : []))

/**
 * A line of the opened detail: a thought, one call, or calls that only looked (reads and searches in a row), folded
 * into one line that names what they read (Theo, 2026-12-04: « J'ai lancé 3 commandes » says nothing without a click).
 */
export type Action =
  | { kind: 'thinking'; id: string; item: Extract<ChatItem, { kind: 'thinking' }> }
  | { kind: 'call'; id: string; call: ToolCall }
  | { kind: 'looks'; id: string; calls: ToolCall[] }

/** A call that only looks: a file read, a search in the code. A failed or running one stands on its own line. */
const looks = (c: ToolCall): boolean => c.status === 'done' && (categoryOf(c.name) === 'read' || ['Grep', 'Glob'].includes(c.name))

/** The detail's lines: each thought, each call, the looks in a row folded together (two or more). */
export function actionsOf(items: readonly WorkItem[]): Action[] {
  const out: Action[] = []
  let run: ToolCall[] = []
  const flush = (): void => {
    if (run.length > 1) out.push({ kind: 'looks', id: `looks-${run[0].id}`, calls: run })
    else if (run.length === 1) out.push({ kind: 'call', id: run[0].id, call: run[0] })
    run = []
  }
  for (const x of items) {
    if (x.kind === 'thinking') {
      flush()
      // Thoughts in a row read as one: their words one after the other, their times added.
      const last = out.at(-1)
      if (last?.kind === 'thinking') {
        const seconds = (last.item.seconds ?? 0) + (x.seconds ?? 0)
        last.item = { ...last.item, text: `${last.item.text}\n\n${x.text}`, ...(seconds ? { seconds } : {}) }
      } else out.push({ kind: 'thinking', id: x.id, item: x })
      continue
    }
    for (const c of x.calls) {
      if (looks(c)) run.push(c)
      else {
        flush()
        out.push({ kind: 'call', id: c.id, call: c })
      }
    }
  }
  flush()
  return out
}

/** Calls counted by what a person reads in them: commands, files changed, reads, searches, the rest; and what failed. */
export function countsOf(calls: readonly ToolCall[]): { bash: number; read: number; search: number; web: number; other: number; failed: number } {
  const n = { bash: 0, read: 0, search: 0, web: 0, other: 0, failed: 0 }
  for (const c of calls) {
    const k = categoryOf(c.name)
    if (k === 'bash') n.bash++
    else if (k === 'read') n.read++
    else if (k === 'search') n.search++
    else if (k === 'web') n.web++
    else if (k !== 'edit') n.other++
    if (c.status === 'error') n.failed++
  }
  return n
}

/**
 * The turn's folded line, as Codex and Linear say it (« Worked for 4 minutes ›»): « J'ai travaillé 4 min · 5 commandes
 * · 3 fichiers modifiés »; while I work, « Je travaille · 2 commandes ». The commands and the files changed first; what
 * only looked is said when nothing else was done. `failed`: said apart, in the danger's ink.
 */
export function turnSummary({ calls, files, durationMs, live }: { calls: readonly ToolCall[]; files: number; durationMs: number; live: boolean }): { head: string; failed: string } {
  const n = countsOf(calls)
  const count = (key: string, c: number): string => t(`chatView.summary.${key}` as MessageKey, { count: c })
  const parts: string[] = []
  if (n.bash) parts.push(count('bash', n.bash))
  if (files) parts.push(t('chatView.turn.files', { count: files }))
  if (parts.length === 0) {
    if (n.read) parts.push(count('read', n.read))
    if (n.search) parts.push(count('search', n.search))
    if (n.web) parts.push(count('web', n.web))
    if (parts.length === 0 && n.other) parts.push(count('other', n.other))
  }
  const lead = live ? t('chatView.turn.working') : durationMs >= 1000 ? t('chatView.worked', { duration: formatDuration(durationMs) }) : ''
  return { head: [lead, ...parts.slice(0, 2)].filter(Boolean).join(' · '), failed: n.failed ? count('failed', n.failed) : '' }
}

/** The folded looks, in a line: « 4 fichiers lus · 2 recherches ». */
export function looksSummary(calls: readonly ToolCall[]): string {
  const n = countsOf(calls)
  return [n.read && t('chatView.summary.read', { count: n.read }), n.search && t('chatView.summary.search', { count: n.search })].filter(Boolean).join(' · ')
}
