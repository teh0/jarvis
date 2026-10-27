import { useEffect, useState } from 'react'
import type { Ask, MissionView } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Dot } from './ChatThread'
import ChatThread, { ConversationHeader, type FeedMark } from './ChatThread'
import { desktopSurface } from '@/components/bureau/windows'
import type { Ctx } from './MissionDashboard'
import { useTrail } from './LiveTrail'
import { MissionPageA } from '@/components/mission/pageA'
import { MissionSalonB } from '@/components/mission/salonB'
import { SHOW_SWITCHER, useMissionVariant, VariantSwitcher } from '@/components/mission/variant'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string }

/** What the window shows: a project's current discussion, a past one, or a fresh one. `n` makes a repeat count. */
export type DiscussionTarget = { project: string; session: string | null; fresh: boolean; n: number }

/**
 * The « nouvelle discussion » already started, by its request's number: coming back to the page
 * mounts the screen again with the same request, which must resume the discussion, not start
 * another (Theo, 2026-10-15: « quand je change de page, ça coupe la conv »).
 */
let freshStarted = -1

/**
 * A discussion or a mission, in its desktop window (langage.md, « Le bureau »): the discussion's session, its
 * conversation, and once it is a mission, the mission's explorer beside it. The window's title bar names it.
 */
export default function Chat({
  projects,
  target,
  onSession,
  title = '',
}: {
  projects: Project[]
  /** the salon's name, for the box's placeholder */
  title?: string
  target: DiscussionTarget | null
  /** the session on screen, for the window's name */
  onSession: (session: string | null) => void
}): React.JSX.Element {
  const project = projects.find((p) => p.path === target?.project) ?? projects[0] ?? null
  const [d, setD] = useState<SessionState | null>(null)
  const [failure, setFailure] = useState('')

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
      void window.atelier.newDiscussion(path).then(() => window.atelier.startProjectSession(path, 'discussion').then(done))
    }
    else if (target?.session) void window.atelier.openDiscussion(path, target.session).then(done)
    else void window.atelier.startProjectSession(path, 'discussion').then(done)
    // A window for one session reads that session, whatever is on screen elsewhere; else the project's own one.
    const own = target?.session && !target.fresh ? target.session : ''
    const read = (): void =>
      void (own && typeof window.atelier.discussionSession === 'function' ? window.atelier.discussionSession(path, own) : window.atelier.projectSession(path, 'discussion')).then(setD)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project?.path, target?.n])

  useEffect(() => onSession(d?.session || null), [d?.session])

  // The links it gives open in a browser window of the desktop.
  const openInside = (u: string): void => desktopSurface.current?.openUrl(u, target?.project)
  const { events: trail } = useTrail(d?.folder ?? '')

  // Turned into a mission, the discussion is its brain: the map it declares (mission_write) around it.
  const [mission, setMission] = useState<MissionView | null>(null)
  useEffect(() => {
    setMission(null)
    const session = d?.session
    if (!session) return
    const read = (): void => void window.atelier.mission.ofSession(session).then(setMission).catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [d?.session])
  // Two proposals of a mission's salon until one wins (components/mission/variant.tsx).
  const [variant, setVariant] = useMissionVariant()

  // The facts of the head: a discussion's branch, read where it works; a mission's diff, read from git every fifteen
  // seconds (langage.md: « les faits à côté des affirmations »).
  const where = useBranch(mission ? '' : project?.path ?? '')
  const diff = useBranchDiff(mission ? mission.folder || d?.cwd || '' : '')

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
        <ChatThread key={`${d.key}:${d.session}`} chatKey={d.key} project={project?.path ?? ''} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} title={title} seenKey={d.session} />
      ) : (
        <p className="p-4 text-body text-muted-foreground">{t('chat.starting')}</p>
      )}
    </div>
  )
  if (!project)
    return <div className="grid h-full place-items-center p-8 text-center text-body text-muted-foreground">{t('chat.noProject')}</div>

  // A mission's salon, in the version chosen: its own head, its conversation, its board and its panel.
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
      conversation: (marks: FeedMark[] = []) => (
        <div id="mission-conversation" className="relative h-full min-h-0">
          {d.alive ? (
            <ChatThread key={`${d.key}:${d.session}`} chatKey={d.key} project={project.path} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} title={mission.title || title} seenKey={d.session} marks={marks} />
          ) : (
            <p className="p-4 text-body text-muted-foreground">{t('chat.starting')}</p>
          )}
        </div>
      ),
    }
    return (
      <div className="relative flex h-full flex-col">
        {variant === 'a' ? <MissionPageA {...props} /> : <MissionSalonB {...props} />}
        {SHOW_SWITCHER && <VariantSwitcher value={variant} onChange={setVariant} />}
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col bg-surface-work">
      <ConversationHeader project={project.path} name={project.name} facts={[where]} />
      {failure && (
        <div className="flex min-h-8 shrink-0 items-center gap-2 border-b border-[var(--bureau-filet)] px-4 font-mono text-small text-[var(--bureau-ink-muted)]">
          <Dot state="danger" />
          <span className="min-w-0 truncate">{failure}</span>
        </div>
      )}
      <div className="relative min-h-0 flex-1">{conversation}</div>
    </div>
  )
}

/** The branch a folder is on, read once a minute; '' until known or when the folder has none. */
function useBranch(cwd: string): string {
  const [branch, setBranch] = useState('')
  useEffect(() => {
    setBranch('')
    if (!cwd || typeof window.atelier.mission?.where !== 'function') return
    let alive = true
    const read = (): void =>
      void window.atelier.mission
        .where(cwd)
        .then((w) => alive && setBranch(w?.branch ?? ''))
        .catch(() => undefined)
    read()
    const timer = setInterval(read, 60_000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [cwd])
  return branch
}

/** The count of a folder's diff against its base, committed and not, read from git every fifteen seconds. */
function useBranchDiff(cwd: string): { plus: number; minus: number } | null {
  const [diff, setDiff] = useState<{ plus: number; minus: number } | null>(null)
  useEffect(() => {
    setDiff(null)
    if (!cwd || typeof window.atelier.repoBranchDiff !== 'function') return
    let alive = true
    const read = (): void =>
      void window.atelier
        .repoBranchDiff(cwd)
        .then((d) => {
          if (!alive || !d) return
          const files = [...d.files, ...d.uncommitted]
          setDiff({ plus: files.reduce((n, f) => n + f.additions, 0), minus: files.reduce((n, f) => n + f.deletions, 0) })
        })
        .catch(() => undefined)
    read()
    const timer = setInterval(read, 15_000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [cwd])
  return diff
}
