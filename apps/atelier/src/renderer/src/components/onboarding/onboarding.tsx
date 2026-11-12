import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ONBOARDING_STEPS, canSkip, stepAfter, stepBefore, type OnboardingStepId } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Pressable } from '@/components/ui/pressable'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { OnboardingLink, OnboardingTick } from '@/components/onboarding/marks'
import type { StepDef } from '@/components/onboarding/step'
import { toolsStep } from '@/components/onboarding/tools'
import { claudeStep } from '@/components/onboarding/claude'
import { githubStep } from '@/components/onboarding/github'
import { figmaStep } from '@/components/onboarding/figma'
import { mcpStep } from '@/components/onboarding/mcp'
import { projectsStep } from '@/components/onboarding/projects'
import './onboarding.css'

type Middle = Exclude<OnboardingStepId, 'welcome' | 'ready'>

/** The pages between the welcome and the end; a tranche to come replaces its step's file, nothing here. */
const STEPS: Record<Middle, StepDef> = { tools: toolsStep, claude: claudeStep, github: githubStep, figma: figmaStep, mcp: mcpStep, projects: projectsStep }
const MIDDLE = ONBOARDING_STEPS.filter((id): id is Middle => id in STEPS)
/** How long a step takes to leave before the next one comes (onboarding.css, `onboarding-out`). */
const LEAVE_MS = 160
const stillMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** The filled button of a page, its ↩ on a cap. */
function OnboardingNext({ label, onClick }: { label: string; onClick: () => void }): React.JSX.Element {
  return (
    <Button size="lg" className="onboarding-press min-w-32 pr-2.5" onClick={onClick}>
      {label}
      <Kbd aria-hidden className="ml-1">↩</Kbd>
    </Button>
  )
}

/** The eight steps as thin segments at the window's top, filled up to where you stand; each one a way back to its step. */
function OnboardingProgress({ at, go }: { at: OnboardingStepId; go: (id: OnboardingStepId) => void }): React.JSX.Element {
  const k = ONBOARDING_STEPS.indexOf(at)
  return (
    <nav aria-label={t('assistant.steps')} className="flex items-center gap-1.5" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
      {ONBOARDING_STEPS.map((id, i) => (
        <Pressable key={id} title={t(`onboarding.step.${id}`)} aria-current={id === at ? 'step' : undefined} onClick={() => go(id)} className="flex h-6 w-8 items-center outline-none focus-visible:opacity-70">
          <span className="onboarding-segment w-full" data-on={i <= k ? '' : undefined}>
            <span />
          </span>
        </Pressable>
      ))}
    </nav>
  )
}

/**
 * Jarvis's welcome, at first launch (shared/onboarding.ts): the whole window, edge to edge, one step a page in a calm
 * column in the middle — what Jarvis is, the tools, Claude, GitHub, Figma, the MCP tools, your projects, ready —, the
 * progress as thin segments at the top beside the Mac's buttons. A step already satisfied says so and you just go on;
 * any but the first can wait ('Later', Esc). Enter goes on. Finished or left, it is remembered (`onboarding.finish`),
 * and ⌘K brings it back.
 */
