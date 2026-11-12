// The end of a setup: the project ready, what it wrote put where it belongs, what is left for later, the first discussion.
import { useEffect, useRef } from 'react'
import type { Project } from '../../../../shared/types'
import type { ProjectSketch } from '../../../../shared/sketch'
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
import { InstallerFrame } from '@/components/setup/installer'
import { shownPhases } from '@/components/setup/flowColumn'
import { ApplyCard, primaryOf } from '@/components/setup/applyCard'
import { ArrivalTick } from '@/components/setup/arrivalMarks'
import { useApply } from '@/components/setup/useApply'
import { Inline } from '../question/ask'

const rise = (i: number): React.CSSProperties => ({ '--i': i }) as React.CSSProperties

/**
 * The page once the setup's workflow is over (2026-11-12, the person: « laisse beaucoup à désirer, notamment sur
 * l'application des modifs et la disposition globale »): one calm column in the middle, as the welcome's — no step
 * column, it would say a second time what the line of checks says —; my face, « lol-overlay est prêt », each phase of the
 * workflow ticking itself in turn; the card that puts what I wrote on GitHub (or opens its pull request), each step live;
 * what is left for later, each with « En parler », which opens a discussion on it; then the first discussion.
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
  // Something to apply: what the setup changed and isn't applied yet — or applied right here, its card kept to say so.
  const card = (changed > 0 && applied === null) || apply.way !== null
  // Launched here, it is applied once its last step is done — the branch merged on the Mac by its first step leaves no
  // change to count, the code not yet pushed.
  const unapplied = apply.way !== null ? apply.phase !== 'done' : changed > 0 && applied === null
  const phases = flow ? shownPhases(flow, sketch.passed).filter((p) => stateAt(flow, p.id, sketch.step, sketch.done) === 'done') : []
  // A discussion in the project, its first words written for you when it is about a point left for later.
  const discuss = (draft?: string): void => {
    navigation.current?.startDiscussion(project.path, draft)
    onClose()
  }
  // ↩ presses the page's filled button — the card's while it waits, the first discussion once applied —, from anywhere
  // but a field, a button or an open list, which answer it themselves (the welcome's own rule).
  const enter = useRef<(() => void) | undefined>(undefined)
  enter.current = unapplied ? primaryOf(apply) : () => discuss()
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
  return (
    <InstallerFrame title={title} column={false} onEscape={onClose} buttons={undefined}>
      <div className="flex flex-col items-center gap-10 pt-[6vh] pb-6">
        <header className="flex flex-col items-center gap-5 text-center">
          <JarvisMark size={56} className="arrival-rise" />
          <h1 className="arrival-rise heading-xl text-strong" style={rise(1)}>
            {t('setupEnd.title', { name: project.name })}
          </h1>
          {phases.length > 0 && (
            <ul className="arrival-rise flex flex-wrap justify-center gap-x-5 gap-y-2" style={rise(2)} aria-label={t('assistant.steps')}>
              {phases.map((p, i) => (
                <li key={p.id} className="flex items-center gap-1.5 text-sm text-muted">
                  <ArrivalTick delay={360 + i * 140} />
                  {p.title}
                </li>
              ))}
            </ul>
          )}
        </header>

        {card && (
          <div className="arrival-rise w-full" style={rise(3)}>
            <ApplyCard a={apply} name={project.name} />
          </div>
        )}

        {sketch.todo.length > 0 && (
          <section className="arrival-rise flex w-full flex-col gap-1" style={rise(4)}>
            <SectionHeader className="flex h-7 items-center px-0" count={sketch.todo.length}>
              {t('assistant.understood.todo')}
            </SectionHeader>
            <ul className="flex flex-col">
              {sketch.todo.map((x) => (
                <li key={x} className="group flex min-h-10 items-center gap-3 border-b border-subtle py-1.5 text-sm text-default last:border-b-0">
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
          </section>
        )}

        <div className="arrival-rise pt-2" style={rise(5)}>
          <Button size="lg" variant={unapplied ? 'secondary' : 'primary'} className="arrival-press pr-2.5" onClick={() => discuss()}>
            {t('setupEnd.firstDiscussion')}
            {!unapplied && (
              <Kbd aria-hidden className="ml-1">
                ↩
              </Kbd>
            )}
          </Button>
        </div>
      </div>
    </InstallerFrame>
  )
}
