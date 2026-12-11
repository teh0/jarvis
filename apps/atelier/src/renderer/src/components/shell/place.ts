// Where the shell is and what its right-hand panel holds, and how both are remembered across launches.
import type { ProjectTool } from '@/lib/navigation'
import { SHOW_SAMPLE } from '@/components/mission/channel'
import type { ChangedLines } from '@/components/conversation/blocks'

/** Where the main area is: Home, a project's overview, its missions' or discussions' list, one of its tools, a channel, a fresh discussion, a screen of Jarvis. */
export type Place =
  | { kind: 'home' }
  | { kind: 'overview'; project: string }
  /** a project's missions or discussions, as a list (conversationList.tsx) */
  | { kind: 'list'; project: string; of: 'missions' | 'discussions' }
  | { kind: 'tool'; project: string; tool: ProjectTool }
  /** its design: the canvas of what `.jarvis/design/` holds (designPage.tsx) */
  | { kind: 'design'; project: string }
  /** its « À faire » (todoPage.tsx); `add`, opened by the sidebar's « + »: its field takes the keyboard, a new number each time */
  | { kind: 'todos'; project: string; add?: number }
  | { kind: 'channel'; project: string; session: string }
  | { kind: 'new'; project: string; n: number; /** its first words, written in its box */ draft?: string; /** those words sent at once, not left in the box */ send?: boolean }
  /** in development only: a sample mission in the channel, with its five tickets */
  | { kind: 'sample'; project: string }
  | { kind: 'app'; app: 'consumption' | 'kit' | 'git' | 'catalogue' }

/** What the right-hand panel holds, one at a time: a web page, the device, a mission's ticket, a subagent's thread. */
export type Panel =
  | { kind: 'page'; url: string; project: string; title?: string; /** the width the page is made for (a design's frame) */ width?: number; /** a web connection of its own: a Figma account's, signed in */ partition?: string }
  /** a simulator's stream, or the person's real iPhone (`phone`) */
  | { kind: 'device'; url: string; phone?: boolean }
  /** a text of the project's foundation (its design's `.md`), read as the conversation reads Markdown */
  | { kind: 'doc'; project: string; file: string; title: string }
  | { kind: 'ticket'; project: string; session: string; ticket: string; label: string }
  /** a subagent's thread (GLOSSARY.md, 'Thread'): its conversation, its call */
  | { kind: 'agent'; project: string; chatKey: string; cwd: string; callId: string; type?: string; task?: string; at?: string }
  /** what runs in a conversation's background: its agents and commands (conversation/atWork.tsx) */
  | { kind: 'tasks'; project: string; chatKey: string; cwd: string }
  /** what a turn changed (a conversation's result card): its files, one open on its diff */
  | { kind: 'changes'; project: string; cwd: string; head: string; files: ChangedLines[]; file: string }
  /** a flow's source and context, beside its drawing (flow/flowPanel.tsx): a `.mmd` of the project's design */
  | { kind: 'flow'; project: string; slug: string; file: string; title: string }
  /** a working folder (shell/folderView.tsx): what moved in it, its files */
  | { kind: 'folder'; project: string; cwd: string; tab?: 'changes' | 'files' }

export const PLACE = 'jarvis.shell.place'
export const LAST = 'jarvis.shell.last'
/** The views open beside the main one. */
export const BESIDE = 'jarvis.shell.beside'
/** The views opened, one tab each in the bar at the bottom. */
export const TABS = 'jarvis.shell.tabs'
/** The sidebar folded into its rail of icons. */
export const RAIL = 'jarvis.shell.rail'

export const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
export const keep = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private window: not remembered */
  }
}
/** A place stored before 2026-10-27, when the kind `channel` was still called `salon`, opens as a channel. */
const renamed = (p: Place): Place => ((p as { kind: string }).kind === 'salon' ? ({ ...p, kind: 'channel' } as Place) : p)
/** A fresh discussion isn't remembered as such: it comes back on its project's overview. The « À faire » comes back without its field taking the keyboard. */
export const settled = (stored: Place): Place => {
  const p = renamed(stored)
  if (p.kind === 'todos') return { kind: 'todos', project: p.project }
  return p.kind === 'new' || (p.kind === 'sample' && !SHOW_SAMPLE) ? { kind: 'overview', project: p.project } : p
}
/** Where each project was left, as remembered across launches. */
export const readLast = (): Record<string, Place> => Object.fromEntries(Object.entries(read<Record<string, Place>>(LAST, {})).map(([k, p]) => [k, settled(p)]))
export const projectOf = (p: Place): string | null => ('project' in p ? p.project : null)
