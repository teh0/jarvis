import { useEffect, useRef, useState } from 'react'
import { useGitWatch, useRepoState } from '@/lib/gitWatch'
import { GitChip } from '@/components/shell/gitChip'
import type { Ask, MissionView } from '../../../../shared/entities'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { StateDot } from '@/components/ui/state-dot'
import ChatThread from './thread'
import { seedDraft } from './drafts'
import { ConversationHeader } from '@/components/conversation/header'
import { PanelToolButtons } from '@/components/shell/panelTools'
import { AwayButton } from './awayButton'
import type { FeedMark } from '@/components/conversation/blocks'
import { navigation } from '@/lib/navigation'
import type { Ctx } from '@/components/mission/types'
import { useTrail } from '../mission/liveTrail'
import { MissionChannel } from '@/components/mission/channel'
import { useTeamView } from './teamNow'
import { same, usePoll, useSteady } from '@/lib/poll'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string }

/** What the window shows: a project's current discussion, a past one, or a fresh one. `n` makes a repeat count. */
export type DiscussionTarget = { project: string; session: string | null; fresh: boolean; n: number; /** a fresh one's first words, written in its box */ draft?: string; /** those words sent as its first message instead */ send?: boolean }

/**
 * The 'new discussion' already started, by its request's number: coming back to the page
 * mounts the screen again with the same request, which must resume the discussion, not start
 * another (Theo, 2026-10-15: changing page must not cut the conversation).
 */
let freshStarted = -1

/**
 * A fresh discussion's first words to send (a remake's `@copycat`), with the key of the session they go to: kept out of
 * the screen, which is mounted again as its channel once the session exists, and sent once its thread is drawn.
 */
let firstWords: { key: string; text: string; images: Image[] } | null = null

type Image = { mediaType: string; data: string }
/** The images of a fresh discussion's first words, by its request's number: too heavy for the place, which is kept. */
const firstImages = new Map<number, Image[]>()

/** A fresh discussion's first words, sent once its thread is drawn, as if typed: the thread shows them as the person's, from the first instant. */
function sendFirstWords(d: SessionState | null): void {
  if (!firstWords || !d?.alive || d.key !== firstWords.key) return
  const { text, images } = firstWords
  firstWords = null
  void window.atelier.chat.send(d.key, text, images)
}

/** Joins images to the first words of the fresh discussion `n` (a project's overview, sending from its own box). */
export function handFirstImages(n: number, images: Image[]): void {
  if (images.length > 0) firstImages.set(n, images)
}

/**
 * A discussion or a mission, in its desktop window (langage.md, 'The desktop'): the discussion's session, its
 * conversation, and once it is a mission, the mission's explorer beside it. The window's title bar names it.
 */
