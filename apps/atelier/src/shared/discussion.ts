/**
 * A free discussion (decision 017, « Le skill to-ticket »): a Claude terminal
 * opened on a project, outside any ticket. It reads the code, writes nothing
 * in the repo, and turns the conversation into a ticket when asked
 * (`ticket_create`). One per project at a time; its questions and drafts live
 * in its own folder, like a release's.
 */
export const DISCUSSION_PHASE = 'discussion' as const

/** Its folder id: drafts, questions, MCP file. */
export const DISCUSSION_FOLDER_ID = (slug: string): string =>
  `discussion-${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`

/** Its terminal key, "folder:phase" like every session. */
export const DISCUSSION_TERMINAL_KEY = (slug: string): string => `${DISCUSSION_FOLDER_ID(slug)}:${DISCUSSION_PHASE}`

export const isDiscussionKey = (key: string): boolean =>
  key.startsWith('discussion-') && key.endsWith(`:${DISCUSSION_PHASE}`)
