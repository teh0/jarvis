/**
 * A project's own sessions, outside any ticket: the free DISCUSSION (decision
 * 017, « Le skill to-ticket ») — a Claude terminal on the repo, reading only,
 * that turns the conversation into tickets — and the SETUP (« Le parcours de
 * mise en place ») — the `foundation` skill writing the foundation with you, in its
 * own worktree on the branch `jarvis/setup` — and the FACTORY's site manager
 * (`factory` skill), which builds the app ticket after ticket while the person
 * is away. One of each per project at a time; their questions and drafts live
 * in their own folder, like a release's.
 */
export type ProjectSessionKind = 'discussion' | 'setup' | 'factory'

/** Its folder id: drafts, questions, MCP file. */
export const PROJECT_SESSION_FOLDER_ID = (kind: ProjectSessionKind, slug: string): string =>
  `${kind}-${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`

/** Its terminal key, "folder:phase" like every session. */
export const PROJECT_SESSION_KEY = (kind: ProjectSessionKind, slug: string): string =>
  `${PROJECT_SESSION_FOLDER_ID(kind, slug)}:${kind}`

export const isProjectSessionKey = (key: string): boolean =>
  /^(discussion|setup|factory)-.*:(discussion|setup|factory)$/.test(key)

/** The branch the setup writes the foundation on, before its PR. */
export const SETUP_BRANCH = 'jarvis/setup'

/** What a discussion does right now, for the rail: works, asks you something, or nothing. */
export type DiscussionState = 'working' | 'asks' | ''
