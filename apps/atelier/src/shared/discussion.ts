/**
 * A project's own sessions, outside any ticket: the free DISCUSSION (decision
 * 017, « Le skill to-ticket ») — a Claude terminal on the repo, reading only,
 * that turns the conversation into tickets — and the SETUP (« Le parcours de
 * mise en place ») — the `foundation` skill writing the foundation with you, in its
 * own worktree on the branch `jarvis/setup`. One of each per project at a time; their questions and drafts live
 * in their own folder.
 */
export type ProjectSessionKind = 'discussion' | 'setup'

/** Its folder id: drafts, questions, MCP file. */
export const PROJECT_SESSION_FOLDER_ID = (kind: ProjectSessionKind, slug: string): string =>
  `${kind}-${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`

/** Its terminal key, "folder:phase" like every session. */
export const PROJECT_SESSION_KEY = (kind: ProjectSessionKind, slug: string): string =>
  `${PROJECT_SESSION_FOLDER_ID(kind, slug)}:${kind}`

/**
 * One discussion's own folder and terminal key: one per conversation, so several live side by side — a mission's
 * brain at work for hours, another mission, a plain discussion beside them (Theo, 2026-10-23: « il faut bien une
 * session Claude par mission »). The project's own folder (PROJECT_SESSION_FOLDER_ID) keeps only which one is on
 * screen.
 */
export const DISCUSSION_FOLDER_ID = (slug: string, session: string): string =>
  `${PROJECT_SESSION_FOLDER_ID('discussion', slug)}-${session.slice(0, 8)}`
export const DISCUSSION_KEY = (slug: string, session: string): string => `${DISCUSSION_FOLDER_ID(slug, session)}:discussion`

/** The branch the setup writes the foundation on, before its PR. */
export const SETUP_BRANCH = 'jarvis/setup'

/** What a discussion does right now, for the rail: works, asks you something, or nothing. */
export type DiscussionState = 'working' | 'asks' | ''
