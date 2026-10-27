import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Ask, MissionView } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Dot } from './ChatThread'
import ChatThread, { ConversationHeader } from './ChatThread'
import { desktopSurface } from '@/components/bureau/windows'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useGroupRef } from 'react-resizable-panels'
import { MissionDashboard } from './MissionDashboard'
import { claimTickets } from './ticketClaims'
import { useTrail } from './LiveTrail'
import { MissionHeader } from '@/components/bureau/missionHeader'
import { MissionExplorer, type Place } from './MissionExplorer'
import { TextTabs } from '@/components/bureau/textTabs'
import { Chat as ChatIcon, Notebook } from '@/components/design/icons'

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

  // Turned into a mission, the discussion is its brain: the map it declares (mission_write) beside it.
  const [mission, setMission] = useState<MissionView | null>(null)
  // The discussion becoming its mission, seen live (Theo, 2026-10-23: « bosser la transition entre la discussion et
  // la page de mission »): the conversation, read as a discussion a moment ago, makes room and the mission's page
  // comes in beside it. Only when it happens on screen — a mission opened later just shows.
  const [born, setBorn] = useState(false)
  useEffect(() => {
    setMission(null)
    setBorn(false)
    const session = d?.session
    if (!session) return
    // Born on screen: the first time this page sees it, it was made a few seconds ago — often within the
    // discussion's very first turn, before the page ever showed it as a plain discussion.
    let seen = false
    const read = (): void =>
      void window.atelier.mission
        .ofSession(session)
        .then((m) => {
          if (m && !seen) {
            seen = true
            const fresh = Date.now() - Date.parse(m.created_at) < 45_000
            if (fresh && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setBorn(true)
          }
          setMission(m)
        })
        .catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [d?.session])
  // The room made: the conversation goes from the whole width to its place, the page's other panels from nothing to
  // theirs, eased, then the panels get their limits back.
  const missionGroup = useGroupRef()
  // The note takes its own pane at the right only when the window is wide enough for three (as on 2026-10-22, a
  // full screen); narrower, it is a tab of the explorer again.
  const body = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const el = body.current
    if (!el) return
    const observer = new ResizeObserver(() => setWide(el.clientWidth >= 1200))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!born) return
    let frame = 0
    const start = performance.now()
    const ease = (x: number): number => 1 - Math.pow(1 - x, 3)
    // The explorer beside the conversation takes its share.
    const share = 70
    const step = (now: number): void => {
      const k = ease(Math.min(1, Math.max(0, now - start) / 620))
      try {
        missionGroup.current?.setLayout({ conversation: 100 - share * k, work: share * k })
      } catch {
        /* the pane closed meanwhile */
      }
      if (k < 1) frame = requestAnimationFrame(step)
      else setTimeout(() => setBorn(false), 120)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [born, missionGroup])
  // The mission's side is an explorer (MissionExplorer): one view at a time, its history to go back and forth (Theo, 2026-10-23: « je n'aime pas les multi-fenêtres qui s'emboîtent »).
  const [history, setHistory] = useState<{ stack: Place[]; i: number }>({ stack: [{ kind: 'home' }], i: 0 })
  useEffect(() => setHistory({ stack: [{ kind: 'home' }], i: 0 }), [mission?.id])
  const place = history.stack[history.i] ?? { kind: 'home' as const }
  const go = (p: Place): void =>
    setHistory((h) => {
      const here = h.stack[h.i]
      // A tab changed on the same ticket replaces its place rather than piling up.
      if (here?.kind === 'ticket' && p.kind === 'ticket' && here.id === p.id) return { stack: [...h.stack.slice(0, h.i), p], i: h.i }
      return { stack: [...h.stack.slice(0, h.i + 1), p], i: h.i + 1 }
    })
  const back = (): void => setHistory((h) => ({ ...h, i: Math.max(0, h.i - 1) }))
  const forward = (): void => setHistory((h) => ({ ...h, i: Math.min(h.stack.length - 1, h.i + 1) }))
  const openTicketHere = (id: string): void => go({ kind: 'ticket', id, tab: 'ticket' })
  // An agent asked for from the conversation: the feed, following it.
  const showFeed = (): void => go({ kind: 'view', view: 'feed' })

  // A ticket of this mission named anywhere — a « LAR-4 » in the conversation, its preview, the terminal — opens
  // here, in its explorer (Theo, 2026-10-22): the window claims it (ticketClaims.ts).
  const missionTickets = useRef<Set<string>>(new Set())
  missionTickets.current = new Set(mission?.tickets.map((x) => x.id) ?? [])
  useEffect(
    () =>
      claimTickets((id) => {
        if (!missionTickets.current.has(id)) return false
        openTicketHere(id)
        return true
      }),
    [],
  )
  // An agent's line in the conversation opens it « En direct »: which one, and a count so the same one opens again.
  const [agentFocus, setAgentFocus] = useState<{ id: string; n: number } | null>(null)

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

  return (
    <div className="flex h-full flex-col bg-surface-work">
      {/* The window's head (langage.md, « Jarvis OS »): the identity row — the project's square, its name, « › » and
          the thing — ; a discussion adds its branch on the line, a mission its state in one word, its goal, its
          progress and its facts — said here, once; the title bar carries the title. */}
      {mission && d ? (
        <MissionHeader
          mission={mission}
          projectName={project.name}
          asking={!!pendingAsk}
          diff={diff}
          onStopAll={d.alive ? () => void window.atelier.chat.halt(d.key) : undefined}
          onShowReleases={() => go({ kind: 'view', view: 'releases' })}
        />
      ) : (
        <ConversationHeader project={project.path} name={project.name} facts={[where]} />
      )}
      {failure && (
        <div className="flex min-h-8 shrink-0 items-center gap-2 border-b border-[var(--bureau-filet)] px-4 font-mono text-small text-[var(--bureau-ink-muted)]">
          <Dot state="danger" />
          <span className="min-w-0 truncate">{failure}</span>
        </div>
      )}
      <div ref={body} className="relative min-h-0 flex-1">
        {mission && d ? (
          // A mission's window is Messenger's conversation window (Theo, 2026-10-23: « n'hésite pas à partir sur qqch de
          // complètement différent pour la page d'une mission »): the conversation first, wide; beside it, the activity
          // chosen in the toolbar — the tickets, the releases, the note, the feed, the files —, or nothing.
          <ResizablePanelGroup groupRef={missionGroup} orientation="horizontal" className="h-full">
            <ResizablePanel id="conversation" defaultSize={born ? '100' : '28'} minSize={born ? '0' : '340px'} className="min-h-0 overflow-hidden">
              <div id="mission-conversation" className="relative flex h-full min-h-0 flex-col overflow-hidden">
                {/* Each pane under its titled tab, as on 2026-10-22: « Conversation », « Tickets », « Note de mission ». */}
                {!born && <TextTabs tabs={[{ id: 'conversation', name: t('mission.talk.title'), icon: ChatIcon }]} current="conversation" label={t('mission.talk.title')} />}
                <div className="relative min-h-0 flex-1">
                <ChatThread key={`${d.key}:${d.session}:left`} chatKey={d.key} project={project.path} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} title={mission.title || title} seenKey={d.session} />
                </div>
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="work" defaultSize={born ? '0' : '50'} minSize={born ? '0' : '260px'} className="min-h-0 overflow-hidden">
              <div className={cn('bureau-volet h-full min-h-0', born && 'mission-arrive')}>
                <MissionExplorer
                  notePane={wide}
                  mission={mission}
                  events={trail}
                  ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (showFeed(), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }}
                  place={place}
                  go={go}
                  back={back}
                  forward={forward}
                  canBack={history.i > 0}
                  canForward={history.i < history.stack.length - 1}
                  view={(a) => (
                    <MissionDashboard view={a} mission={mission} asking={!!pendingAsk} agentFocus={agentFocus} events={trail} ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (showFeed(), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }} />
                  )}
                />
              </div>
            </ResizablePanel>
            {!born && wide && (
              <>
                <ResizableHandle />
                <ResizablePanel id="note" defaultSize="22" minSize="240px" className="min-h-0 overflow-hidden">
                  <div className="flex h-full min-h-0 flex-col overflow-hidden">
                    <TextTabs tabs={[{ id: 'note', name: t('bureau.tab.note'), icon: Notebook }]} current="note" label={t('bureau.tab.note')} />
                    <div className="min-h-0 flex-1 overflow-hidden">
                      <MissionDashboard view="note" mission={mission} asking={!!pendingAsk} agentFocus={agentFocus} events={trail} ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (showFeed(), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }} />
                    </div>
                  </div>
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        ) : (
          conversation
        )}
      </div>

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
