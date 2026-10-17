import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter } from '../../shared/readable'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { FileText, ListTodo, MessagesSquare, X } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import ChatThread from './ChatThread'
import { Explorer, FileReader, type FolderFile } from './ProjectFiles'
import type { ChangedFile } from '../../shared/types'
import { Frame } from '@/components/design/frame'
import { Inline } from './AskView'
import { phasesOf } from './TicketStage'
import { stepOfSkill } from '../../shared/phases'
import { formatDuration } from '../../shared/format'

type Tool = { id: string; name: string; Icon: React.ComponentType<{ className?: string }> }

/**
 * A ticket as an IDE (Theo, 2026-10-17, after IntelliJ): at the left, the files the ticket changed, as
 * a tree; in the middle, tabs — the conversation with Jarvis first, always there, its question in the
 * thread; then what you open: the plan, the changes, the demo, the browser, a file from the tree; at the
 * right, a rail of tools, and docked beside it the progress — the request, each phase a chapter, the one
 * at work live.
 */
export default function TicketStory({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  chapters,
  now,
  life,
  plan,
  shipped,
  tools,
  drawer,
  onDrawer,
  contentOf,
  onOpenInside,
}: {
  chatKey: string
  project: string
  cwd: string
  folder: string
  ask: Ask | null
  chapters: Chapter[]
  /** the thread's clock, for the phases' durations */
  now: number
  life: { state: string; note: string } | null
  plan: string
  shipped: boolean
  /** the tools of the rail: each opens as a tab */
  tools: Tool[]
  /** the tab in front; null, the conversation */
  drawer: string | null
  onDrawer: (id: string | null) => void
  /** what a tool's tab holds */
  contentOf: (id: string) => React.ReactNode
  /** a web link from the conversation: in Jarvis's browser */
  onOpenInside: (url: string) => void
}): React.JSX.Element {
  // The tabs opened, in their order; the one in front is `drawer`.
  const [tabs, setTabs] = useState<string[]>([])
  useEffect(() => {
    if (drawer && !tabs.includes(drawer)) setTabs((x) => [...x, drawer])
  }, [drawer, tabs])
  const close = (id: string): void => {
    const k = tabs.indexOf(id)
    const rest = tabs.filter((x) => x !== id)
    setTabs(rest)
    if (drawer === id) onDrawer(rest[k - 1] ?? rest[k] ?? null)
  }
  const [progress, setProgress] = useState(true)
  const files = useChangedFiles(cwd)
  const nameOf = (id: string): string => (id.startsWith('file:') ? (id.slice(5).split('/').pop() ?? id) : (tools.find((x) => x.id === id)?.name ?? id))

  return (
    <div className="relative flex min-h-0 flex-1">
      {/* The files the ticket changed, as a tree: one opens as a tab. */}
      <aside className="relative z-10 flex w-[280px] shrink-0 flex-col border-r border-white/[0.06] bg-background/60 backdrop-blur-md">
        <Explorer
          files={files.list}
          title={t('ticketStory.files')}
          summary={files.list.length > 0 && <span className="font-mono text-muted-foreground tabular-nums">{files.list.length}</span>}
          empty={t('ticketStory.noFiles')}
          open={drawer?.startsWith('file:') ? drawer.slice(5) : null}
          onOpen={(p) => onDrawer(`file:${p}`)}
        />
      </aside>

      {/* The tabs: the conversation first, always there; then what was opened. */}
      <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-9 shrink-0 items-stretch overflow-x-auto border-b border-white/[0.06] bg-background/60 backdrop-blur-md [scrollbar-width:none]">
          <TabButton active={drawer === null} onClick={() => onDrawer(null)}>
            <MessagesSquare className="size-3.5" />
            {t('setupView.conversation')}
          </TabButton>
          {tabs.map((id) => (
            <TabButton key={id} active={drawer === id} onClick={() => onDrawer(id)} onClose={() => close(id)}>
              {id.startsWith('file:') ? <FileText className="size-3.5" /> : (() => {
                const Icon = tools.find((x) => x.id === id)?.Icon
                return Icon ? <Icon className="size-3.5" /> : null
              })()}
              <span className={cn(id.startsWith('file:') && 'font-mono')}>{nameOf(id)}</span>
            </TabButton>
          ))}
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className={cn('flex min-h-0 flex-1 flex-col', drawer !== null && 'hidden')}>
            <ChatThread chatKey={chatKey} project={project} cwd={cwd} folder={folder} ask={ask} onOpenInside={onOpenInside} scene />
          </div>
          {/* Every tab opened stays mounted: a page in the browser keeps its place. */}
          {tabs.map((id) => (
            <div key={id} className={cn('flex min-h-0 flex-1 flex-col bg-background', drawer !== id && 'hidden')}>
              {id.startsWith('file:') ? (
                <FileReader cwd={cwd} path={id.slice(5)} against={files.uncommitted.has(id.slice(5)) ? 'travail' : 'branche'} />
              ) : (
                contentOf(id)
              )}
            </div>
          ))}
        </div>
      </main>

      {/* The progress, docked beside the rail. */}
      {progress && (
        <aside className="anim-arrive relative z-10 flex w-[320px] shrink-0 flex-col border-l border-white/[0.06]">
          <div className="flex h-9 shrink-0 items-center border-b border-white/[0.06] px-4 text-note font-medium">{t('ticketStory.progress')}</div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-10">
            <Progress chapters={chapters} now={now} life={life} plan={plan} shipped={shipped} onOpen={onDrawer} />
          </div>
        </aside>
      )}

      {/* The rail: the progress, then the tools, each opening as a tab. */}
      <nav className="relative z-20 flex w-12 shrink-0 flex-col items-center gap-1 border-l border-white/[0.06] bg-background/60 py-1.5 backdrop-blur-md">
        <RailButton name={t('ticketStory.progress')} on={progress} onClick={() => setProgress((x) => !x)} Icon={ListTodo} />
        <span className="my-1 h-px w-6 bg-white/[0.08]" />
        {tools.map(({ id, name, Icon }) => (
          <RailButton key={id} name={name} on={drawer === id} onClick={() => onDrawer(drawer === id ? null : id)} Icon={Icon} />
        ))}
      </nav>
    </div>
  )
}

