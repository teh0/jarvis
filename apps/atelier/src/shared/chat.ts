import { activityOf, type Activity } from './setupPieces'

/**
 * The discussion as a conversation (« Lancer une discussion »): the person's
 * messages, the AI's answers, and between them what it did, in a word. Read
 * from the session's Claude Code transcript — the terminal stays the truth,
 * this is its readable face.
 */
export type ChatItem =
  | { kind: 'user'; id: string; text: string; at: string }
  | { kind: 'assistant'; id: string; text: string; at: string }
  | { kind: 'action'; id: string; activity: Activity; tool: string; at: string }

type Line = {
  type?: string
  uuid?: string
  timestamp?: string
  isMeta?: boolean
  isSidechain?: boolean
  message?: { id?: string; role?: string; content?: unknown }
}

/** What Claude Code writes as a "user" message without the person typing it. */
const NOT_TYPED = /^(<command-|<local-command|<system-reminder>|Caveat:|\[Request interrupted)/

/** Jarvis's own tools, said in the person's words. */
function atelierActivity(id: string, tool: string, input: Record<string, unknown>): Activity | null {
  const name = tool.replace(/^mcp__atelier__/, '')
  switch (name) {
    case 'ticket_create':
      // Its title is the body's first line, « # … ».
      return { id, verb: 'ticket', target: /^#\s+(.+)$/m.exec(String(input['body'] ?? ''))?.[1]?.trim() ?? '' }
    case 'setup_open':
      return { id, verb: 'setup', target: '' }
    case 'ask':
      return { id, verb: 'ask', target: '' }
    case 'secret_request':
      return { id, verb: 'secret', target: String(input['name'] ?? '') }
    default:
      return null
  }
}

/** The conversation, from the transcript's lines (JSON, one per line). */
export function chatItems(lines: readonly string[], cwd: string): ChatItem[] {
  const out: ChatItem[] = []
  for (const raw of lines) {
    let l: Line
    try {
      l = JSON.parse(raw) as Line
    } catch {
      continue
    }
    if (l.isSidechain || l.isMeta || !l.message) continue
    const at = l.timestamp ?? ''
    const content = l.message.content
    if (l.type === 'user') {
      const text =
        typeof content === 'string'
          ? content
          : Array.isArray(content)
            ? content
                .filter((b): b is { type: string; text: string } => b?.type === 'text' && typeof b.text === 'string')
                .map((b) => b.text)
                .join('\n')
            : ''
      if (text.trim() && !NOT_TYPED.test(text.trim())) out.push({ kind: 'user', id: l.uuid ?? `u${out.length}`, text: text.trim(), at })
      continue
    }
    if (l.type !== 'assistant' || !Array.isArray(content)) continue
    for (const b of content as { type?: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }[]) {
      if (b.type === 'text' && b.text?.trim()) {
        // One answer can come in several lines of the transcript: they join.
        const last = out.at(-1)
        const msg = l.message.id ?? l.uuid ?? ''
        if (last?.kind === 'assistant' && last.id === msg) last.text = `${last.text}\n\n${b.text.trim()}`
        else out.push({ kind: 'assistant', id: msg || `a${out.length}`, text: b.text.trim(), at })
      } else if (b.type === 'tool_use' && b.name) {
        const id = b.id ?? `t${out.length}`
        const input = b.input ?? {}
        const activity = b.name.startsWith('mcp__atelier__') ? atelierActivity(id, b.name, input) : activityOf(id, b.name, input, cwd)
        if (activity) out.push({ kind: 'action', id, activity, tool: b.name, at })
      }
    }
  }
  return out
}
