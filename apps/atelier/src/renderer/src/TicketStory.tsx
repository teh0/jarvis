import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter } from '../../shared/readable'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { Prose } from '@/components/design/prose'
import { X } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import ChatThread, { targetOf, verbOf } from './ChatThread'
import { Card } from '@/components/ui/card'
import { Frame } from '@/components/design/frame'
import { Inline } from './AskView'
import { phasesOf } from './TicketStage'
import { stepOfSkill } from '../../shared/phases'
import { formatDuration } from '../../shared/format'
import type { ChatItem } from '../../shared/chat'
import { useChat } from './useChat'

type Tool = { id: string; name: string; Icon: React.ComponentType<{ className?: string }> }

/**
 * A ticket around its conversation (Theo, 2026-10-17: « remettre au centre la conversation avec
 * Jarvis », no popup): in the middle, the session as in a discussion — what Jarvis says, its work, its
 * question right in the thread; at the right, the story — the request, each phase a chapter, the one at
 * work live. A tool (the plan, the changes, the demo, the browser…) opens from the rail as a window
 * beside the conversation, as the project's tree in the setup; Escape closes it.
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
  request,
  shipped,
  tools,
  drawer,
  onDrawer,
  drawerContent,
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
  /** the ticket's text, as the cleanup wrote it */
  request: string
  shipped: boolean
  tools: Tool[]
  /** the tool open as a window */
  drawer: string | null
  onDrawer: (id: string | null) => void
  drawerContent: React.ReactNode
  /** a web link from the conversation: in Jarvis's browser */
  onOpenInside: (url: string) => void
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const toTest = !shipped && (life?.state === 'to_test' || life?.state === 'ready')
  const phases = phasesOf(chapters)
  const tasks = plan ? parsePlan(plan).tasks : []
  // How long each phase took, from its chapters.
  const spent = (step: string): number =>
    chapters
      .filter((c) => stepOfSkill(c.skill ?? '') === step)
      .reduce((n, c) => n + Math.max(0, (c.endedAt ? Date.parse(c.endedAt) : now) - Date.parse(c.startedAt)), 0)
  // What Jarvis did last, as it happens: the session's last actions and its subagents at work.
  const feed = liveOf(s.items, cwd)
  const done = tasks.filter((x) => x.state === 'done').length
  const open = tools.find((x) => x.id === drawer)

  return (
    <div className="relative flex min-h-0 flex-1">
      {/* The conversation, at the centre: the same as a discussion. */}
      <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col">
        <ChatThread chatKey={chatKey} project={project} cwd={cwd} folder={folder} ask={ask} onOpenInside={onOpenInside} scene />
      </main>

      {/* A tool, as a window beside the conversation (the setup's tree window). */}
      {drawer && (
        <div className="relative z-20 flex w-[48%] max-w-[860px] min-w-[420px] shrink-0 py-4 pl-1">
          <Card key={drawer} className="anim-arrive min-h-0 flex-1 overflow-hidden bg-background/85 dark:bg-background/85">
            <div className="flex h-9 shrink-0 items-center gap-2 border-b pr-1.5 pl-4 text-note">
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">{open?.name ?? ''}</span>
              <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={() => onDrawer(null)} aria-label={t('common.close')}>
                <X className="size-3.5" />
              </Button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{drawerContent}</div>
          </Card>
        </div>
      )}

      {/* The story, at the side: the request, then the phases. */}
      <aside className="relative z-10 flex w-[340px] shrink-0 flex-col overflow-y-auto border-l border-white/[0.06] px-6 pt-6 pb-10">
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
              <Button className="h-8 self-start px-3" onClick={() => onDrawer('demo')}>
                {t('ticketStage.openDemo')}
              </Button>
            )}
          </Frame>
        )}
        <Beat state="done" label={t('ticketStory.request')}>
          {request.trim() ? (
            // Faded by a mask, not a dark band: Jarvis lives behind it.
            <div className="max-h-28 overflow-hidden" style={{ maskImage: 'linear-gradient(to bottom, black 50%, transparent)' }}>
              <Prose text={request} className="text-note text-foreground/75" />
            </div>
          ) : (
            <span className="text-note text-muted-foreground">{t('ticketStory.noRequest')}</span>
          )}
          <More onClick={() => onDrawer('ticket')}>{t('ticketStory.readAll')}</More>
        </Beat>

        {phases.map((p) => (
          <Beat key={p.step} state={p.state} label={p.label} passes={p.passes} spent={p.state === 'pending' ? 0 : spent(p.step)}>
            {/* The phase at work, live: what Jarvis and its subagents do right now. */}
            {p.state === 'active' && feed.length > 0 && <Live feed={feed} />}
            {(p.step === 'plan' || p.step === 'implement') && tasks.length > 0 ? (
              <>
                {p.step === 'implement' && (
                  <span className="font-mono text-note text-muted-foreground">{t('ticketStory.tasksDone', { done, total: tasks.length })}</span>
                )}
                <div className="flex flex-col gap-1.5">
                  {tasks.map((x) => (
                    <span key={x.n} className={cn('flex items-start gap-2 text-note', x.state === 'todo' ? 'text-muted-foreground/70' : 'text-foreground/85')}>
                      <StateIcon
                        state={p.step === 'plan' ? 'done' : x.state === 'done' ? 'done' : x.state === 'inProgress' ? 'active' : 'pending'}
                        muted={p.step === 'implement' && x.state === 'todo'}
                        size={10}
                        className="mt-[4px] shrink-0"
                      />
                      <span className="min-w-0">{x.title}</span>
                    </span>
                  ))}
                </div>
              </>
            ) : p.cards.length > 0 ? (
              <div className="flex flex-col gap-2">
                {p.cards.filter((c) => (c.description || c.name) !== p.label || c.result).map((c, k) => (
                  <span key={`${c.name}:${k}`} className="flex flex-col gap-0.5">
                    <span className="text-note text-foreground/85">{c.description || c.name}</span>
                    {c.result && !/^(\[Subagent hand-back\]|Async agent launched)/i.test(c.result) && <span className="text-note text-muted-foreground">{c.result}</span>}
                  </span>
                ))}
              </div>
            ) : p.state === 'pending' ? null : (
              <span className="text-note text-muted-foreground">{t('setupView.phase.nothing')}</span>
            )}
            {p.state !== 'pending' && p.step === 'plan' && <More onClick={() => onDrawer('plan')}>{t('ticketStage.see.plan')}</More>}
            {p.state !== 'pending' && (p.step === 'implement' || p.step === 'review') && (
              <More onClick={() => onDrawer('changes')}>{t('ticketStage.see.review')}</More>
            )}
            {p.state !== 'pending' && p.step === 'demo' && <More onClick={() => onDrawer('demo')}>{t('ticketStage.see.demo')}</More>}
          </Beat>
        ))}
      </aside>

      {/* The rail of tools: each opens as a window. */}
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
  spent = 0,
  children,
}: {
  state: 'pending' | 'active' | 'done'
  label: string
  passes?: number
  /** how long the phase took so far, in ms */
  spent?: number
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

type LiveLine = { key: string; text: string; running: boolean; helper: boolean }

/** The session's last actions, newest last, its subagents among them with what they do. */
function liveOf(items: ChatItem[], cwd: string): LiveLine[] {
  const out: LiveLine[] = []
  for (const i of items) {
    if (i.kind === 'tools')
      for (const c of i.calls) {
        // Housekeeping says nothing to the person: loading a skill, its own state, finding tools.
        if (/^(Skill|ToolSearch|TodoWrite)$|ticket_state|project_sketch/.test(c.name)) continue
        const why = String((c.input as Record<string, unknown> | undefined)?.description ?? '').trim()
        out.push({ key: c.id, text: why || [verbOf(c.name), targetOf(c, cwd)].filter(Boolean).join(' '), running: c.status === 'running', helper: false })
      }
    if (i.kind === 'agent') {
      const what = String((i.call.input as Record<string, unknown>).description ?? '')
      const last = i.progress?.lastTool ? ` · ${verbOf(i.progress.lastTool)}` : ''
      out.push({ key: i.id, text: `${what}${i.working ? last : ''}`, running: i.working === true, helper: true })
    }
  }
  return out.slice(-6)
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
