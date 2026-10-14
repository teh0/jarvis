import { useEffect, useState } from 'react'
import { Check, RotateCcw, Square, X } from 'lucide-react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { EMPTY_SKETCH, sketchStarted, type ProjectSketch } from '../../shared/sketch'
import { t } from '../../shared/i18n'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'
import ChatThread from './ChatThread'
import StackLogo from './StackLogo'

/**
 * The setup of a project (Theo, 2026-10-14): an interview led by Jarvis. The conversation on the
 * left — its questions as cards, a choice of technologies with their logos —, and on the right the
 * project as it takes shape, the chapters across the top. The map is what the session declares
 * with project_sketch, drawn as it is written: Jarvis decides nothing of it.
 */
export default function SetupView({
  project,
  revision = false,
  onClose,
}: {
  project: Project
  /** a revision: the foundation exists; the AI rereads each piece against today's code */
  revision?: boolean
  onClose: () => void
}): React.JSX.Element {
  const [session, setSession] = useState<{ key: string; folder: string; cwd: string; alive: boolean } | null>(null)
  const [failure, setFailure] = useState('')
  const [asks, setAsks] = useState<Ask[]>([])
  const [sketch, setSketch] = useState<ProjectSketch>(EMPTY_SKETCH)

  const readSession = (): void =>
    void window.atelier.projectSession(project.path, 'setup').then((d) => d && setSession({ key: d.key, folder: d.folder, cwd: d.cwd, alive: d.alive }))
  const start = (): void =>
    void window.atelier.startProjectSession(project.path, 'setup', revision).then((r) => (r.ok ? readSession() : setFailure(r.reason)))

  useEffect(() => {
    start()
    // Whether it still runs: the footer offers to resume once it stopped.
    const timer = setInterval(readSession, 3000)
    return () => clearInterval(timer)
  }, [project.path])

  useEffect(() => {
    const read = (): void => void window.atelier.setupView.sketch(project.path).then(setSketch).catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project.path])

  useEffect(() => {
    if (!session?.folder) return
    void window.atelier.openDraft(session.folder).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => which === session.folder && setAsks(d.asks))
  }, [session?.folder])

  const done = sketch.chapters.length > 0 && sketch.chapters.every((c) => c.state === 'done' || c.state === 'skipped')
  const state: 'done' | 'ask' | 'work' | 'idle' = done ? 'done' : asks.length ? 'ask' : session?.alive ? 'work' : 'idle'

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={project.path} name={project.name} size={16} />
        <span className="text-page font-medium">{t('setupSession.title')}</span>
        <span className="text-page text-muted-foreground">· {project.name}</span>
        <span className="ml-2 inline-flex items-center gap-1.5 text-note text-muted-foreground">
          {state === 'done' ? <Check className="size-3.5" /> : <i className={cn('mep-pulse', state === 'ask' && 'mep-ask', state === 'idle' && 'mep-idle')} />}
          {t(`setupView.state.${state}`)}
        </span>
        <span className="flex-1" />
        {session?.alive ? (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.stopProjectSession(project.path, 'setup').then(readSession)}>
            <Square className="size-3" />
            {t('discussion.stop')}
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={start}>
            <RotateCcw className="size-3.5" />
            {t('setupView.resume')}
          </Button>
        )}
      </div>

      {sketch.chapters.length > 0 && <Chapters s={sketch} />}

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-[1.15] flex-col border-r">
          {failure ? (
            <p className="p-6 text-ui text-etat-danger-texte">{failure}</p>
          ) : session ? (
            <ChatThread
              chatKey={session.key}
              project={project.path}
              cwd={session.cwd}
              folder={session.folder}
              ask={asks[0] ?? null}
              onOpenInside={(u) => window.open(u, '_blank')}
              footer={
                session.alive ? undefined : (
                  <div className="flex flex-col items-start gap-2 border-t p-3">
                    <p className="text-ui text-muted-foreground">{t('setupView.stopped')}</p>
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={start}>
                      <RotateCcw className="size-3.5" />
                      {t('setupView.resume')}
                    </Button>
                  </div>
                )
              }
            />
          ) : null}
        </div>
        <div className="min-w-0 flex-1 bg-surface-cadre">
          <ProjectMap s={sketch} />
        </div>
      </div>
    </div>
  )
}