export default function Conversation({
  projects,
  target,
  onSession,
  title = '',
}: {
  projects: Project[]
  /** the channel's name, for the box's placeholder */
  title?: string
  target: DiscussionTarget | null
  /** the session on screen, for the window's name */
  onSession: (session: string | null) => void
}): React.JSX.Element {
  const project = projects.find((p) => p.path === target?.project) ?? projects[0] ?? null
  const [d, setD] = useSteady<SessionState | null>(null)
  const [failure, setFailure] = useState('')
  // A discussion drawn as its team view (teamView.tsx), as this viewer last left any conversation.
  const [teamView] = useTeamView()

  useEffect(() => {
    setD(null)
    setFailure('')
    if (!project) return
    const done = (r: { ok: boolean; reason: string }): void => {
      if (!r.ok) setFailure(r.reason)
    }
    const path = project.path
    if (target?.fresh && target.n !== freshStarted) {
      freshStarted = target.n
      const images = firstImages.get(target.n) ?? []
      firstImages.delete(target.n)
      void window.atelier.newDiscussion(path).then(() =>
        window.atelier.startProjectSession(path, 'discussion').then((r) => {
          done(r)
          if (r.ok && target.send && (target.draft || images.length > 0)) firstWords = { key: r.key, text: target.draft ?? '', images }
        }),
      )
    }
    else if (target?.session) void window.atelier.openDiscussion(path, target.session).then(done)
    else void window.atelier.startProjectSession(path, 'discussion').then(done)
  }, [project?.path, target?.n])
  // A window for one session reads that session, whatever is on screen elsewhere; else the project's own one. Drawn
  // again only when it changed (lib/poll.ts).
  usePoll(
    (alive) => {
      if (!project) return
      const path = project.path
      const own = target?.session && !target.fresh ? target.session : ''
      void (own && typeof window.atelier.discussionSession === 'function' ? window.atelier.discussionSession(path, own) : window.atelier.projectSession(path, 'discussion')).then((x) => {
        if (!alive()) return
        setD(x)
        // The same as drawn: its thread is there already, the first words may go.
        if (same(drawn.current, x)) sendFirstWords(x)
      })
    },
    1500,
    [project?.path, target?.n],
  )

  useEffect(() => {
    // A fresh discussion's first words, in its box before the channel takes its place.
    if (target?.fresh && target.draft && !target.send && d?.key && d.session) seedDraft(d.key, target.draft)
    onSession(d?.session || null)
  }, [d?.session])

  // Its thread drawn, a fresh discussion's first words go (sendFirstWords).
  const drawn = useRef<SessionState | null>(null)
  useEffect(() => {
    drawn.current = d
    sendFirstWords(d)
  }, [d])

  // The links it gives open in a browser window of the desktop.
  const openInside = (u: string): void => navigation.current?.openUrl(u, target?.project)
  const { events: trail } = useTrail(d?.folder ?? '')

  // Turned into a mission, the discussion is its brain: the map it declares (mission_write) around it.
  const [mission, setMission] = useSteady<MissionView | null>(null)
  useEffect(() => setMission(null), [d?.session])
  usePoll(
    (alive) => {
      const session = d?.session
      if (session) void window.atelier.mission.ofSession(session).then((m) => alive() && setMission(m)).catch(() => undefined)
    },
    1500,
    [d?.session],
  )

  // The folder it works in — a discussion's, the project's; a mission's, its worktree — and its git, read when it moves:
  // the same chip in either head (langage.md: 'facts beside claims').
  const cwd = (mission ? mission.folder : '') || d?.cwd || project?.path || ''
  const git = useRepoState(mission ? '' : cwd)
  const diff = useBranchDiff(mission ? cwd : '')

  // Its questions arrive through its folder, as cards.
  const [asks, setAsks] = useState<Ask[]>([])
  const folder = d?.folder ?? ''
  useEffect(() => {
    if (!folder) return
    void window.atelier.openDraft(folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === folder) setAsks(x.asks)
    })
  }, [folder])
  const pendingAsk = asks[0]

  const conversation = (
    <div className="h-full min-h-0">
      {d?.alive ? (
        <ChatThread key={`${d.key}:${d.session}`} chatKey={d.key} project={project?.path ?? ''} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} title={title} seenKey={d.session} team={teamView} />
      ) : (
        <p className="p-4 text-sm text-muted">{t('chat.starting')}</p>
      )}
    </div>
  )
  if (!project)
    return <div className="grid h-full place-items-center p-8 text-center text-sm text-muted">{t('chat.noProject')}</div>

  // A mission's channel (components/mission/page.tsx): its head, its tickets, its conversation, its panel.
  if (mission && d) {
    const ctx: Ctx = { chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, say: (text) => void window.atelier.chat.send(d.key, text) }
    const props = {
      mission,
      projectName: project.name,
      asking: !!pendingAsk,
      diff,
      ctx,
      events: trail,
      onStopAll: d.alive ? () => void window.atelier.chat.halt(d.key) : undefined,
      conversation: (marks: FeedMark[] = [], team = false) => (
        <div id="mission-conversation" className="relative h-full min-h-0">
          {d.alive ? (
            <ChatThread key={`${d.key}:${d.session}`} chatKey={d.key} project={project.path} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} title={mission.title || title} seenKey={d.session} marks={marks} team={team} mission={mission} />
          ) : (
            <p className="p-4 text-sm text-muted">{t('chat.starting')}</p>
          )}
        </div>
      ),
    }
    return <MissionChannel {...props} />
  }

  return (
    <div className="flex h-full flex-col bg-pane">
      <ConversationHeader
        project={project.path}
        name={project.name}
        right={
          <>
            {d?.alive && <AwayButton chatKey={d.key} name={title || project.name} />}
            <PanelToolButtons />
          </>
        }
        git={
          <GitChip
            cwd={cwd}
            s={git}
            onOpen={() => navigation.current?.openFolder?.({ project: project.path, cwd })}
            onFiles={() => navigation.current?.openFolder?.({ project: project.path, cwd, tab: 'files' })}
          />
        }
      />
      {failure && (
        <div className="flex min-h-8 shrink-0 items-center gap-2 border-b border-subtle px-4 font-mono text-xs text-muted">
          <StateDot state="danger" />
          <span className="min-w-0 truncate">{failure}</span>
        </div>
      )}
      <div className="relative min-h-0 flex-1">{conversation}</div>
    </div>
  )
}

/** The count of a folder's diff against its base, committed and not, read again when its git moves. */
function useBranchDiff(cwd: string): { plus: number; minus: number } | null {
  const [diff, setDiff] = useState<{ plus: number; minus: number } | null>(null)
  useEffect(() => setDiff(null), [cwd])
  useGitWatch(cwd, () => {
    if (typeof window.atelier.repoBranchDiff !== 'function') return
    void window.atelier
      .repoBranchDiff(cwd)
      .then((d) => {
        if (!d) return
        const files = [...d.files, ...d.uncommitted]
        setDiff({ plus: files.reduce((n, f) => n + f.additions, 0), minus: files.reduce((n, f) => n + f.deletions, 0) })
      })
      .catch(() => undefined)
  })
  return diff
}
