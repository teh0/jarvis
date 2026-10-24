import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ArrowLeft, LayoutGrid, MessageSquare, SquareTerminal } from '@/components/design/icons'
import type { Ask, MissionView } from '../../shared/entities'
import { formatReply } from '../../shared/reply'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/design/banner'
import { StateIcon } from '@/components/design/state'
import Terminal from './Terminal'
import ChatThread from './ChatThread'
import { ToolAddInHeader, useToolChanges, useTools } from './Tools'
import { desktopSurface } from '@/components/bureau/windows'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useGroupRef } from 'react-resizable-panels'
import { MissionBar, MissionDashboard, TicketPeek, type Ctx } from './MissionDashboard'
import type { TrailEvent } from '../../shared/trail'
import { claimTickets } from './ticketClaims'
import { useChat } from './useChat'
import { useShadeOn } from './Shade'
import QuestionDialog from './QuestionDialog'
import { useTrail } from './LiveTrail'
import { JarvisBand, MissionBand, type Activity } from '@/components/bureau/missionBand'
import { MissionExplorer, type Place } from './MissionExplorer'
import { Og } from '@/components/bureau/og'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string; mode: 'chat' | 'terminal' }

/** What the page shows: a project's current discussion, a past one, or a fresh one. `n` makes a repeat count. */
export type DiscussionTarget = { project: string; session: string | null; fresh: boolean; n: number }

/**
 * The first page (« Lancer une discussion »): a project's Claude Code terminal,
 * under the object header the other pages use. The history lives in the rail
 * (Discussions.tsx). The discussion session reads the code, turns an idea into
 * a ticket when asked, opens the setup when the foundation is the subject.
 */
/**
 * The « nouvelle discussion » already started, by its request's number: coming back to the page
 * mounts the screen again with the same request, which must resume the discussion, not start
 * another (Theo, 2026-10-15: « quand je change de page, ça coupe la conv »).
 */
let freshStarted = -1