/** The interview's chapters, as the session named them: done in green, the current one moving. */
function Chapters({ s }: { s: ProjectSketch }): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-start border-b px-6 pt-3 pb-2.5">
      {s.chapters.map((c, i) => (
        <div key={`${i}:${c.name}`} className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-500',
                c.state === 'done' && 'anim-pop border-etat-succes bg-etat-succes text-background',
                c.state === 'active' && 'border-etat-actif',
                c.state === 'skipped' && 'border-dashed',
              )}
            >
              {c.state === 'done' && <Check className="size-2.5" strokeWidth={3} />}
              {c.state === 'active' && <span className="size-1.5 rounded-full bg-etat-actif" />}
            </span>
            {i < s.chapters.length - 1 && (
              <span className="relative h-px flex-1 overflow-hidden bg-border">
                {c.state === 'done' && <span className="absolute inset-0 bg-etat-succes/70" />}
                {c.state === 'active' && <span className="phase-en-cours absolute inset-y-0 left-0 w-1/3 bg-etat-actif" />}
              </span>
            )}
          </div>
          <span className={cn('truncate pr-2 text-ui font-medium', (c.state === 'pending' || c.state === 'skipped') && 'text-muted-foreground')}>{c.name}</span>
          <span className="truncate pr-2 text-note text-muted-foreground">{c.note || (c.state === 'active' ? t('setupView.map.active') : ' ')}</span>
        </div>
      ))}
    </div>
  )
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="flex items-baseline gap-2 text-note font-medium tracking-wide text-muted-foreground uppercase">
        {title}
        {aside && <span className="font-normal tracking-normal normal-case">· {aside}</span>}
      </h3>
      {children}
    </section>
  )
}

/** The project as the session declared it: the product, its stakes, its parts, its repo, what's left. */
function ProjectMap({ s }: { s: ProjectSketch }): React.JSX.Element {
  if (!sketchStarted(s)) return <div className="flex h-full items-center justify-center p-8 text-center text-ui text-muted-foreground">{t('setupView.map.empty')}</div>
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      {s.product.name && (
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-foreground text-[20px] font-bold text-background shadow-sm">
            {s.product.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[19px] leading-[24px] font-semibold">{s.product.name}</span>
            {s.product.pitch && <span className="text-ui text-foreground/85">{s.product.pitch}</span>}
            {(s.product.audience || s.product.source) && (
              <span className="text-note text-muted-foreground">{[s.product.audience, s.product.source].filter(Boolean).join(' · ')}</span>
            )}
          </span>
        </div>
      )}

      {s.stakes.length > 0 && (
        <Section title={t('setupView.map.stakes')} aside={t('setupView.map.stakesAside')}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
            {s.stakes.map((k) => (
              <div key={k.label} className={cn('anim-arrive flex flex-col gap-0.5 rounded-lg border px-3 py-2', k.decided ? 'bg-card' : 'border-dashed')}>
                <span className="flex items-center gap-1.5 text-ui font-medium">
                  {k.decided ? <Check className="size-3.5 text-etat-succes" /> : <span className="size-1.5 rounded-full bg-etat-attention" />}
                  {k.label}
                </span>
                <span className={cn('text-note', k.decided ? 'text-foreground/80' : 'text-muted-foreground')}>{k.decided || k.from}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title={t('setupView.map.parts')}>
        {s.parts.length === 0 ? (
          <div className="flex h-24 items-center justify-center rounded-lg border border-dashed text-note text-muted-foreground">{t('setupView.map.partsEmpty')}</div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2">
            {s.parts.map((p) => (
              <div key={p.name} className={cn('anim-arrive flex min-w-0 flex-col gap-2 rounded-lg border p-3', p.decided ? 'bg-card shadow-sm' : 'border-dashed')}>
                <span className="flex h-8 items-center gap-1.5">
                  {p.stacks.length ? (
                    p.stacks.map((st) => (
                      <span key={st} className="flex size-8 items-center justify-center rounded-md border bg-background" title={st}>
                        <StackLogo stack={st} size={18} />
                      </span>
                    ))
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-md border border-dashed font-mono text-muted-foreground">?</span>
                  )}
                </span>
                <span className="text-ui font-medium">{p.name}</span>
                {p.role && <span className="text-note text-muted-foreground">{p.role}</span>}
              </div>
            ))}
          </div>
        )}
      </Section>

      {s.tree.length > 0 && (
        <Section title={t('setupView.map.repo')}>
          <div className="overflow-x-auto rounded-lg border bg-card px-3 py-2.5 font-mono text-note leading-[22px]">
            {s.tree.map((l, i) => (
              <div key={`${i}:${l.path}`} className="flex gap-3 whitespace-pre">
                <span>{l.path}</span>
                {l.note && <span className="truncate font-sans text-muted-foreground">{l.note}</span>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {s.todo.length > 0 && (
        <Section title={t('setupView.map.todo')} aside={t('setupView.map.todoAside')}>
          <ul className="flex flex-col gap-1">
            {s.todo.map((x) => (
              <li key={x} className="flex items-center gap-2 text-ui">
                <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50" />
                {x}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}
