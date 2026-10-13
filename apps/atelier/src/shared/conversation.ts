import { t } from './i18n/index.js'
import { SHEET_FIELDS, isSheetPart } from './demo.js'
import { IMPORT_KICKOFF_START } from './import.js'
import { CREATION_KICKOFF, MANIFEST_PARTS, PROJECT_FIELDS, parseCorrection, type ManifestPart, type ProjectField } from './creation.js'

/**
 * The creation session as a conversation (ticket 15): what you said, what the
 * AI said, one activity line per decision it wrote, its questions and your
 * answers. Read from the Claude Code transcript, like the readable view of a
 * ticket (`thread.ts`), but kept whole: here the conversation IS the screen,
 * not a summary of a ticket session.
 *
 * Anything not recognized is ignored: an incomplete view beats an empty one.
 */

export type ConversationLine =
  | { kind: 'you'; at: string; text: string }
  /** a value you corrected on the right, sent to the session */
  | { kind: 'correction'; at: string; text: string }
  | { kind: 'ai'; at: string; text: string }
  /** a decision written: `key` points at it in the tree; `refused` when the server said no */
  | { kind: 'activity'; at: string; text: string; key?: string; refused?: true }
  /** a file read, a web search: what the AI looked at */
  | { kind: 'research'; at: string; text: string }
  | { kind: 'question'; at: string; callId: string; header: string; text: string; answer: string | null }

export type ConversationState = {
  lines: ConversationLine[]
  /** the lines waiting for their tool result, by call */
  calls: Map<string, ConversationLine>
  /** the questions' calls: their wait isn't the AI's time */
  asks: Set<string>
  /** the AI's working time so far */
  workedMs: number
  lastAt: number | null
}

export const newConversation = (): ConversationState => ({
  lines: [],
  calls: new Map(),
  asks: new Set(),
  workedMs: 0,
  lastAt: null,
})

type JsonLine = Record<string, unknown>

const textOf = (content: unknown): string => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((c) => (c && typeof c === 'object' && (c as JsonLine).type === 'text' ? String((c as JsonLine).text ?? '') : ''))
    .join('\n')
}

const truncate = (s: string, n: number): string => {
  const one = s.replace(/\s+/g, ' ').trim()
  return one.length > n ? `${one.slice(0, n - 1)}…` : one
}

