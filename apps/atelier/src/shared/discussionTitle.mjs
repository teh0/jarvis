/**
 * A discussion's title. The session names its discussion itself (the `conversation_title` tool), and the person may
 * rename it: that title is kept by Jarvis (the discussion table) and comes first. Without one, the title Claude Code
 * generates and writes in the transcript (its last `ai-title` line), or, before it exists, the person's first words.
 *
 * Plain JavaScript beside its types (discussionTitle.d.mts): the MCP server (mcp/server.mjs, run by node as it is) and
 * Jarvis name through the same rules.
 */
const NOT_TYPED = /^(<command-|<local-command|<system-reminder>|Caveat:|\[Request interrupted)/

/** A declared title's length at most: a row of the sidebar. */
export const MAX_DISCUSSION_TITLE = 60

export function discussionTitle(lines) {
  let title = ''
  let first = ''
  for (const raw of lines) {
    if (!raw.includes('"ai-title"') && (first || !raw.includes('"user"'))) continue
    let o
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

/** What two titles are compared by: the same words, whatever their case, accents or punctuation. */
export function titleKey(title) {
  return String(title ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * A title asked for a discussion, checked against the titles its project's other discussions show: one line, not
 * empty, not too long, and not one another discussion already shows.
 */
export function checkDiscussionTitle(raw, others) {
  const title = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!titleKey(title)) return { error: 'empty', message: 'the title is empty' }
  if (title.length > MAX_DISCUSSION_TITLE) return { error: 'long', message: `${title.length} characters, ${MAX_DISCUSSION_TITLE} at most` }
  const twin = (others ?? []).find((o) => titleKey(o) === titleKey(title))
  if (twin) return { error: 'taken', message: `another conversation of this project is already called « ${twin} »`, twin }
  return { title }
}
