import { useEffect, useState } from 'react'
import { FileText, Folder, RotateCcw, Square, X } from 'lucide-react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { EMPTY_SKETCH, sketchStarted, type ProjectSketch, type SketchChapter } from '../../shared/sketch'
import { stackInfo } from '../../shared/stacks'
import { t } from '../../shared/i18n'
import { ProjectIcon } from '@/components/design/projectIcon'
import { PropertyGroup } from '@/components/design/properties'
import { EmptyRow } from '@/components/design/settings'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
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
        <span className="ml-2 inline-flex items-center">
          <StateLabel muted state={state === 'done' ? 'done' : state === 'ask' ? 'waitingOnYou' : state === 'work' ? 'active' : 'stopped'} label={t(`setupView.state.${state}`)} />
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
        <div className="flex min-w-0 flex-1 flex-col">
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
        <div className="w-[340px] shrink-0 border-l bg-sidebar">
          <ProjectMap s={sketch} root={session?.cwd ?? project.path} />
        </div>
      </div>
    </div>
  )
}

/**
 * The interview's chapters, as the session named them — the Livraison's stage band: each its state
 * icon, its name, a few words once done.
 */
function Chapters({ s }: { s: ProjectSketch }): React.JSX.Element {
  const stateOf = (c: SketchChapter): StateName => (c.state === 'done' ? 'done' : c.state === 'active' ? 'active' : c.state === 'skipped' ? 'stopped' : 'pending')
  return (
    <div className="flex shrink-0 items-start border-b px-6 pt-3 pb-2.5">
      {s.chapters.map((c, i) => (
        <div key={`${i}:${c.name}`} className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <StateIcon state={stateOf(c)} className={cn(c.state === 'done' && 'anim-pop')} />
            {i < s.chapters.length - 1 && (
              <span className="relative h-px flex-1 overflow-hidden bg-border">
                {c.state === 'done' && <span className="absolute inset-0 bg-etat-succes/70" />}
                {c.state === 'active' && <span className="phase-en-cours absolute inset-y-0 left-0 w-1/3 bg-etat-actif" />}
              </span>
            )}
          </div>
          <span className={cn('truncate pr-3 text-ui font-medium', c.state === 'pending' || c.state === 'skipped' ? 'text-muted-foreground' : 'text-foreground')}>{c.name}</span>
          <span className="truncate pr-3 text-note text-muted-foreground">{c.note || ' '}</span>
        </div>
      ))}
    </div>
  )
}

/**
 * A property whose value may run on several lines: the panel's label and value, the label on the
 * value's first line rather than centred on the block; a stake carries its state in gray.
 */
function Row({ name, done, children }: { name: string; done?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex gap-2 px-1 py-1" title={name}>
      <dt className="w-[92px] shrink-0 truncate text-note leading-5 text-muted-foreground">{name}</dt>
      <dd className="flex min-w-0 flex-1 gap-1.5 text-ui">
        {done !== undefined && <StateIcon state={done ? 'done' : 'pending'} muted size={11} className="mt-[4.5px] shrink-0" />}
        <span className="min-w-0">{children}</span>
      </dd>
    </div>
  )
}

/** A part's stacks that have a logo: an unknown one is said in words, never a blank chip. */
const known = (stacks: string[]): string[] => stacks.filter((x) => stackInfo(x) !== null).slice(0, 3)

/**
 * The project as the session declared it, in the properties panel's shape (« Panneau de
 * propriétés »): the product, its stakes, its parts, the structure in 32 px rows as the setup's tree,
 * what's left to complete.
 */
function ProjectMap({ s, root }: { s: ProjectSketch; root: string }): React.JSX.Element {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b px-4 text-note">
        <span className="shrink-0 font-medium text-foreground">{t('setupView.map.title')}</span>
        <span className="min-w-0 truncate font-mono text-muted-foreground">{root.replace(/^\/Users\/[^/]+/, '~')}</span>
      </div>
      {!sketchStarted(s) ? (
        <EmptyRow>{t('setupView.map.empty')}</EmptyRow>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {s.product.name && (
            <PropertyGroup title={t('setupView.map.product')}>
              <Row name={t('setupView.map.name')}>{s.product.name}</Row>
              {s.product.pitch && <Row name={t('setupView.map.pitch')}>{s.product.pitch}</Row>}
              {s.product.audience && <Row name={t('setupView.map.audience')}>{s.product.audience}</Row>}
              {s.product.source && <Row name={t('setupView.map.source')}>{s.product.source}</Row>}
            </PropertyGroup>
          )}
          {s.stakes.length > 0 && (
            <PropertyGroup title={t('setupView.map.stakes')}>
              {s.stakes.map((k) => (
                <Row key={k.label} name={k.label} done={Boolean(k.decided)}>
                  <span className={cn(!k.decided && 'text-muted-foreground')}>{k.decided || k.from}</span>
                </Row>
              ))}
            </PropertyGroup>
          )}
          {s.parts.length > 0 && (
            <PropertyGroup title={t('setupView.map.parts')}>
              {s.parts.map((p) => (
                <div key={p.name} className="flex h-8 items-center gap-2 px-1 text-ui">
                  <span className="flex w-[50px] shrink-0 items-center gap-1">
                    {known(p.stacks).length ? known(p.stacks).map((x) => <StackLogo key={x} stack={x} size={14} />) : <StateIcon state="pending" muted size={11} />}
                  </span>
                  <span className={cn('min-w-0 truncate', !p.decided && 'text-muted-foreground')}>{p.name}</span>
                  <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{p.stacks.join(', ') || p.role}</span>
                </div>
              ))}
            </PropertyGroup>
          )}
          {s.tree.length > 0 && (
            <PropertyGroup title={t('setupView.map.structure')}>
              {s.tree.map((l, i) => {
                const depth = (l.path.match(/^ */)?.[0].length ?? 0) / 2
                const name = l.path.trim()
                const folder = name.endsWith('/')
                return (
                  <div key={`${i}:${l.path}`} className="flex h-8 items-center gap-1.5 pr-1 text-ui" style={{ paddingLeft: 4 + depth * 16 }}>
                    <span className="flex size-3.5 shrink-0 items-center justify-center text-trait">
                      {folder ? <Folder className="size-3.5" /> : <FileText className="size-3.5" />}
                    </span>
                    <span className="min-w-0 shrink-0 truncate font-mono">{name}</span>
                    {l.note && <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{l.note}</span>}
                  </div>
                )
              })}
            </PropertyGroup>
          )}
          {s.todo.length > 0 && (
            <PropertyGroup title={t('setupView.map.todo')}>
              {s.todo.map((x) => (
                <div key={x} className="flex min-h-7 items-center gap-2 px-1 text-ui">
                  <StateIcon state="pending" muted size={11} className="shrink-0" />
                  <span className="min-w-0">{x}</span>
                </div>
              ))}
            </PropertyGroup>
          )}
        </div>
      )}
    </div>
  )
}
