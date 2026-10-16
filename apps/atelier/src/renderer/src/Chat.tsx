import { useEffect, useState } from 'react'
import { Check, ChevronDown, GitCompare, Globe, MessageSquare, PanelRight, Plus, X } from '@/components/design/icons'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Banner } from '@/components/design/banner'
import { StateIcon } from '@/components/design/state'
import Terminal from './Terminal'
import ChatThread from './ChatThread'
import Changes from './Changes'
import Browser from './Browser'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { cn } from 'cn'
import QuestionDialog from './QuestionDialog'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string; mode: 'chat' | 'terminal' }

/**
 * The discussion's side panel (Theo, 2026-10-16, after ChatGPT): no tabs over the conversation, which
 * takes the whole page; a button at the top right opens a panel beside it with its own tabs — what the
 * discussion changed in the project's folder, Jarvis's browser for the links it gives —, and closes it.
 */
type Side = 'changes' | 'browser'
const SIDES: Side[] = ['changes', 'browser']
type SidePanel = { open: boolean; tabs: Side[]; active: Side }
const SIDE_KEY = 'jarvis.chat.side'
function savedSide(): SidePanel {
  try {
    const x = JSON.parse(localStorage.getItem(SIDE_KEY) ?? 'null') as SidePanel | null
    if (x && Array.isArray(x.tabs) && x.tabs.every((v) => SIDES.includes(v)) && SIDES.includes(x.active)) return x
  } catch {
    /* private window: the default */
  }
  return { open: false, tabs: ['changes'], active: 'changes' }
}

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
  onProject,
  onNew,
  onSession,
}: {
  projects: Project[]
  target: DiscussionTarget | null
  onProject: (path: string) => void
  onNew: (path: string) => void
  /** the session on screen, for the rail */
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
    const read = (): void => void window.atelier.projectSession(path, 'discussion').then(setD)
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

  const [side, setSideRaw] = useState<SidePanel>(savedSide)
  const setSide = (f: (x: SidePanel) => SidePanel): void =>
    setSideRaw((x) => {
      const n = f(x)
      try {
        localStorage.setItem(SIDE_KEY, JSON.stringify(n))
      } catch {
        /* not kept */
      }
      return n
    })
  const showSide = (v: Side): void => setSide((x) => ({ open: true, tabs: x.tabs.includes(v) ? x.tabs : [...x.tabs, v], active: v }))
  const closeSide = (v: Side): void =>
    setSide((x) => {
      const tabs = x.tabs.filter((y) => y !== v)
      return tabs.length === 0 ? { open: false, tabs: [v], active: v } : { ...x, tabs, active: x.active === v ? tabs[0] : x.active }
    })
  // A link opened in Jarvis's browser: in the panel, beside the conversation, which stays in sight.
  const [browserUrl, setBrowserUrl] = useState('')
  const openInside = (u: string): void => {
    setBrowserUrl(u)
    showSide('browser')
  }
  // A page the discussion shows (screen_open, preview): in its browser, beside it.
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if (r.what === 'url' && r.url && (!r.session || r.session === d?.session)) openInside(r.url)
      }),
    [d?.session],
  )
  // ⌘\ opens or closes the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault()
        setSide((x) => ({ ...x, open: !x.open }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [waiting, setWaiting] = useState(0)
  const cwd = d?.cwd ?? ''
  useEffect(() => {
    setWaiting(0)
    if (!cwd) return
    const read = (): void =>
      void window.atelier.repoBranchDiff(cwd).then((r) => setWaiting(r ? r.commits.length + r.uncommitted.length : 0))
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [cwd])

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
    const text = a.questions.map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`).join('\n\n')
    void window.atelier.replyAsk(folder, a.qid, text)
    setAsks((x) => x.filter((y) => y.qid !== a.qid))
  }

  const conversation = (
    <div className="h-full min-h-0 bg-surface-panneau">
      {d?.alive && d.mode === 'chat' ? (
        <ChatThread
          key={`${d.key}:${d.session}`}
          chatKey={d.key}
          project={project?.path ?? ''}
          cwd={d.cwd}
          folder={d.folder}
          ask={pendingAsk ?? null}
          onOpenInside={openInside}
          scene
        />
      ) : d?.alive ? (
        <Terminal key={`${d.key}:${d.session}`} id={d.key} cwd={d.cwd} slug={project?.name ?? ''} type="feature" active session={d.session} onOpenInside={openInside} />
      ) : (
        <p className="p-4 text-ui text-muted-foreground">{t('chat.starting')}</p>
      )}
    </div>
  )
  const sideName = (v: Side): string => (v === 'browser' ? t('ticketCapture.tools.browser') : t('layout.documents.changes'))
  const SideIcon = (v: Side): typeof Globe => (v === 'browser' ? Globe : GitCompare)

  if (!project)
    return <div className="grid h-full place-items-center p-8 text-center text-ui text-muted-foreground">{t('chat.noProject')}</div>

  return (
    <div className="flex h-full flex-col bg-surface-travail">
      {/* The object header (langage.md): what this is on the left, the gesture of the moment on the right. */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-ui" title={t('chat.switchProject')}>
              <ProjectIcon project={project.path} name={project.name} size={16} />
              <span className="max-w-[200px] truncate font-medium">{project.name}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[220px]">
            {projects.map((p) => (
              <DropdownMenuItem key={p.path} onSelect={() => onProject(p.path)} className="gap-2 text-ui">
                <ProjectIcon project={p.path} name={p.name} size={16} />
                <span className="flex-1 truncate">{p.name}</span>
                {p.path === project.path && <Check className="size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="text-trait">/</span>
        <span className="min-w-0 truncate text-page font-medium">{title || t('chat.untitled')}</span>
        <span className="flex-1" />
        {d?.alive && d.mode === 'terminal' && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.discussionMode(project.path, 'chat')}>
            <MessageSquare className="size-3.5" />
            {t('chatView.toChat')}
          </Button>
        )}
        <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => onNew(project.path)}>
          <Plus className="size-3.5" />
          {t('discussions.new')}
        </Button>
        {/* The side panel's button, with what waits in the folder: it shows without opening it. */}
        <Button
          variant="ghost"
          size="sm"
          className={cn('h-7 gap-1.5 px-2 text-muted-foreground', side.open && 'bg-accent text-foreground')}
          title={`${side.open ? t('chat.side.close') : t('chat.side.open')} (⌘\\)`}
          aria-pressed={side.open}
          onClick={() => setSide((x) => ({ ...x, open: !x.open }))}
        >
          <PanelRight className="size-4" />
          {waiting > 0 && <span className="font-mono text-note">{waiting}</span>}
        </Button>
      </div>
      {pendingAsk && d?.mode === 'terminal' && (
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
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel id="conversation" defaultSize={side.open ? '60' : '100'} minSize="30" className="min-h-0 min-w-0 overflow-hidden">
          {conversation}
        </ResizablePanel>
        {side.open && (
          <>
            <ResizableHandle />
            <ResizablePanel id="panneau" defaultSize="40" minSize="20" className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-surface-panneau">
              {/* Its own tabs: one per view, each closable; « + » opens one that isn't. */}
              <div className="flex h-10 shrink-0 items-center gap-1 border-b px-2">
                {side.tabs.map((v) => {
                  const Icon = SideIcon(v)
                  return (
                    <div
                      key={v}
                      className={cn(
                        'group flex h-7 items-center gap-1.5 rounded-md border pr-1 pl-2.5 text-ui',
                        side.active === v ? 'border-foreground/15 bg-foreground/[0.05] text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <button type="button" className="flex items-center gap-1.5" onClick={() => showSide(v)}>
                        <Icon className="size-3.5" />
                        {sideName(v)}
                        {v === 'changes' && waiting > 0 && <span className="font-mono text-note text-muted-foreground">{waiting}</span>}
                      </button>
                      <Button variant="ghost" size="icon-xs" className="size-5 opacity-0 group-hover:opacity-100" aria-label={t('ticketCapture.close')} onClick={() => closeSide(v)}>
                        <X className="size-3" />
                      </Button>
                    </div>
                  )
                })}
                {side.tabs.length < SIDES.length && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={t('chat.side.add')} title={t('chat.side.add')}>
                        <Plus className="size-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {SIDES.filter((v) => !side.tabs.includes(v)).map((v) => {
                        const Icon = SideIcon(v)
                        return (
                          <DropdownMenuItem key={v} onSelect={() => showSide(v)} className="gap-2 text-ui">
                            <Icon className="size-3.5" />
                            {sideName(v)}
                          </DropdownMenuItem>
                        )
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <span className="flex-1" />
                <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={t('chat.side.close')} title={`${t('chat.side.close')} (⌘\\)`} onClick={() => setSide((x) => ({ ...x, open: false }))}>
                  <X className="size-3.5" />
                </Button>
              </div>
              {/* The browser stays mounted while its tab is open: its page isn't reloaded at each switch. */}
              <div className="relative min-h-0 flex-1">
                {side.tabs.includes('browser') && (
                  <div className={cn('absolute inset-0', side.active !== 'browser' && 'invisible')}>
                    <Browser url={browserUrl} ticket={`discussion-${project.slug}`} />
                  </div>
                )}
                {side.active === 'changes' && cwd && (
                  <div className="absolute inset-0 overflow-y-auto">
                    <Changes cwd={cwd} />
                  </div>
                )}
              </div>
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>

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
