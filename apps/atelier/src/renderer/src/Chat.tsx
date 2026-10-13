import { useEffect, useState } from 'react'
import { Check, ChevronDown, Columns2, Plus, Square } from 'lucide-react'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Banner } from '@/components/design/banner'
import { StateIcon } from '@/components/design/state'
import Terminal from './Terminal'
import Changes from './Changes'
import { cn } from 'cn'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import QuestionDialog from './QuestionDialog'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string }

/** The discussion's tabs: its terminal, and what it changed in the project's folder, as on a ticket. */
type ChatTab = 'session' | 'changes'

/** What the page shows: a project's current discussion, a past one, or a fresh one. `n` makes a repeat count. */
export type DiscussionTarget = { project: string; session: string | null; fresh: boolean; n: number }

/**
 * The first page (« Lancer une discussion »): a project's Claude Code terminal,
 * under the object header the other pages use. The history lives in the rail
 * (Discussions.tsx). The discussion session reads the code, turns an idea into
 * a ticket when asked, opens the setup when the foundation is the subject.
 */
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
    if (target?.fresh) void window.atelier.newDiscussion(path).then(() => window.atelier.startProjectSession(path, 'discussion').then(done))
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
  const [tab, setTab] = useState<ChatTab>('session')
  // Split, the session stays on the left and the other tab shows on the right (⌘\ or the button,
  // as on a ticket); the choice is kept.
  const [split, setSplit] = useState(() => {
    try {
      return localStorage.getItem('jarvis.chat.split') === '1'
    } catch {
      return false
    }
  })
  const toggleSplit = (): void =>
    setSplit((x) => {
      try {
        localStorage.setItem('jarvis.chat.split', x ? '0' : '1')
      } catch {
        /* not kept */
      }
      if (!x) setTab('changes')
      return !x
    })
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault()
        toggleSplit()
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

  // The tabs, drawn like a ticket's (Dock.tsx): the active one takes the content's background. Split,
  // the session has the left half and the bar moves over the right one.
  const tabBar = (
    <nav className="flex h-9 shrink-0 items-stretch gap-0.5 bg-surface-panneau shadow-[inset_0_-1px_0_var(--border)]">
      {(
        [
          ['session', t('ticketCapture.session')],
          ['changes', t('layout.documents.changes')],
        ] as const
      )
        .filter(([id]) => !split || id !== 'session')
        .map(([id, name], k) => (
          <div
            key={id}
            className={cn(
              'flex shrink-0 items-center px-0.5 pb-px',
              tab === id &&
                (k === 0
                  ? 'bg-surface-travail shadow-[inset_-1px_0_0_var(--border)]'
                  : 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]'),
            )}
          >
            <button
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded px-2 text-ui leading-none transition-colors hover:bg-accent',
                tab === id ? 'font-medium text-foreground' : 'text-muted-foreground',
              )}
            >
              {name}
              {id === 'changes' && waiting > 0 && <span className="font-mono text-note text-muted-foreground">{waiting}</span>}
            </button>
          </div>
        ))}
      {/* Splitting is visible: one click, without knowing ⌘\ (Dock.tsx). */}
      <button
        type="button"
        onClick={toggleSplit}
        title={`${split ? t('dock.mergeTabs') : t('dock.splitRight')}  ⌘\\`}
        aria-label={split ? t('dock.mergeTabs') : t('dock.splitRight')}
        className="ml-0.5 mb-px flex size-7 shrink-0 items-center justify-center self-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {split ? <Square className="size-3.5" /> : <Columns2 className="size-3.5" />}
      </button>
    </nav>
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
        <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => onNew(project.path)}>
          <Plus className="size-3.5" />
          {t('discussions.new')}
        </Button>
      </div>
      {pendingAsk && (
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
      {!split && tabBar}
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        {/* The terminal stays mounted whatever is in front: switching never cuts the session. */}
        <ResizablePanel
          id="session"
          defaultSize={split ? '50' : '100'}
          minSize="20"
          className={cn('min-h-0 min-w-0 overflow-hidden bg-surface-panneau', !split && tab !== 'session' && 'hidden')}
        >
          {d?.alive ? (
            <Terminal key={`${d.key}:${d.session}`} id={d.key} cwd={d.cwd} slug={project.name} type="feature" active session={d.session} />
          ) : (
            <p className="p-4 text-ui text-muted-foreground">{t('chat.starting')}</p>
          )}
        </ResizablePanel>
        {(split || tab === 'changes') && (
          <>
            {split && <ResizableHandle />}
            <ResizablePanel id="other" defaultSize={split ? '50' : '100'} minSize="20" className="flex min-h-0 min-w-0 flex-col">
              {split && tabBar}
              {cwd && <Changes cwd={cwd} />}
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