export default function Chat({
  projects,
  target,
  onSession,
  onMissions,
  framed = false,
}: {
  projects: Project[]
  target: DiscussionTarget | null
  /** the session on screen, for the rail */
  onSession: (session: string | null) => void
  /** back to the project's missions, from a mission's page */
  onMissions?: () => void
  /** in a desktop window (langage.md, « Le bureau »): its title bar names it, so no back arrow nor title here */
  framed?: boolean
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

  // Beside the conversation, in the tool area (Tools.tsx): what it changed in the project's folder;
  // the links it gives open in Jarvis's browser there.
  const tools = useTools()
  // The scene's terrain is the frame's: the page is see-through over it.
  const shaded = useShadeOn()
  const openInside = (u: string): void => (desktopSurface.current ? desktopSurface.current.openUrl(u, target?.project) : tools.openUrl(u))
  const cwd = d?.cwd ?? ''
  // The first change it makes to the project opens Modifs beside it, its diff in sight (Theo, 2026-10-21:
  // « si elle commence à faire un changement, ça devrait ouvrir un onglet git diff »). Once per discussion:
  // closed afterwards, it stays closed. In a desktop window, the changes are the mission explorer's: no tool area.
  const { events: trail, since } = useTrail(d?.folder ?? '')
  const opened = useRef(new Set<string>())
  useEffect(() => {
    const session = d?.session
    if (framed || !session || !cwd || opened.current.has(session)) return
    if (trail.some((e) => e.kind === 'edit' && e.session === session && e.at >= since && e.file.startsWith(`${cwd}/`))) {
      opened.current.add(session)
      tools.reveal('changes')
    }
  }, [trail.length, d?.session, cwd])

  // Turned into a mission, the discussion is its brain: the map it declares (mission_write) beside it,
  // in the tool area, opened once the first time it appears.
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
    // In a desktop window, the pane beside the conversation takes its share; elsewhere, the dashboard.
    const share = framed ? 70 : 72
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
  // A mission's page is its dashboard; its conversation goes beside it, smaller and free (Theo, 2026-10-22).

  // In a desktop window, the mission's side is an explorer (MissionExplorer): one view at a time, its history to go
  // back and forth (Theo, 2026-10-23: « je n'aime pas les multi-fenêtres qui s'emboîtent »).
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
  // A ticket opens in the explorer on the desktop; elsewhere, slid over the page.
  const openTicketHere = (id: string): void => (framed ? go({ kind: 'ticket', id, tab: 'ticket' }) : setOpenTicket(id))
  // An agent asked for from the conversation: the feed, following it.
  const showFeed = (): void => go({ kind: 'view', view: 'feed' })

  // Its note in the tool area, beside Modifs (Theo, 2026-10-22: « la note de mission dans le rail de droite »),
  // brought to the front once per visit.
  // A ticket opened from the board: beside, in the side panel, the board still in sight (Theo, 2026-10-22:
  // « un pane à droite comme sur Notion »).
  const [openTicket, setOpenTicket] = useState<string | null>(null)
  // A ticket of this mission named anywhere — a « LAR-4 » in the conversation, its preview, the terminal — opens
  // here, in its window, not on the old ticket page (Theo, 2026-10-22): the page claims it (ticketClaims.ts). In a
  // desktop window, in its explorer.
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
  // The bottom panel, shown or hidden, remembered across missions; an agent asked for shows it.
  const [bottomOpen, setBottomOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('atelier.missionBottomOpen') !== '0'
    } catch {
      return true
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('atelier.missionBottomOpen', bottomOpen ? '1' : '0')
    } catch {
      /* not remembered */
    }
  }, [bottomOpen])
  useEffect(() => {
    if (agentFocus) setBottomOpen(true)
  }, [agentFocus?.n])
  useEffect(() => setOpenTicket(null), [mission?.id])
  const openedTicket = mission?.tickets.find((x) => x.id === openTicket) ?? null
  // Modifs reads where the work happens: the mission's own folder once made, else the discussion's.
  const workDir = mission?.folder || cwd
  useToolChanges(workDir ? { cwd: workDir } : null)


  // Its questions arrive through its folder, as cards.
  const [asks, setAsks] = useState<Ask[]>([])
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  const folder = d?.folder ?? ''
  useEffect(() => {
    if (!folder) return
    void window.atelier.openDraft(folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === folder) setAsks(x.asks)
    })
  }, [folder])
  const pendingAsk = asks[0]
  const reply = (a: Ask, r: Record<number, string>): void => {
    const text = formatReply(a.questions, r)
    void window.atelier.replyAsk(folder, a.qid, text)
    setAsks((x) => x.filter((y) => y.qid !== a.qid))
  }

  const conversation = (
    <div className={cn('h-full min-h-0', !shaded && 'bg-surface-panneau')}>
      {/* A desktop window always shows the conversation: the terminal's switch belongs to the old header. */}
      {d?.alive && (d.mode === 'chat' || framed) ? (
        <ChatThread
          key={`${d.key}:${d.session}`}
          chatKey={d.key}
          project={project?.path ?? ''}
          cwd={d.cwd}
          folder={d.folder}
          ask={pendingAsk ?? null}
          onOpenInside={openInside}
          scene={!framed}
        />
      ) : d?.alive ? (
        <Terminal key={`${d.key}:${d.session}`} id={d.key} cwd={d.cwd} slug={project?.name ?? ''} type="feature" active session={d.session} onOpenInside={openInside} />
      ) : (
        <p className="p-4 text-ui text-muted-foreground">{t('chat.starting')}</p>
      )}
    </div>
  )
  if (!project)
    return <div className="grid h-full place-items-center p-8 text-center text-ui text-muted-foreground">{t('chat.noProject')}</div>

  return (
    <div className={cn('flex h-full flex-col', !shaded && 'bg-surface-travail')}>
      {/* In a desktop window, a mission's top is Messenger's scene (MissionBand); elsewhere, the object header. */}
      {framed && mission && d && (
        <div className="@container">
          <MissionBand mission={mission} projectName={project.name} project={project.path} asking={!!pendingAsk} />
        </div>
      )}
      {framed && !mission && (
        <JarvisBand
          message={title || t('chatView.scene.greeting', { project: project.name })}
          busy={false}
          onMakeMission={title && d?.alive ? () => void window.atelier.chat.send(d.key, t('mission.makeIt')) : undefined}
        />
      )}
      {/* The object header (langage.md): what this is on the left, the gesture of the moment on the right. */}
      <div className={cn('flex h-11 shrink-0 items-center gap-2 border-b pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]', framed && 'hidden')}>
        {/* Only its name (Theo, 2026-10-20: « que le nom de la conversation ») — the project is the rail's,
            a new discussion the rail's « + ». */}
        {/* A mission's page: back to the missions' grid (Theo, 2026-10-22: « une flèche pour la quitter »). */}
        {mission && onMissions && !framed && (
          <Button variant="ghost" size="icon-xs" className="shrink-0 text-muted-foreground hover:text-foreground" title={t('mission.back')} aria-label={t('mission.back')} onClick={onMissions}>
            <ArrowLeft className="size-4" />
          </Button>
        )}
        {!framed && <span className="min-w-0 truncate px-1 text-page font-medium">{mission?.title || title || t('chat.untitled')}</span>}
        {mission && d && <MissionBar mission={mission} cwd={mission.folder || d.cwd} />}
        <span className="flex-1" />
        {mission && d && (
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={bottomOpen}
            className={cn('h-7 gap-1.5 text-ui', bottomOpen ? 'bg-[var(--bureau-selection)] text-foreground' : 'text-muted-foreground')}
            title={t('mission.bottomToggle')}
            onClick={() => setBottomOpen((o) => !o)}
          >
            <SquareTerminal className="size-3.5" />
            {t('mission.feed')}
          </Button>
        )}
        {/* The gesture always at hand (Theo, 2026-10-22): the discussion becomes a mission — your words, sent to
            it, as if typed; its brain takes it from there (jarvis:mission). */}
        {!mission && title && d?.alive && d.mode === 'chat' && (
          <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.chat.send(d.key, t('mission.makeIt'))}>
            <LayoutGrid className="size-3.5" />
            {t('mission.makeItButton')}
          </Button>
        )}
        {d?.alive && d.mode === 'terminal' && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.discussionMode(project.path, 'chat')}>
            <MessageSquare className="size-3.5" />
            {t('chatView.toChat')}
          </Button>
        )}
        <ToolAddInHeader />
      </div>
      {pendingAsk && d?.mode === 'terminal' && !framed && (
        <Banner
          title={t('discussion.waitingBanner')}
          detail={pendingAsk.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => setOpenAsk({ qid: pendingAsk.qid, i: 0 })}>
              {t('discussion.answer')}
            </Button>
          }
        />
      )}
      {failure && (
        <div className="flex min-h-10 shrink-0 items-center gap-2.5 border-b px-4 py-2 text-ui">
          <StateIcon state="error" />
          <span className="text-muted-foreground">{failure}</span>
        </div>
      )}
      {/* The conversation, and beside it what I do (Theo, 2026-10-20: « sur chaque conversation, voir le
          terminal de la discussion et les fichiers modifiés en live »): nothing else. */}
      {mission && d && pendingAsk && d.mode === 'chat' && !framed && (
        <Banner
          title={t('discussion.waitingBanner')}
          detail={pendingAsk.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => document.getElementById('mission-conversation')?.querySelector('textarea')?.focus()}>
              {t('discussion.answer')}
            </Button>
          }
        />
      )}
      <div className="relative min-h-0 flex-1">
        {framed && mission && d ? (
          // A desktop window is Messenger's conversation window (Theo, 2026-10-23: « n'hésite pas à partir sur qqch de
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
        ) : mission && d ? (
          // The conversation down the left, its whole height (Theo, 2026-10-22: « tout à gauche en longueur », then
          // « le rail du chat en full height, le terminal après le rail »); on the right, the dashboard, and under it the
          // feed and the files written — as an IDE's terminal, under the work only. The splits set by hand.
          <ResizablePanelGroup groupRef={missionGroup} orientation="horizontal" className="h-full">
            <ResizablePanel id="conversation" defaultSize={born ? '100' : '28'} minSize={born ? '0' : '28'} className="min-h-0 overflow-hidden">
              {/* Over Jarvis's living terrain, as the home and the discussion (Theo, 2026-10-22: « le pattern de
                  cellules vivantes derrière, l'UI transparente comme sur la home ») — the bodies see-through, the
                  bars dark glass above them so the titles stay sharp. */}
              <div id="mission-conversation" className="flex h-full min-h-0 flex-col border-r border-[#c3d8ee]">
                <span className="flex h-9 shrink-0 items-center bg-surface-panneau px-4 text-ui font-medium text-foreground/85 shadow-[inset_0_-1px_0_var(--border)]">{t('mission.conversation')}</span>
                {/* Its own frame: what the conversation pins to its top (« Ta demande ») stays under the bar. */}
                <div className="relative min-h-0 flex-1 overflow-hidden bg-surface-travail">
                <ChatThread key={`${d.key}:${d.session}:left`} chatKey={d.key} project={project.path} cwd={d.cwd} folder={d.folder} ask={pendingAsk ?? null} onOpenInside={openInside} onShowAgent={(id) => setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))} />
                </div>
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="work" defaultSize={born ? '0' : '72'} minSize={born ? '0' : '35'} className="min-h-0 overflow-hidden">
              {/* While the room is made, the page keeps its own width and comes in, rather than being squeezed. */}
              <div className={cn('h-full', born && 'mission-arrive min-w-[960px]')}>
              <ResizablePanelGroup key={bottomOpen ? 'with-bottom' : 'alone'} orientation="vertical" className="h-full">
                <ResizablePanel defaultSize={bottomOpen ? '68' : '100'} minSize="30" className="min-h-0 overflow-hidden">
                  <MissionMain mission={mission} chatKey={d.key} project={project.path} asking={!!pendingAsk} opened={openTicket} onOpenTicket={setOpenTicket} agentFocus={agentFocus} events={trail} ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (setOpenTicket(null), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }} />
                </ResizablePanel>
                {bottomOpen && (
                  <>
                    <ResizableHandle />
                    <ResizablePanel defaultSize="32" minSize="12" className="min-h-0 overflow-hidden border-t border-[#c3d8ee]">
                      <MissionMain area="bottom" mission={mission} chatKey={d.key} project={project.path} asking={!!pendingAsk} opened={openTicket} onOpenTicket={setOpenTicket} agentFocus={agentFocus} events={trail} ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (setOpenTicket(null), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }} />
                    </ResizablePanel>
                  </>
                )}
              </ResizablePanelGroup>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          conversation
        )}
      </div>

      {mission && d && !framed && (
        <TicketPeek mission={mission} ticketId={openedTicket?.id ?? null} onClose={() => setOpenTicket(null)} ctx={{ chatKey: d.key, project: project.path, projectName: project.name, cwd: mission.folder || d.cwd, openInside, showAgent: (id) => (setOpenTicket(null), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))), say: (text) => void window.atelier.chat.send(d.key, text) }} />
      )}

      {openAsk &&
        (() => {
          const a = asks.find((x) => x.qid === openAsk.qid)
          const q = a?.questions[openAsk.i]
          if (!a || !q) return null
          return (
            <QuestionDialog
              key={`${a.qid}:${openAsk.i}`}
              q={q}
              position={openAsk.i + 1}
              total={a.questions.length}
              answer={answers[a.qid]?.[openAsk.i] ?? ''}
              onAnswer={(r) => {
                const soFar = { ...(answers[a.qid] ?? {}), [openAsk.i]: r }
                setAnswers((x) => ({ ...x, [a.qid]: soFar }))
                const next = a.questions.findIndex((_, i) => !soFar[i])
                if (next >= 0) setTimeout(() => setOpenAsk({ qid: a.qid, i: next }), 0)
                else {
                  setOpenAsk(null)
                  reply(a, soFar)
                }
              }}
              onClose={() => setOpenAsk(null)}
            />
          )
        })()}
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
