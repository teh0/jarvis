import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter } from '../../shared/readable'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { Prose } from '@/components/design/prose'
import { X } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Words } from './ChatThread'
import { Inline } from './AskView'
import QuestionCard from './QuestionCard'
import Shade, { useMotif } from './Shade'
import { nowOf } from './SetupView'
import { phasesOf } from './TicketStage'
import { useChat } from './useChat'

type Tool = { id: string; name: string; Icon: React.ComponentType<{ className?: string }> }

/**
 * A ticket told as its story (Theo, 2026-10-17: « une version vraiment différente, rebattre les
 * cartes »): no tabs, no panes — one column you scroll, from the request to now, each phase a chapter
 * on a thread: the request, the plan and its tasks, the code, the review, the demo; at its end, the
 * present — what Jarvis does, the question, the test to do, or « en prod ». Jarvis lives behind it.
 * The tools (the conversation, the changes, the demo, the browser, the simulator…) sit in a rail at
 * the right and open in a drawer over the story; Escape closes it.
 */
export default function TicketStory({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  chapters,
  life,
  plan,
  request,
  shipped,
  tools,
  drawer,
  onDrawer,
  drawerContent,
}: {
  chatKey: string
  project: string
  cwd: string
  folder: string
  ask: Ask | null
  chapters: Chapter[]
  life: { state: string; note: string } | null
  plan: string
  /** the ticket's text, as the cleanup wrote it */
  request: string
  shipped: boolean
  tools: Tool[]
  drawer: string | null
  onDrawer: (id: string | null) => void
  drawerContent: React.ReactNode
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const { said, doing, helpers } = nowOf(s.items, cwd)
  const working =
    s.busy || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  const activity = s.items.reduce((n, x) => n + (x.kind === 'tools' ? x.calls.length : x.kind === 'agent' ? 1 + (x.progress?.tools ?? 0) : 0), 0)
  const motif = useMotif()
  const ctx = { cwd, links: {}, chatKey, project }
  const first = said.split(/\n\s*\n/)[0] ?? ''
  const q = ask?.questions[0] ?? null
  const toTest = !shipped && (life?.state === 'to_test' || life?.state === 'ready')
  const phases = phasesOf(chapters)
  const tasks = plan ? parsePlan(plan).tasks : []
  const done = tasks.filter((x) => x.state === 'done').length

  // The story opens at its end: the present.
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [])

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="relative flex min-h-0 min-w-0 flex-1">
        <Shade activity={activity} busy={working} waiting={ask !== null || toTest} motif={motif} clearCentre={false} figure={q?.figure ?? (shipped ? '🚀' : '')} depth />
        <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="mr-auto ml-[6%] flex w-full max-w-[680px] flex-col px-10 pt-10 pb-16">
            <Beat state="done" label={t('ticketStory.request')}>
              {request.trim() ? (
                {/* Faded by a mask, not a dark band: Jarvis lives behind it. */}
                <div className="max-h-40 overflow-hidden" style={{ maskImage: 'linear-gradient(to bottom, black 60%, transparent)' }}>
                  <Prose text={request} className="text-ui text-foreground/80" />
                </div>
              ) : (
                <span className="text-ui text-muted-foreground">{t('ticketStory.noRequest')}</span>
              )}
              <More onClick={() => onDrawer('ticket')}>{t('ticketStory.readAll')}</More>
            </Beat>

            {phases.map((p) => (
              <Beat key={p.step} state={p.state} label={p.label} passes={p.passes}>
                {(p.step === 'plan' || p.step === 'implement') && tasks.length > 0 ? (
                  <>
                    {p.step === 'implement' && (
                      <span className="font-mono text-note text-muted-foreground">{t('ticketStory.tasksDone', { done, total: tasks.length })}</span>
                    )}
                    <div className="flex flex-col gap-1.5">
                      {tasks.map((x) => (
                        <span key={x.n} className={cn('flex items-start gap-2 text-ui', x.state === 'todo' ? 'text-muted-foreground/70' : 'text-foreground/85')}>
                          <StateIcon
                            state={p.step === 'plan' ? 'done' : x.state === 'done' ? 'done' : x.state === 'inProgress' ? 'active' : 'pending'}
                            muted={p.step === 'implement' && x.state === 'todo'}
                            size={10}
                            className="mt-[5px] shrink-0"
                          />
                          <span className="min-w-0">{x.title}</span>
                        </span>
                      ))}
                    </div>
                  </>
                ) : p.cards.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {p.cards.map((c, k) => (
                      <span key={`${c.name}:${k}`} className="flex flex-col gap-0.5">
                        <span className="text-ui text-foreground/85">{c.description || c.name}</span>
                        {c.result && !/^\[Subagent hand-back\]/i.test(c.result) && <span className="text-note text-muted-foreground">{c.result}</span>}
                      </span>
                    ))}
                  </div>
                ) : p.state === 'pending' ? null : (
                  <span className="text-ui text-muted-foreground">{t('setupView.phase.nothing')}</span>
                )}
                {p.state !== 'pending' && p.step === 'plan' && <More onClick={() => onDrawer('plan')}>{t('ticketStage.see.plan')}</More>}
                {p.state !== 'pending' && (p.step === 'implement' || p.step === 'review') && (
                  <More onClick={() => onDrawer('changes')}>{t('ticketStage.see.review')}</More>
                )}
                {p.state !== 'pending' && p.step === 'demo' && <More onClick={() => onDrawer('demo')}>{t('ticketStage.see.demo')}</More>}
              </Beat>
            ))}

            {/* The present: the story's end. */}
            <div ref={end} className="mt-6 flex flex-col gap-4 border-t border-white/[0.06] pt-8">
              {ask ? (
                <QuestionCard ask={ask} folderId={folder} bare />
              ) : shipped ? (
                <>
                  <span className="font-mono text-note text-muted-foreground">{t('ticketStage.shippedEyebrow')}</span>
                  <h1 className="text-[32px] leading-[1.15] font-medium tracking-[-0.01em]">{t('ticketStage.shipped')}</h1>
                </>
              ) : toTest ? (
                <>
                  <span className="font-mono text-note text-muted-foreground">{t('ticketStage.toTestEyebrow')}</span>
                  <h1 className="text-[32px] leading-[1.15] font-medium tracking-[-0.01em]">{t('ticketStage.toTest')}</h1>
                  {life?.note && (
                    <p className="text-lecture text-muted-foreground">
                      <Inline text={life.note} />
                    </p>
                  )}
                  <Button className="h-9 self-start px-4" onClick={() => onDrawer('demo')}>
                    {t('ticketStage.openDemo')}
                  </Button>
                </>
              ) : (
                <>
                  <div key={first} className="max-w-[92%]">
                    <Words text={first || t('ticketStage.idle')} size={20} reveal="stagger" ctx={ctx} />
                  </div>
                  {working && (
                    <span className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
                      <StateIcon state="active" size={12} />
                      <span className="min-w-0 truncate" title={helpers || doing}>
                        {helpers ? `${t('setupView.helpers')} ${helpers}` : doing || t('chatView.working')}
                      </span>
                    </span>
                  )}
                </>
              )}
              <button type="button" onClick={() => onDrawer('session')} className="flex items-center gap-1.5 self-start text-ui text-muted-foreground hover:text-foreground">
                {t('ticketStory.write')} <span className="font-mono text-micro">⌘J</span>
              </button>
            </div>
          </div>
        </main>
      </div>

      {drawer && (
        <aside className="anim-arrive relative z-20 flex w-[52%] max-w-[880px] min-w-[440px] shrink-0 flex-col border-l bg-surface-panneau/90 backdrop-blur-md">
          <div className="flex h-10 shrink-0 items-center gap-2 border-b pr-2 pl-4 text-ui">
            <span className="flex-1 font-medium">{drawer === 'session' ? t('setupView.conversation') : (tools.find((x) => x.id === drawer)?.name ?? '')}</span>
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={() => onDrawer(null)} aria-label={t('common.close')}>
              <X className="size-4" />
            </Button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{drawerContent}</div>
        </aside>
      )}

      {/* The rail of tools: each opens in the drawer. */}
      <nav className="relative z-20 flex w-12 shrink-0 flex-col items-center gap-1 border-l border-white/[0.06] bg-background/60 py-3 backdrop-blur-md">
        {tools.map(({ id, name, Icon }) => (
          <Button
            key={id}
            variant="ghost"
            size="icon"
            title={name}
            aria-label={name}
            onClick={() => onDrawer(drawer === id ? null : id)}
            className={cn('size-9 text-muted-foreground', drawer === id && 'bg-accent text-foreground')}
          >
            <Icon className="size-4" />
          </Button>
        ))}
      </nav>
    </div>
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
  children,
}: {
  state: 'pending' | 'active' | 'done'
  label: string
  passes?: number
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="flex gap-4">
      <div className="flex w-4 shrink-0 flex-col items-center">
        <StateIcon state={state} size={14} muted={state === 'pending'} className="mt-[3px] shrink-0" />
        <span className={cn('mt-2 w-px flex-1', state === 'done' ? 'bg-foreground/25' : 'bg-white/[0.07]')} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 pb-8">
        <span className="flex items-baseline gap-2">
          <span className={cn('text-[18px] leading-tight font-medium', state === 'pending' && 'text-muted-foreground/60', state === 'active' && 'text-foreground')}>{label}</span>
          {passes > 1 && <span className="font-mono text-note text-muted-foreground">⟳{passes}</span>}
        </span>
        {children}
      </div>
    </section>
  )
}

function More({ onClick, children }: { onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="self-start text-note text-muted-foreground hover:text-foreground">
      {children} →
    </button>
  )
}