export function Onboarding({ onClose, onAddProject }: { onClose: () => void; onAddProject: () => void }): React.JSX.Element {
  const [at, setAt] = useState<OnboardingStepId>('welcome')
  const [leaving, setLeaving] = useState(false)
  const [done, setDone] = useState<Partial<Record<OnboardingStepId, boolean>>>({})
  const report = (id: OnboardingStepId) => (ok: boolean) => setDone((d) => (d[id] === ok ? d : { ...d, [id]: ok }))
  // Each step read once at start: one already satisfied says so when you reach it.
  useEffect(() => {
    for (const id of MIDDLE) void STEPS[id].probe?.().then(report(id)).catch(() => undefined)
  }, [])

  // The step on screen leaves first, then the next one comes.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const go = (id: OnboardingStepId): void => {
    if (id === at || timer.current) return
    if (stillMotion()) return setAt(id)
    setLeaving(true)
    timer.current = setTimeout(() => {
      timer.current = null
      setLeaving(false)
      setAt(id)
    }, LEAVE_MS)
  }
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
  const leave = (then?: () => void): void => {
    void window.atelier.onboarding.finish()
    onClose()
    then?.()
  }
  const next = (): void => (at === 'ready' ? leave(onAddProject) : go(stepAfter(at)))
  const skip = (): void => (at === 'ready' ? leave() : canSkip(at) ? go(stepAfter(at)) : undefined)

  // ↩ goes on, Esc leaves the step for later — not while typing, nor on a button that answers ↩ itself.
  const keys = useRef({ next, skip })
  keys.current = { next, skip }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement
      if (e.defaultPrevented || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable) return
      if (e.key === 'Enter' && el.tagName !== 'BUTTON') (e.preventDefault(), keys.current.next())
      else if (e.key === 'Escape') (e.preventDefault(), keys.current.skip())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const back = at === 'welcome' ? null : (
    <Button variant="quiet" size="lg" className="onboarding-press" onClick={() => go(stepBefore(at))}>
      {t('assistant.back')}
    </Button>
  )

  let page: React.ReactNode
  if (at === 'welcome')
    page = (
      <div className="flex flex-col items-center gap-8 pt-[16vh] text-center">
        <JarvisMark size={72} className="onboarding-rise" />
        <div className="onboarding-rise flex flex-col gap-3" style={{ '--i': 1 } as React.CSSProperties}>
          <h1 className="heading-xl text-strong">{t('onboarding.welcome.title')}</h1>
          <p className="max-w-[44ch] text-md text-muted">{t('onboarding.welcome.lead')}</p>
        </div>
        <div className="onboarding-rise pt-2" style={{ '--i': 2 } as React.CSSProperties}>
          <OnboardingNext label={t('onboarding.start')} onClick={next} />
        </div>
      </div>
    )
  else if (at === 'ready')
    page = (
      <div className="flex flex-col items-center gap-8 pt-[12vh]">
        <JarvisMark size={56} className="onboarding-rise" />
        <div className="onboarding-rise flex flex-col items-center gap-3 text-center" style={{ '--i': 1 } as React.CSSProperties}>
          <h1 className="heading-xl text-strong">{t('onboarding.ready.title')}</h1>
          <p className="max-w-[44ch] text-md text-muted">{t('onboarding.ready.lead')}</p>
        </div>
        {/* What is in place ticks itself, one after the other; what waits for later says so. */}
        <ul className="flex w-full max-w-xs flex-col">
          {MIDDLE.map((id, i) => (
            <li key={id} className="onboarding-rise flex h-9 items-center gap-3 text-sm" style={{ '--i': i + 2 } as React.CSSProperties}>
              {done[id] ? <OnboardingTick delay={300 + i * 110} /> : <span aria-hidden className="mx-1 size-1.5 shrink-0 rounded-full border border-strong" />}
              <span className={cn('min-w-0 flex-1 truncate', done[id] ? 'text-default' : 'text-muted')}>{t(`onboarding.step.${id}`)}</span>
              {!done[id] && <span className="text-xs text-faint">{t('onboarding.later')}</span>}
            </li>
          ))}
        </ul>
        <div className="onboarding-rise flex flex-col items-center gap-2 pt-2" style={{ '--i': MIDDLE.length + 2 } as React.CSSProperties}>
          <OnboardingNext label={t('onboarding.ready.add')} onClick={next} />
          <Button variant="quiet" size="sm" className="onboarding-press" onClick={() => leave()}>
            {t('onboarding.later')}
          </Button>
        </div>
      </div>
    )
  else {
    const { Body, brand } = STEPS[at]
    const ok = !!done[at]
    page = (
      <div className="flex flex-col gap-8 pt-[10vh]">
        {brand && <OnboardingLink brand={brand} on={ok} />}
        <div className="flex flex-col gap-2">
          <span className="text-xs text-faint tabular-nums">{t('onboarding.position', { n: ONBOARDING_STEPS.indexOf(at) + 1, of: ONBOARDING_STEPS.length })}</span>
          <h1 className="flex items-center gap-2.5 heading-xl text-strong">
            {brand && <span className="flex [&>img]:h-5 [&>svg]:h-5">{brand}</span>}
            {t(`onboarding.${at}.title`)}
          </h1>
          <p className="text-md text-muted">{t(`onboarding.${at}.lead`)}</p>
        </div>
        <Body key={at} report={report(at)} />
        <div className="flex items-center gap-2 pt-2">
          {back}
          <span className="flex-1" />
          {ok ? (
            <OnboardingNext label={t('assistant.next')} onClick={next} />
          ) : (
            <Button variant="secondary" size="lg" className="onboarding-press" onClick={skip}>
              {t('onboarding.later')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-pane">
      {/* The Mac's three buttons sit at the left of this band, which drags the window; the progress in its middle. */}
      <div className="flex h-12 shrink-0 items-center justify-center" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <OnboardingProgress at={at} go={go} />
      </div>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-16">
        <div key={at} className={cn('mx-auto w-full max-w-xl', leaving ? 'onboarding-leaving' : 'onboarding-step')}>
          {page}
        </div>
      </main>
    </div>
  )
}
