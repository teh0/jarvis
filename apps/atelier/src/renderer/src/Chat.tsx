import { useEffect, useState } from 'react'
import { ArrowLeftRight, Check, ChevronDown, Columns2, GitCompare, Globe, MessageSquare, Plus, Square, SquareTerminal, X } from '@/components/design/icons'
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
import { TabPane, type MenuEntry, type ViewDef } from './Dock'
import {
  activatePane,
  closable,
  closeView,
  moveToOtherPane,
  openView,
  placeView,
  readLayout,
  resizePanes,
  splitView,
  toggleSplit,
  type Layout,
  type View,
} from '../../shared/layout'
import QuestionDialog from './QuestionDialog'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string; mode: 'chat' | 'terminal' }

/**
 * The discussion's views, in tabs and halves with the ticket's logic (shared/layout.ts, Dock.tsx): its
 * terminal, what it changed in the project's folder, and Jarvis's browser for the links it gives.
 */
const CHAT_VIEWS = ['session', 'changes', 'browser'] as const
const chatLayout = (): Layout => ({ panes: [{ tabs: ['session', 'changes'], active: 'session' }], focus: 0, size: 50, closed: [], known: [] })
const LAYOUT_KEY = 'jarvis.chat.layout'
/** The saved layout, if it only holds the discussion's views. */
function savedChatLayout(): Layout {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY)
    const d = raw ? readLayout(raw) : null
    // The conversation is the page: a layout saved without it gets it back.
    if (d && d.panes.every((g) => g.tabs.every((v) => (CHAT_VIEWS as readonly string[]).includes(v))))
      return d.panes.some((g) => g.tabs.includes('session')) ? d : openView(d, 'session', 0)
  } catch {
    /* private window: the default */
  }
  return chatLayout()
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

  // The discussion writes in the project's own folder: what's waiting there (commits not pushed,
  // changes not committed) is counted on the Modifs tab, so it shows without opening it.
  const [disp, setDispRaw] = useState<Layout>(savedChatLayout)
  const setDisp = (f: (d: Layout) => Layout): void =>
    setDispRaw((d) => {
      const n = f(d)
      try {
        localStorage.setItem(LAYOUT_KEY, JSON.stringify(n))
      } catch {
        /* not kept */
      }
      return n
    })
  const [dragging, setDragging] = useState(false)
  // A link opened in Jarvis's browser: beside the session, so the conversation stays in sight.
  const [browserUrl, setBrowserUrl] = useState('')
  const openInside = (u: string): void => {
    setBrowserUrl(u)
    setDisp((x) => {
      const opened = openView(x, 'browser')
      return opened.panes.length === 1 ? splitView(opened, 'browser', 'right') : opened
    })
  }
  // A page the discussion shows (screen_open, preview): in its browser, beside it.
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if (r.what === 'url' && r.url && (!r.session || r.session === d?.session)) openInside(r.url)
      }),
    [d?.session],
  )
  // ⌘\ splits or merges, as on a ticket.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault()
        setDisp(toggleSplit)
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

  const viewDef = (v: View): ViewDef =>
    v === 'session'
      ? {
          id: v,
          name: t('ticketCapture.session'),
          Icon: d?.mode === 'terminal' ? SquareTerminal : MessageSquare,
          category: 'document',
          keepMounted: true,
          notice: pendingAsk ? 'waitingOnYou' : undefined,
        }
      : v === 'browser'
        ? { id: v, name: t('ticketCapture.tools.browser'), Icon: Globe, category: 'tool', keepMounted: true }
        : {
          id: v,
          name: t('layout.documents.changes'),
          Icon: GitCompare,
          category: 'document',
          badge: waiting > 0 ? <span className="font-mono text-note text-muted-foreground">{waiting}</span> : undefined,
        }
  const openSet = new Set(disp.panes.flatMap((g) => g.tabs))
  // A tab's menu: the ticket's, for two views (close, move to the other half or merge, split).
  const viewMenu = (v: View): MenuEntry[][] => [
    [{ key: 'fermer', name: t('ticketCapture.close'), Icon: X, shortcut: '⌘W', disabled: !closable(disp, v), run: () => setDisp((d) => closeView(d, v)) }],
    disp.panes.length === 2
      ? [
          { key: 'deplacer', name: t('ticketCapture.menu.moveToOther'), Icon: ArrowLeftRight, run: () => setDisp((d) => moveToOtherPane(d, v)) },
          { key: 'fusionner', name: t('ticketCapture.menu.merge'), Icon: Square, shortcut: '⌘\\', run: () => setDisp(toggleSplit) },
        ]
      : [
          {
            key: 'scinder',
            name: t('ticketCapture.splitRight'),
            Icon: Columns2,
            shortcut: '⌘\\',
            disabled: splitView(disp, v, 'right') === disp,
            run: () => setDisp((d) => splitView(d, v, 'right')),
          },
        ],
  ]
  const tabPane = (i: number): React.ReactNode => (
    <TabPane
      pane={disp.panes[i]}
      focus={disp.focus === i}
      isSplit={disp.panes.length === 2}
      defs={viewDef}
      allViews={CHAT_VIEWS.map(viewDef)}
      openViews={openSet}
      closable={(v) => closable(disp, v)}
      dragging={dragging}
      setDragging={setDragging}
      activate={(v) => setDisp((d) => activatePane(d, i, v))}
      open={(v) => setDisp((d) => openView(d, v, i))}
      close={(v) => setDisp((d) => closeView(d, v))}
      place={(v, k) => setDisp((d) => placeView(d, v, i, k))}
      split={(v, side) => setDisp((d) => splitView(d, v, side))}
      toggleSplit={() => setDisp(toggleSplit)}
      reset={() => setDisp(() => chatLayout())}
      menu={viewMenu}
      content={(v) =>
        v === 'session' ? (
          <div className="min-h-0 flex-1 bg-surface-panneau">
            {d?.alive && d.mode === 'chat' ? (
              <ChatThread
                key={`${d.key}:${d.session}`}
                chatKey={d.key}
                project={project?.path ?? ''}
                cwd={d.cwd}
                folder={d.folder}
                ask={pendingAsk ?? null}
                onOpenInside={openInside}
                onToTerminal={() => project && void window.atelier.discussionMode(project.path, 'terminal')}
                scene
              />
            ) : d?.alive ? (
              <Terminal key={`${d.key}:${d.session}`} id={d.key} cwd={d.cwd} slug={project?.name ?? ''} type="feature" active session={d.session} onOpenInside={openInside} />
            ) : (
              <p className="p-4 text-ui text-muted-foreground">{t('chat.starting')}</p>
            )}
          </div>
        ) : v === 'browser' ? (
          <Browser url={browserUrl} ticket={`discussion-${project?.slug ?? ''}`} />
        ) : (
          cwd && <Changes cwd={cwd} />
        )
      }
    />
  )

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
      <ResizablePanelGroup
        orientation="horizontal"
        className="min-h-0 flex-1"
        onLayoutChanged={(l, meta) => {
          if (meta.isUserInteraction && typeof l.gauche === 'number' && disp.panes.length === 2)
            setDisp((x) => resizePanes(x, l.gauche))
        }}
      >
        <ResizablePanel
          id="gauche"
          defaultSize={disp.panes.length === 2 ? String(disp.size) : '100'}
          minSize="20"
          className="min-h-0 min-w-0 overflow-hidden"
        >
          {tabPane(0)}
        </ResizablePanel>
        {disp.panes.length === 2 && (
          <>
            <ResizableHandle />
            <ResizablePanel id="droite" defaultSize={String(100 - disp.size)} minSize="20" className="min-h-0 min-w-0 overflow-hidden">
              {tabPane(1)}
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