/** Text Claude Code writes as the user without you typing it. */
const NOT_SAID = /^\s*(<command-|<local-command|<task-notification>|<system-reminder>|<bash-|Caveat:|\[Request interrupted)/


/** The activity line of a creation tool call; null for one that writes nothing (`creation_read`). */
function activityOf(name: string, e: JsonLine, at: string): ConversationLine | null {
  const tool = name.split('__').pop() ?? name
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const nested = (v: unknown): string => (v && typeof v === 'object' ? s((v as JsonLine).value) : '')
  switch (tool) {
    case 'creation_project_set': {
      const field = s(e.field) as ProjectField
      if (!(PROJECT_FIELDS as readonly string[]).includes(field)) return null
      return { kind: 'activity', at, text: t('creation.activity.project', { field: t(`creation.field.${field}`), value: truncate(s(e.value), 80) }), key: `project.${field}` }
    }
    case 'creation_part_set': {
      const id = s(e.id)
      // An imported sub-project set aside (ticket 17).
      if (e.kept === false) return { kind: 'activity', at, text: t('creation.activity.partSetAside', { part: s(e.label) || id }), key: `part.${id}` }
      const value = [s(e.folder), nested(e.stack), nested(e.architecture)].filter(Boolean).join(' · ')
      return { kind: 'activity', at, text: t('creation.activity.part', { part: s(e.label) || id, value: truncate(value, 100) }), key: `part.${id}` }
    }
    case 'creation_part_remove':
      return { kind: 'activity', at, text: t('creation.activity.partRemoved', { part: s(e.id) }) }
    case 'creation_choice_set':
      return e.remove === true
        ? { kind: 'activity', at, text: t('creation.activity.choiceRemoved', { title: s(e.title) || s(e.id) }) }
        : { kind: 'activity', at, text: t('creation.activity.choice', { title: s(e.title) || s(e.id), value: truncate(s(e.value), 80) }), key: `choice.${s(e.id)}` }
    case 'creation_mcp_set':
      return e.remove === true
        ? { kind: 'activity', at, text: t('creation.activity.mcpRemoved', { name: s(e.name) }) }
        : { kind: 'activity', at, text: t('creation.activity.mcp', { name: s(e.name) }), key: `mcp.${s(e.name)}` }
    case 'creation_figma_set': {
      if (e.none === true) return { kind: 'activity', at, text: t('creation.activity.noDesign'), key: 'figma.none' }
      const name = s(e.name) || s(e.link)
      return e.remove === true
        ? { kind: 'activity', at, text: t('creation.activity.figmaRemoved', { name }) }
        : { kind: 'activity', at, text: t('creation.activity.figma', { name: truncate(name, 80) }) }
    }
    case 'creation_manifest_set': {
      const part = s(e.part) as ManifestPart
      if (!(MANIFEST_PARTS as readonly string[]).includes(part)) return null
      return { kind: 'activity', at, text: t('creation.activity.manifest', { part: t(`creation.field.${part}`) }), key: `manifest.${part}` }
    }
    case 'creation_sheet_propose': {
      const part = s(e.part)
      if (!isSheetPart(part)) return null
      return { kind: 'activity', at, text: t('creation.activity.sheet', { part: SHEET_FIELDS.find((f) => f.id === part)?.name ?? part }), key: `sheet.${part}` }
    }
    default:
      return null
  }
}

/** What the AI looked at. */
function researchOf(name: string, e: JsonLine, at: string): ConversationLine | null {
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  if (name === 'Read') return { kind: 'research', at, text: t('creation.activity.read', { path: truncate(s(e.file_path), 100) }) }
  if (name === 'Grep' || name === 'Glob') return { kind: 'research', at, text: t('creation.activity.read', { path: truncate(s(e.pattern), 100) }) }
  if (name === 'WebSearch') return { kind: 'research', at, text: t('creation.activity.search', { query: truncate(s(e.query), 100) }) }
  if (name === 'WebFetch') return { kind: 'research', at, text: t('creation.activity.fetch', { url: truncate(s(e.url), 100) }) }
  return null
}

/** The answer an `ask` result carries: its « Réponse : » lines, else its first line. */
/**
 * The answer to ONE question of a round: the reply holds a block per question,
 * « header — question » then « Réponse : … ». Falls back to the whole reply.
 */
function answerFor(content: unknown, question: string): string {
  const text = textOf(content)
  const at = question ? text.indexOf(`— ${question}`) : -1
  if (at >= 0) {
    const m = /R[ée]ponse\s*:\s*(.+)/i.exec(text.slice(at))
    if (m) return m[1].trim()
  }
  return answerOf(content)
}

function answerOf(content: unknown): string {
  const text = textOf(content)
  const lines = [...text.matchAll(/^\s*R[ée]ponse\s*:\s*(.+)$/gim)].map((m) => m[1].trim())
  if (lines.length > 0) return lines.join(' · ')
  return (text.split('\n').map((l) => l.trim()).find(Boolean) ?? '').replace(/^Réponse de l'utilisateur, recueillie par Jarvis dans son interface : /, '')
}

/** Advance the conversation by one transcript line; returns the lines it added. */
export function ingestConversation(state: ConversationState, raw: string): ConversationLine[] {
  if (raw.trim() === '') return []
  let d: JsonLine
  try {
    d = JSON.parse(raw) as JsonLine
  } catch {
    return []
  }
  if (d.type !== 'user' && d.type !== 'assistant') return []
  // Subagents work on the side; their report comes back as a tool result.
  if (d.isSidechain === true) return []
  const at = String(d.timestamp ?? '')
  const time = Date.parse(at)
  const message = d.message as { content?: unknown } | undefined
  const out: ConversationLine[] = []
  // The AI's time: what led up to something it produced. The wait for your
  // message, or for your answer to its question, isn't counted.
  let counts = d.type === 'assistant'

  if (d.type === 'assistant' && Array.isArray(message?.content)) {
    for (const c of message.content as JsonLine[]) {
      if (c?.type === 'text') {
        const text = String(c.text ?? '').trim()
        if (text) out.push({ kind: 'ai', at, text })
        continue
      }
      if (c?.type !== 'tool_use') continue
      const name = String(c.name ?? '')
      const callId = String(c.id ?? '')
      const e = (c.input ?? {}) as JsonLine
      if (name === 'AskUserQuestion' || name.endsWith('__ask')) {
        const qs = Array.isArray(e.questions) ? (e.questions as JsonLine[]) : []
        state.asks.add(callId)
        for (const q of qs) {
          const line: ConversationLine = { kind: 'question', at, callId, header: String(q?.header ?? ''), text: String(q?.question ?? ''), answer: null }
          out.push(line)
          state.calls.set(callId, line)
        }
        continue
      }
      const line = name.includes('__creation_') ? activityOf(name, e, at) : researchOf(name, e, at)
      if (line) {
        out.push(line)
        if (callId) state.calls.set(callId, line)
      }
    }
  }

  if (d.type === 'user' && d.isMeta !== true) {
    const content = message?.content
    if (Array.isArray(content) && content.some((c) => (c as JsonLine)?.type === 'tool_result')) {
      for (const c of content as JsonLine[]) {
        if (c?.type !== 'tool_result') continue
        const callId = String(c.tool_use_id ?? '')
        if (!state.asks.has(callId)) counts = true
        // Each question of the round gets its own answer.
        for (const l of state.lines.concat(out))
          if (l.kind === 'question' && l.callId === callId) l.answer = answerFor(c.content, l.text) || null
        const line = state.calls.get(callId)
        if (line && line.kind === 'activity' && c.is_error === true) line.refused = true
        state.calls.delete(callId)
        state.asks.delete(callId)
      }
    } else {
      const text = textOf(content).trim()
      if (text && !NOT_SAID.test(text)) {
        const correction = parseCorrection(text)
        if (correction) out.push({ kind: 'correction', at, text: correction })
        // Jarvis's message that starts an import is not yours: the screen already shows the folder.
        else if (!text.startsWith(IMPORT_KICKOFF_START))
          out.push({ kind: 'you', at, text: text.startsWith(CREATION_KICKOFF) ? text.slice(CREATION_KICKOFF.length).trim() : text })
      }
    }
  }

  if (Number.isFinite(time)) {
    if (counts && state.lastAt !== null) state.workedMs += Math.max(0, time - state.lastAt)
    state.lastAt = time
  }
  state.lines.push(...out)
  return out
}

/** A whole transcript, read at once. */
export function readConversation(lines: string[], state: ConversationState = newConversation()): ConversationState {
  for (const l of lines) ingestConversation(state, l)
  return state
}
