// A turn's work in few words, and its detail in actions: pure, so it is tested without a screen (turnWork.tsx draws it).
import type { ChatItem, ToolCall } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { explores, runsTests, testResult, testWords } from './commands'
import { resultsOf } from './results'

/** The work of a turn: its thoughts and its tool calls, in the order they came. */
export type WorkItem = Extract<ChatItem, { kind: 'thinking' | 'tools' }>

/**
 * Whether the turn waits on this call and it can go to the background instead (Claude Code's Ctrl+B): a command or a
 * subagent running in the foreground — a command unless it asked for the background, a subagent only if it asked not to.
 */
export function backgroundable(c: ToolCall): boolean {
  if (c.status !== 'running') return false
  const asked = (c.input as { run_in_background?: unknown } | null)?.run_in_background
  if (c.name === 'Bash') return asked !== true
  if (c.name === 'Agent' || c.name === 'Task') return asked === false
  return false
}

/** The calls of a turn's work, in order. */
export const callsOf = (items: readonly WorkItem[]): ToolCall[] => items.flatMap((x) => (x.kind === 'tools' ? x.calls : []))

/**
 * A line of the opened detail: one call that acts, or the calls in a row that only looked, folded into « J'ai exploré
 * le code · 6 lectures » (Theo, 2026-12-04). No thought: the turn's time already says how long it took.
 */
export type Action = { kind: 'call'; id: string; call: ToolCall } | { kind: 'explore'; id: string; calls: ToolCall[] }

/** The detail's lines: each call that acts, the explorations in a row folded together. */
export function actionsOf(items: readonly WorkItem[]): Action[] {
  const out: Action[] = []
  for (const c of callsOf(items)) {
    const last = out.at(-1)
    if (explores(c) && last?.kind === 'explore') last.calls.push(c)
    else if (explores(c)) out.push({ kind: 'explore', id: `explore-${c.id}`, calls: [c] })
    else out.push({ kind: 'call', id: c.id, call: c })
  }
  return out
}

/** A part of the folded line: its words, in the danger's ink when it says something failed. */
export type Part = { text: string; danger?: boolean }

/**
 * The turn's folded line says what came out of it, not how many commands ran (Theo, 2026-12-04): « J'ai travaillé 3 min
 * 41 s · 2 fichiers modifiés · 79 tests ✓ · PR #17 · 1 en échec ». Only what the records say for sure: the files changed,
 * the last run of the tests, a PR opened or the commits made, the calls that failed (the tests' own failure said by
 * them). Nothing notable: the time alone. While I work: « Je travaille », and what already came out.
 */
export function turnSummary({ calls, files, durationMs, live }: { calls: readonly ToolCall[]; files: number; durationMs: number; live: boolean }): Part[] {
  const parts: Part[] = [{ text: live ? t('chatView.turn.working') : durationMs >= 1000 ? t('chatView.worked', { duration: formatDuration(durationMs) }) : t('chatView.turn.worked') }]
  if (files) parts.push({ text: t('chatView.turn.files', { count: files }) })
  const tests = calls.map(testResult).filter((r) => r !== null).at(-1)
  if (tests) parts.push({ text: testWords(tests), danger: !tests.ok })
  const results = resultsOf([...calls], new Set())
  const prs = [...new Set(results.flatMap((r) => (r.kind === 'pr' ? [r.number] : [])))]
  const commits = results.filter((r) => r.kind === 'commit').length
  if (prs.length) parts.push({ text: prs.map((n) => t('chatView.outcome.pr', { number: n })).join(', ') })
  else if (commits) parts.push({ text: t('chatView.turn.commits', { count: commits }) })
  const failed = calls.filter((c) => c.status === 'error' && !runsTests(c)).length
  if (failed) parts.push({ text: t('chatView.summary.failed', { count: failed }), danger: true })
  return parts
}

/** The folded exploration, in a line: « J'ai exploré le code · 6 lectures ». */
export const exploreSummary = (calls: readonly ToolCall[]): string => `${t('chatView.turn.explored')} · ${t('chatView.turn.reads', { count: calls.length })}`
