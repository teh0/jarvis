/**
 * A discussion's title, for the history: the one Claude Code generates and
 * writes in the transcript (its last `ai-title` line), or, before it exists,
 * the person's first words.
 */
const NOT_TYPED = /^(<command-|<local-command|<system-reminder>|Caveat:|\[Request interrupted)/

export function discussionTitle(lines: readonly string[]): string {
  let title = ''
  let first = ''
  for (const raw of lines) {
    if (!raw.includes('"ai-title"') && (first || !raw.includes('"user"'))) continue
    let o: { type?: string; aiTitle?: string; isMeta?: boolean; message?: { content?: unknown } }
    try {
      o = JSON.parse(raw)
    } catch {
      continue
    }
    if (o.type === 'ai-title' && o.aiTitle) title = o.aiTitle.trim()
    else if (!first && o.type === 'user' && !o.isMeta && typeof o.message?.content === 'string') {
      const text = o.message.content.trim()
      if (text && !NOT_TYPED.test(text)) first = text.replace(/\s+/g, ' ')
    }
  }
  if (title) return title
  return first.length > 60 ? `${first.slice(0, 59)}…` : first
}
