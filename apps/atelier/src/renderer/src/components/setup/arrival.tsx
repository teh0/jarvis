// The end of a setup: the project ready, what it wrote brought into main, what we decided, what is left for later.
import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { ProjectSketch, SketchPart, SketchStake } from '../../../../shared/sketch'
import type { Step } from '../../../../shared/flow'
import { stateAt } from '../../../../shared/flowAt'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Chat } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Kbd } from '@/components/ui/kbd'
import { SectionHeader } from '@/components/ui/section-header'
import { StateDot } from '@/components/ui/state-dot'
import { navigation } from '@/lib/navigation'
import { useMainSync, useUpdateMain } from '@/lib/mainSync'
import StackLogo from '@/components/project/stackLogo'
import { Property } from '@/components/project/overviewParts'
import { InstallerFrame } from '@/components/setup/installer'
import { shownPhases } from '../../../../shared/flowTimeline'
import { ApplyCard, primaryOf, stageOf, type Landing } from '@/components/setup/applyCard'
import { ArrivalTick } from '@/components/setup/arrivalMarks'
import { useApply } from '@/components/setup/useApply'
import { Inline } from '../question/ask'
import { CardLight, SceneBlock, SceneTitle, stillMotion, useCardLight } from '@/components/ui/scene'

/** A card of the body, flat, its light under the pointer (it opens nothing: no tilt, no lift); an item of a list unless `as` says otherwise. */
function Flat({ as = 'li', className, children }: { as?: 'li' | 'div'; className?: string; children: React.ReactNode }): React.JSX.Element {
  const light = useCardLight<HTMLElement>()
  const Tag = as as 'div'
  return (
    <Tag ref={light.face as React.RefObject<HTMLDivElement>} onPointerMove={light.onPointerMove} onPointerLeave={light.onPointerLeave} data-flat className={cn('scene-card flex flex-col', className)}>
      <CardLight />
      {children}
    </Tag>
  )
}

/** A stake settled: what it was about, small, and what we decided. */
function DecidedCard({ k }: { k: SketchStake }): React.JSX.Element {
  return (
    <Flat className="gap-1 p-4">
      <span className="truncate text-xs text-muted">{k.label}</span>
      <span className="text-sm text-default">
        <Inline text={k.decided} />
      </span>
    </Flat>
  )
}

/** A part of the project: its name, what it is for, what it is made with as the overview's chips. */
function Part({ p }: { p: SketchPart }): React.JSX.Element {
  return (
    <Flat className="gap-2 p-4">
      <span className="flex flex-col gap-0.5">
        <span className="truncate text-sm font-medium text-strong">{p.name}</span>
        {p.role && <span className="text-sm text-muted">{p.role}</span>}
      </span>
      {p.stacks.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {p.stacks.map((s) => (
            <Property key={s} icon={<StackLogo stack={s} size={14} />} label={s} />
          ))}
        </span>
      )}
    </Flat>
  )
}

/**
 * The page once the setup's workflow is over (2026-11-12, the person: « laisse beaucoup à désirer, notamment sur
 * l'application des modifs et la disposition globale »), a scene since 2026-11-18; then (Theo, the same day: « dommage
 * que sur ce dernier écran ce soit tout sur une seule colonne », « mettre plus en avant le fait d'ouvrir la PR ») the
 * width of the page: a compact head — my face turning to you, « lol-overlay est prêt » writing itself, the product in a
 * line, each phase ticking itself on one line —; right under it the hero, bringing the foundation into main (its PR,
 * merged, main up to date), and the ways in beside; then a body in columns — what we decided as cards (the stakes the
 * session settled; its parts and their stacks, as it declared them), what is left for later with « En parler ».
 */
