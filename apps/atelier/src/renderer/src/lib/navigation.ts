import type { ChangedLines } from '@/components/conversation/blocks'
/** A screen of Jarvis that belongs to no project, or one of a project's pages, asked for by name. */
export type AppId = 'settings' | 'tasks' | 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp' | 'device' | 'setup' | 'revise' | 'consumption' | 'kit' | 'git' | 'catalogue'
/** A project's tools, the entries of its column after 'Missions': asked for by their AppId, they open the project on that entry. */
export type ProjectTool = 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp'
export const PROJECT_TOOLS: ProjectTool[] = ['foundation', 'memory', 'figma', 'secrets', 'mcp']
export const isProjectTool = (app: string): app is ProjectTool => (PROJECT_TOOLS as string[]).includes(app)

/**
 * The shell's gestures, for what lives outside it (a session's page, a link clicked in a conversation, a notification,
 * the ⌘K): the shell (shell/shell.tsx) sets them while it is on screen, null otherwise.
 */
export const navigation: {
  current: null | {
    /** `session`: the conversation it goes beside, on screen or not; none, the one on screen */
    openUrl: (url: string, project?: string, session?: string) => void
    showDevice: (url: string, project?: string, phone?: boolean, session?: string) => void
    /** a mission's ticket */
    openTicket: (project: string, session: string, ticket: string, label: string) => void
    openProject: (project: string) => void
    openMission: (project: string, session: string) => void
    /** a fresh discussion: a mission is born from one, by @mission, never made directly; `draft`, its first words written in its box — or sent at once with `send` */
    startDiscussion: (project: string, draft?: string, send?: boolean) => void
    openApp: (app: AppId, project?: string) => void
    /** a subagent's thread, in the right panel (GLOSSARY.md, 'Thread') */
    openAgent?: (a: { chatKey: string; project: string; cwd: string; callId: string; type?: string; task?: string; at?: string }) => void
    /** what runs in a conversation's background — its agents, its commands —, in the right panel (atWork.tsx) */
    openTasks?: (c: { chatKey: string; project: string; cwd: string }) => void
    /** what a turn changed, one file on its diff, in the right panel */
    openChanges?: (c: { project: string; cwd: string; head: string; files: ChangedLines[]; file: string }) => void
    /** a working folder — a project's, a mission's worktree —: what moved in it and its files, in the right panel */
    openFolder?: (f: { project: string; cwd: string; tab?: 'changes' | 'files' }) => void
    /** the project's Design page beside the view on screen, where lib/designFocus.ts asked it to look */
    openDesign?: (project: string) => void
    /** the project's « À faire » beside the view on screen */
    openTodos?: (project: string) => void
  }
} = { current: null }

/** What a ticket named anywhere sends (a 'jarvis://ticket/…' link, its preview, the team view's bar): App opens its mission's window on it. */
export const OPEN_TICKET = 'jarvis:open-ticket'
export const openNamedTicket = (id: string): void => void window.dispatchEvent(new CustomEvent(OPEN_TICKET, { detail: id }))
