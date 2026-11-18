import { cn } from 'cn'
import type { OnboardingStepId } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { ArrowRight } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { LiveCard, SceneTitle } from '@/components/ui/scene'
import { OnboardingTick } from '@/components/onboarding/marks'

/** When the title starts writing on the first launch: once I am awake and looking at you (onboarding.css, `onboarding-wake`). */
const AWAKE_MS = 1150
/** How long each step's cell of the end waits after the one before to light up. */
const CELL_MS = 140

/** The filled button of a page, its ↩ on a cap. */
export function OnboardingNext({ label, onClick }: { label: string; onClick: () => void }): React.JSX.Element {
  return (
    <Button size="lg" className="onboarding-press min-w-32 pr-2.5" onClick={onClick}>
      {label}
      <Kbd aria-hidden className="ml-1">↩</Kbd>
    </Button>
  )
}

/**
 * The first moment: I am asleep in the middle of the dark, my eyes shut; I wake — a soft light comes on behind me, my
 * eyes open, blink once and turn to you, then follow the pointer —; « Bienvenue dans Jarvis » writes itself, what I do
 * in one sentence, and 'Start'. Under reduced motion, all of it simply there.
 */
export function WelcomePage({ typing, onStart }: { typing: boolean; onStart: () => void }): React.JSX.Element {
  return (
    <div className="onboarding-hello flex flex-col items-center gap-8 pt-[15vh] text-center">
      <span className="onboarding-glow relative flex">
        <JarvisMark size={96} className="scene-mascot onboarding-wake" />
      </span>
      <div className="flex flex-col items-center gap-3">
        <SceneTitle text={t('onboarding.welcome.title')} typing={typing} delay={AWAKE_MS} />
        <p className="scene-lead max-w-[46ch] text-md text-balance text-muted">{t('onboarding.welcome.lead')}</p>
      </div>
      <div className="onboarding-start pt-2">
        <OnboardingNext label={t('onboarding.start')} onClick={onStart} />
      </div>
    </div>
  )
}

/**
 * The end: my light comes on again; each step lights up in its cell, one after the other, its check drawing when it is
 * in place, 'Later' when it waits; then the one thing left, adding the first project, as a living card that grows into
 * it (`onAdd` gets the card).
 */
export function ReadyPage({
  steps,
  done,
  typing,
  onAdd,
}: {
  steps: OnboardingStepId[]
  done: Partial<Record<OnboardingStepId, boolean>>
  typing: boolean
  onAdd: (card: HTMLElement) => void
}): React.JSX.Element {
  return (
    <div className="flex w-full flex-col items-center gap-8 pt-[8vh] text-center">
      <span className="onboarding-glow onboarding-glow-late relative flex">
        <JarvisMark size={56} className="scene-mascot" />
      </span>
      <div className="flex flex-col items-center gap-2">
        <SceneTitle text={t('onboarding.ready.title')} typing={typing} />
        <p className="scene-lead max-w-[46ch] text-md text-balance text-muted">{t('onboarding.ready.lead')}</p>
      </div>
      <ul className="grid w-full grid-cols-3 gap-2">
        {steps.map((id, i) => (
          <li
            key={id}
            className={cn('onboarding-cell flex h-11 items-center gap-2.5 rounded-card border px-3 text-sm', done[id] ? 'border-normal text-strong' : 'border-subtle text-muted')}
            data-on={done[id] || undefined}
            style={{ '--i': i, '--cell': `${i * CELL_MS}ms` } as React.CSSProperties}
          >
            {done[id] ? <OnboardingTick delay={520 + i * CELL_MS} /> : <span aria-hidden className="mx-0.5 size-2 shrink-0 rounded-full border border-strong" />}
            <span className="min-w-0 flex-1 truncate text-left">{t(`onboarding.step.${id}`)}</span>
            {!done[id] && <span className="text-xs text-faint">{t('onboarding.later')}</span>}
          </li>
        ))}
      </ul>
      <div className="scene-rise w-full" style={{ '--i': steps.length + 1 } as React.CSSProperties}>
        <LiveCard autoFocus className="onboarding-add flex w-full items-center gap-4 px-5 py-5" onClick={(e) => onAdd(e.currentTarget)}>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="heading-md text-strong">{t('onboarding.ready.add')}</span>
            <span className="text-sm text-muted">{t('onboarding.ready.then')}</span>
          </span>
          <ArrowRight className="scene-go size-5 text-default" aria-hidden />
          <Kbd aria-hidden>↩</Kbd>
        </LiveCard>
      </div>
    </div>
  )
}
