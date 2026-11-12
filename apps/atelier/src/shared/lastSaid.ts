import { FROM_JARVIS, KICKOFF, NOT_SAID } from './chat'
import { plainText } from './format'

/**
 * The last words a conversation exchanged, as a list shows them under its title (Theo, 2026-11-12: a list « façon
 * Linear », what each one is about at a glance): the last message the person typed or the AI wrote, as plain words —
 * never a tool's call or result, a subagent's line, Jarvis's own kickoff, or what Claude Code writes on its own.
 */

/** At most, the line under a title: the screen cuts it to its width. */
const MAX = 200

type Json = Record<string, unknown>

/** What a message says in words: its text, or its text blocks — nothing when it carries a tool's result. */
function wordsOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  if (content.some((c) => (c as Json)?.type === 'tool_result')) return ''
  return content
    .filter((c) => (c as Json)?.type === 'text')
    .map((c) => String((c as Json).text ?? ''))
    .join('\n')
}

/** One record's words, if it is a message someone said in the conversation itself. */
function saidIn(raw: string): string {
  if (!raw.includes('"user"') && !raw.includes('"assistant"')) return ''
  let o: Json
  try {
    o = JSON.parse(raw) as Json
  } catch {
    return ''
  }
  if (o.type !== 'user' && o.type !== 'assistant') return ''
  if (o.isSidechain === true || o.isMeta === true || o.isCompactSummary === true || o.isSynthetic === true) return ''
  const message = (o.message ?? {}) as Json
  if (o.type === 'assistant' && String(message.model ?? '').startsWith('<')) return ''
  const text = wordsOf(message.content).trim()
  if (!text || NOT_SAID.test(text) || KICKOFF.test(text) || text.startsWith(FROM_JARVIS.trim())) return ''
  return text
}

/**
 * A message's last paragraph as one line of words: code blocks, tables and rules dropped, the marks of headings,
 * lists, quotes and callouts (`> [!NOTE]`) taken off, emphasis, links and code kept as their words; cut past `MAX` characters.
 */
export function excerptOf(markdown: string): string {
  const paragraphs = markdown
    .replace(/```[\s\S]*?(```|$)/g, '\n\n')
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .split('\n')
        .filter((l) => !/^\s*\|/.test(l) && !/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(l))
        .map((l) => l.replace(/^\s*(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, '').replace(/^\s*\[![A-Z]+\]\s*/, ''))
        .join(' '),
    )
    .map((p) => plainText(p.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]+>/g, '')))
    .filter(Boolean)
  const last = paragraphs.at(-1) ?? ''
  return last.length > MAX ? `${last.slice(0, MAX - 1).trimEnd()}…` : last
}

/** The conversation's last words, from its transcript's lines (JSONL, oldest first); '' when none was said yet. */
export function lastSaid(lines: readonly string[]): string {
  for (let i = lines.length - 1; i >= 0; i--) {
    const said = saidIn(lines[i])
    if (said) {
      const words = excerptOf(said)
      if (words) return words
    }
  }
  return ''
}
