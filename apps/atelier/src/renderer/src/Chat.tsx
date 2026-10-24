import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Ask, MissionView } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import ChatThread from './ChatThread'
import { desktopSurface } from '@/components/bureau/windows'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useGroupRef } from 'react-resizable-panels'
import { MissionDashboard, type Ctx } from './MissionDashboard'
import type { TrailEvent } from '../../shared/trail'
import { claimTickets } from './ticketClaims'
import { useChat } from './useChat'
import { useTrail } from './LiveTrail'
import { JarvisBand, MissionBand, type Activity } from '@/components/bureau/missionBand'
import { MissionExplorer, type Place } from './MissionExplorer'
import { Og } from '@/components/bureau/og'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string; mode: 'chat' | 'terminal' }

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
}: {
  projects: Project[]
  target: DiscussionTarget | null
  /** the session on screen, for the window's name */
  onSession: (session: string | null) => void
}): React.JSX.Element {
  const project = projects.find((p) => p.path === target?.project) ?? projects[0] ?? null
  const [d, setD] = useState<SessionState | null>(null)
  const [failure, setFailure] = useState('')
  const [title, setTitle] = useState('')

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
  // Its title, Claude Code's own, once it has one.
  useEffect(() => {
    if (!d?.session || typeof window.atelier.discussions !== 'function') return setTitle('')
    const read = (): void => void window.atelier.discussions().then((l) => setTitle(l.find((x) => x.session === d.session)?.title ?? ''))
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [d?.session])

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
    <div className="h-full min-h-0 bg-surface-panneau">
      {d?.alive ? (
        <ChatThread key={`${d.key}:${d.session}`} chatKey={d.key} project={project?.path ?? ''} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} />
      ) : (
        <p className="p-4 text-ui text-muted-foreground">{t('chat.starting')}</p>
      )}
    </div>
  )
  if (!project)
    return <div className="grid h-full place-items-center p-8 text-center text-ui text-muted-foreground">{t('chat.noProject')}</div>

  return (
    <div className="flex h-full flex-col bg-surface-travail">
      {/* A mission's top is Messenger's scene (MissionBand); a discussion's, Jarvis's. */}
      {mission && d && (
        <div className="@container">
          <MissionBand mission={mission} projectName={project.name} project={project.path} asking={!!pendingAsk} />
        </div>
      )}
      {!mission && (
        <JarvisBand
          message={title || t('chatView.scene.greeting', { project: project.name })}
          busy={false}
          onMakeMission={title && d?.alive ? () => void window.atelier.chat.send(d.key, t('mission.makeIt')) : undefined}
        />
      )}
      {failure && (
        <div className="flex min-h-10 shrink-0 items-center gap-2.5 border-b px-4 py-2 text-ui">
          <StateIcon state="error" />
          <span className="text-muted-foreground">{failure}</span>
        </div>
      )}
      <div className="relative min-h-0 flex-1">
        {mission && d ? (
          // A mission's window is Messenger's conversation window (Theo, 2026-10-23: « n'hésite pas à partir sur qqch de
          // complètement différent pour la page d'une mission »): the conversation first, wide; beside it, the activity
          // chosen in the toolbar — the tickets, the releases, the note, the feed, the files —, or nothing.
          <ResizablePanelGroup groupRef={missionGroup} orientation="horizontal" className="h-full">
            <ResizablePanel id="conversation" defaultSize={born ? '100' : '30'} minSize={born ? '0' : '30'} className="min-h-0 overflow-hidden">
              <div id="mission-conversation" className="relative flex h-full min-h-0 flex-col overflow-hidden bg-surface-travail">
                <ConversationHeader chatKey={d.key} project={project.path} asking={!!pendingAsk} />
                <div className="relative min-h-0 flex-1">
                <ChatThread key={`${d.key}:${d.session}:left`} chatKey={d.key} project={project.path} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} onShowAgent={(id) => (showFeed(), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 })))} />
                </div>
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="work" defaultSize={born ? '0' : '70'} minSize={born ? '0' : '28'} className="min-h-0 overflow-hidden">
              <div className={cn('bureau-volet h-full min-h-0', born && 'mission-arrive')}>
                <MissionExplorer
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
                    <MissionMain only={a} area={a === 'feed' || a === 'files' ? 'bottom' : 'centre'} mission={mission} chatKey={d.key} project={project.path} asking={!!pendingAsk} opened={place.kind === 'ticket' ? place.id : null} onOpenTicket={openTicketHere} agentFocus={agentFocus} events={trail} ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (showFeed(), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }} />
                  )}
                />
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          conversation
        )}
      </div>

    </div>
  )
}


/** The mission's dashboard, with whether its brain's turn runs right now (its conversation's state). */
function MissionMain({
  mission,
  chatKey,
  project,
  ctx,
  asking,
  opened,
  onOpenTicket,
  agentFocus,
  events,
  area = 'centre',
  only,
}: {
  mission: MissionView
  chatKey: string
  project: string
  ctx: Ctx
  asking: boolean
  opened: string | null
  onOpenTicket: (id: string) => void
  agentFocus: { id: string; n: number } | null
  events: TrailEvent[]
  area?: 'centre' | 'bottom'
  only?: Activity
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const working = s.busy || s.items.some((x) => x.kind === 'tools' && x.calls.some((c) => c.status === 'running'))
  return <MissionDashboard mission={mission} working={working} asking={asking} ctx={ctx} opened={opened} onOpenTicket={onOpenTicket} agentFocus={agentFocus} events={events} area={area} only={only} />
}

/**
 * The conversation's head in a mission's window (docs/design/recherche-hierarchie-mission.md: « aucune zone sans nom »):
 * what it is, what it's for, and how the brain is — writing, waiting on you, free —, as high as the explorer's address
 * and tabs across, so both columns start on one line.
 */
function ConversationHeader({ chatKey, project, asking }: { chatKey: string; project: string; asking: boolean }): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const busy = s.busy || s.items.some((x) => x.kind === 'tools' && x.calls.some((c) => c.status === 'running'))
  const state = asking ? 'asks' : busy ? 'busy' : 'free'
  return (
    <header className="bureau-outils flex h-[72px] shrink-0 items-center gap-3 border-b border-[#9fbbd9] px-3">
      <Og name="balloons" size={24} />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-[13.5px] font-semibold text-[var(--bureau-encre)]">{t('mission.talk.title')}</b>
        <span className="truncate text-[12px] text-[var(--bureau-encre-douce)]">{t('mission.talk.lead')}</span>
      </span>
      <span
        className={cn(
          'flex shrink-0 items-center gap-1.5 text-[12px]',
          state === 'asks' ? 'font-semibold text-[var(--bureau-attention)]' : state === 'busy' ? 'text-[var(--bureau-actif)]' : 'text-[var(--bureau-encre-pale)]',
        )}
      >
        <i className={cn('size-2 rounded-full', state === 'asks' ? 'bg-[var(--bureau-attention)]' : state === 'busy' ? 'animate-pulse bg-[var(--bureau-disponible)]' : 'bg-[var(--bureau-termine)]')} />
        {t(`mission.talk.state.${state}` as Parameters<typeof t>[0])}
      </span>
    </header>
  )
}