function TabButton({ active, onClick, onClose, children }: { active: boolean; onClick: () => void; onClose?: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <div
      className={cn(
        'group relative flex shrink-0 items-center gap-2 border-r border-white/[0.06] pr-2 pl-3.5 text-ui',
        active ? 'text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-foreground/80' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      <button type="button" onClick={onClick} onAuxClick={(e) => e.button === 1 && onClose?.()} className="flex h-full items-center gap-2 pr-1.5">
        {children}
      </button>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className={cn('flex size-5 items-center justify-center text-muted-foreground hover:text-foreground', !active && 'opacity-0 group-hover:opacity-100')}
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}

function RailButton({ name, on, onClick, Icon }: { name: string; on: boolean; onClick: () => void; Icon: Tool['Icon'] }): React.JSX.Element {
  return (
    <Button variant="ghost" size="icon" title={name} aria-label={name} onClick={onClick} className={cn('size-9 text-muted-foreground', on && 'bg-accent text-foreground')}>
      <Icon className="size-4" />
    </Button>
  )
}

/**
 * The files the ticket changed since its branch left its base, committed or not, for the tree: new
 * (U), modified (M), deleted (D); one whose lines just moved lit a moment.
 */
function useChangedFiles(cwd: string): { list: FolderFile[]; uncommitted: Set<string> } {
  const [d, setD] = useState<{ list: FolderFile[]; uncommitted: Set<string> }>({ list: [], uncommitted: new Set() })
  const seen = useRef(new Map<string, { size: number; at: number }>())
  useEffect(() => {
    if (!cwd) return
    const read = (): void =>
      void window.atelier.repoBranchDiff(cwd).then((b) => {
        if (!b) return
        const all = new Map<string, ChangedFile>()
        for (const f of [...b.files, ...b.uncommitted]) all.set(f.path, f)
        const list = [...all.values()].map((f) => {
          const size = f.additions + f.deletions
          const was = seen.current.get(f.path)
          // Lit only when it moves under our eyes, not on the first reading.
          const at = !was ? 0 : was.size !== size ? Date.now() : was.at
          seen.current.set(f.path, { size, at })
          return { path: f.path, mark: f.status === 'M' ? ('M' as const) : f.status === 'D' ? ('D' as const) : ('U' as const), changedAt: at }
        })
        setD({ list, uncommitted: new Set(b.uncommitted.map((f) => f.path)) })
      }).catch(() => undefined)
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [cwd])
  return d
}

/**
 * The ticket's progress, at a glance (Theo, 2026-10-17: « à la limite les agents oui, mais pour le
 * reste ? »): what's for you first (to test, in prod); then each phase on one line — its state, its
 * comings and goings, its time, the tasks done for the code —, and under the phase at work only its
 * subagents. The request, the plan, the changes: the rail opens them.
 */
function Progress({
  chapters,
  now,
  life,
  plan,
  shipped,
  onOpen,
}: {
  chapters: Chapter[]
  now: number
  life: { state: string; note: string } | null
  plan: string
  shipped: boolean
  onOpen: (id: string) => void
}): React.JSX.Element {
  const toTest = !shipped && (life?.state === 'to_test' || life?.state === 'ready')
  const phases = phasesOf(chapters)
  const tasks = plan ? parsePlan(plan).tasks : []
  // How long each phase took, from its chapters.
  const spent = (step: string): number =>
    chapters
      .filter((c) => stepOfSkill(c.skill ?? '') === step)
      .reduce((n, c) => n + Math.max(0, (c.endedAt ? Date.parse(c.endedAt) : now) - Date.parse(c.startedAt)), 0)
  const done = tasks.filter((x) => x.state === 'done').length
  return (
    <>
      {(shipped || toTest) && (
        <Frame className="anim-arrive mb-6 flex flex-col gap-3">
          <span className="font-mono text-note text-muted-foreground">{shipped ? t('ticketStage.shippedEyebrow') : t('ticketStage.toTestEyebrow')}</span>
          <span className="text-[20px] leading-tight font-medium">{shipped ? t('ticketStage.shipped') : t('ticketStage.toTest')}</span>
          {toTest && life?.note && (
            <p className="text-ui text-muted-foreground">
              <Inline text={life.note} />
            </p>
          )}
          {toTest && (
            <Button className="h-8 self-start px-3" onClick={() => onOpen('demo')}>
              {t('ticketStage.openDemo')}
            </Button>
          )}
        </Frame>
      )}
      {phases.map((p) => (
        <Beat
          key={p.step}
          state={p.state}
          label={p.label}
          passes={p.passes}
          spent={p.state === 'pending' ? 0 : spent(p.step)}
          meta={p.step === 'implement' && tasks.length > 0 && p.state !== 'pending' ? `${done}/${tasks.length}` : ''}
        >
          {/* The phase at work: its subagents, the running ones pulsing. */}
          {p.state === 'active' && helpersOf(chapters, p.step).length > 0 && <Live feed={helpersOf(chapters, p.step)} />}
        </Beat>
      ))}
    </>
  )
}

/**
 * A chapter of the story: on the thread at the left, its state; its name, the comings and goings;
 * then what it holds.
 */
function Beat({
  state,
  label,
  passes = 0,
  spent = 0,
  meta = '',
  children,
}: {
  state: 'pending' | 'active' | 'done'
  label: string
  passes?: number
  /** how long the phase took so far, in ms */
  spent?: number
  /** at the end of its line: the tasks done */
  meta?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="flex gap-3">
      <div className="flex w-4 shrink-0 flex-col items-center">
        <StateIcon state={state} size={14} muted={state === 'pending'} className="mt-[3px] shrink-0" />
        <span className={cn('mt-2 w-px flex-1', state === 'done' ? 'bg-foreground/25' : 'bg-white/[0.07]')} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pb-6">
        <span className="flex items-baseline gap-2">
          <span className={cn('text-[15px] leading-tight font-medium', state === 'pending' && 'text-muted-foreground/60', state === 'active' && 'text-foreground')}>{label}</span>
          {passes > 1 && <span className="font-mono text-note text-muted-foreground">⟳{passes}</span>}
          {spent > 0 && <span className="font-mono text-note text-muted-foreground/70">{formatDuration(spent)}</span>}
          {meta && <span className="ml-auto font-mono text-note text-muted-foreground tabular-nums">{meta}</span>}
        </span>
        {children}
      </div>
    </section>
  )
}

type LiveLine = { key: string; text: string; running: boolean; helper: boolean }

/** The subagents of the chapter being lived — this pass of the phase, not the earlier ones —, in launch order. */
function helpersOf(chapters: Chapter[], step: string): LiveLine[] {
  const now = chapters.findLast((c) => c.inProgress && stepOfSkill(c.skill ?? '') === step)
  return (now?.cards ?? []).map((c) => ({ key: `${c.name}:${c.startedAt}`, text: c.description || c.name, running: c.endedAt === null, helper: false }))
}

/**
 * Live, in the phase at work (Theo, 2026-10-17: « pour qu'on comprenne bien ce que fait Jarvis »):
 * its last six actions, the newest at the bottom and brightest, the running ones pulsing; a subagent
 * shows as such, with what it does.
 */
function Live({ feed }: { feed: LiveLine[] }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5 border-l border-etat-actif/40 pl-3">
      {feed.map((l, k) => (
        <span
          key={l.key}
          className="anim-arrive flex min-w-0 items-center gap-2 text-ui"
          style={{ opacity: 0.35 + (0.65 * (k + 1)) / feed.length }}
        >
          <StateIcon state={l.running ? 'active' : 'done'} size={10} muted={!l.running} className="shrink-0" />
          {l.helper && <span className="shrink-0 font-mono text-micro text-etat-actif-texte">{t('ticketStory.helper')}</span>}
          <span className="min-w-0 truncate text-foreground/85" title={l.text}>
            {l.text}
          </span>
        </span>
      ))}
    </div>
  )
}