export function SetupArrival({
  project,
  title,
  flow,
  sketch,
  changed,
  applied,
  onApplied,
  onClose,
}: {
  project: Project
  title: string
  flow: Step | null
  sketch: ProjectSketch
  changed: number
  applied: string | null
  onApplied: (url: string) => void
  onClose: () => void
}): React.JSX.Element {
  const apply = useApply(project.path, onApplied)
  // The project's main against GitHub: the PR merged there, main brought up to date here (a project with a remote).
  const landing: Landing = { sync: useMainSync(apply.preview?.remote ? project.path : null, 10_000), update: useUpdateMain(project.path, project.name, false) }
  const stage = stageOf(apply, landing)
  const primary = primaryOf(apply, stage, landing)
  // Something to bring in: what the setup changed and isn't applied yet, its PR merged and main to update — or
  // brought in right here, its card kept to say so.
  const card = (changed > 0 && applied === null) || apply.way !== null || !!landing.sync?.setup?.merged || landing.update.last !== null
  const finished = !card || stage === 'updated' || stage === 'done'
  const phases = flow ? shownPhases(flow, sketch.passed).filter((p) => stateAt(flow, p.id, sketch.step, sketch.done) === 'done') : []
  // A discussion in the project, its first words written for you when it is about a point left for later.
  const discuss = (draft?: string): void => {
    navigation.current?.startDiscussion(project.path, draft)
    onClose()
  }
  const openProject = (): void => {
    navigation.current?.openProject(project.path)
    onClose()
  }
  // ↩ presses the page's filled button — the hero's while the foundation isn't in main, the first discussion once it
  // is —, from anywhere but a field, a button or an open list, which answer it themselves (the welcome's own rule).
  const enter = useRef<(() => void) | undefined>(undefined)
  enter.current = finished ? () => discuss() : primary
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement
      if (e.key !== 'Enter' || e.defaultPrevented || e.shiftKey || ['INPUT', 'TEXTAREA', 'BUTTON'].includes(el.tagName) || el.isContentEditable || el.closest('[role=listbox], [role=menu], [role=dialog]')) return
      if (!enter.current) return
      e.preventDefault()
      enter.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // What the setup decided, as the session declared it: the stakes settled, the parts and what they are made with.
  const choices = sketch.stakes.filter((k) => k.decided)
  const parts = sketch.parts.filter((p) => p.name)
  return (
    <InstallerFrame title={title} column={false} bare scene={{ entrance: true }} onEscape={onClose} buttons={undefined}>
      <div className="@container flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-[5vh] pb-10 @min-3xl:px-10">
          <header className="flex flex-col items-center gap-3 text-center">
            <JarvisMark size={48} className="scene-mascot" />
            <div className="flex flex-col items-center gap-1.5">
              <SceneTitle text={t('setupEnd.title', { name: project.name })} typing={!stillMotion()} />
              {sketch.product.pitch && <p className="scene-lead max-w-[64ch] text-md text-balance text-muted">{sketch.product.pitch}</p>}
            </div>
            {phases.length > 0 && (
              <ul className="scene-lead flex flex-wrap justify-center gap-x-4 gap-y-1.5" aria-label={t('assistant.steps')}>
                {phases.map((p, k) => (
                  <li key={p.id} className="flex items-center gap-1.5 text-sm text-muted">
                    <ArrivalTick delay={900 + k * 140} className="text-default" />
                    {p.title}
                  </li>
                ))}
              </ul>
            )}
          </header>

          <SceneBlock index={0} className="flex flex-col gap-3 pt-2">
            {card && <ApplyCard a={apply} name={project.name} stage={stage} landing={landing} primary={primary} />}
            {/* The ways in: the project, or a first discussion — filled once nothing is left to bring into main. */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="quiet" size="lg" className="arrival-press" onClick={openProject}>
                {t('setupEnd.openProject')}
              </Button>
              <Button size="lg" variant={finished ? 'primary' : 'secondary'} className="arrival-press pr-2.5" onClick={() => discuss()}>
                {t('setupEnd.firstDiscussion')}
                {finished && (
                  <Kbd aria-hidden className="ml-1">
                    ↩
                  </Kbd>
                )}
              </Button>
            </div>
          </SceneBlock>

          {(choices.length > 0 || parts.length > 0 || sketch.todo.length > 0) && (
            <SceneBlock index={1} className="grid grid-cols-1 gap-x-6 gap-y-8 pt-4 @min-3xl:grid-cols-2 @min-5xl:grid-cols-3">
              {choices.length > 0 && (
                <section className={cn('@container flex flex-col gap-2 @min-3xl:col-span-2', sketch.todo.length === 0 && '@min-5xl:col-span-3')} aria-label={t('setupEnd.decided')}>
                  <SectionHeader className="flex h-7 items-center px-0" count={choices.length}>
                    {t('setupEnd.decided')}
                  </SectionHeader>
                  <ul className="grid grid-cols-1 gap-3 @min-lg:grid-cols-2 @min-4xl:grid-cols-3">
                    {choices.map((k) => (
                      <DecidedCard key={k.label} k={k} />
                    ))}
                  </ul>
                </section>
              )}
              {/* What is left for later beside what we decided: one card, a line each, « En parler » at its end. */}
              {sketch.todo.length > 0 && (
                <section className={cn('flex flex-col gap-2 @min-3xl:col-span-2 @min-5xl:col-span-1', choices.length === 0 && '@min-5xl:col-span-3')} aria-label={t('assistant.understood.todo')}>
                  <SectionHeader className="flex h-7 items-center px-0" count={sketch.todo.length}>
                    {t('assistant.understood.todo')}
                  </SectionHeader>
                  <Flat as="div" className="py-1">
                    <ul className="flex flex-col">
                      {sketch.todo.map((x) => (
                        <li key={x} className="flex min-h-12 items-center gap-3 border-b border-subtle py-2 pr-2 pl-4 text-sm text-default last:border-b-0">
                          <StateDot state="todo" />
                          <span className="min-w-0 flex-1">
                            <Inline text={x} />
                          </span>
                          <Button variant="quiet" size="sm" className="arrival-press shrink-0" onClick={() => discuss(t('setupEnd.talkAbout', { item: x }))}>
                            <Chat />
                            {t('setupEnd.talk')}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </Flat>
                </section>
              )}
              {/* The parts across the whole width, what they are made with as chips. */}
              {parts.length > 0 && (
                <section className="@container col-span-full flex flex-col gap-2" aria-label={t('setupEnd.parts')}>
                  <SectionHeader className="flex h-7 items-center px-0" count={parts.length}>
                    {t('setupEnd.parts')}
                  </SectionHeader>
                  <ul className="grid grid-cols-1 gap-3 @min-lg:grid-cols-2 @min-4xl:grid-cols-3">
                    {parts.map((p) => (
                      <Part key={p.name} p={p} />
                    ))}
                  </ul>
                </section>
              )}
            </SceneBlock>
          )}
        </div>
      </div>
    </InstallerFrame>
  )
}
