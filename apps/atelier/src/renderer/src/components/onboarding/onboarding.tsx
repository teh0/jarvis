import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ONBOARDING_STEPS, canSkip, stepAfter, stepBefore, type OnboardingStepId } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { growCard, Scene, SceneTitle, SceneTrail, stillMotion } from '@/components/ui/scene'
import { OnboardingLink } from '@/components/onboarding/marks'
import { OnboardingNext, ReadyPage, WelcomePage } from '@/components/onboarding/ends'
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
/** How long a page takes to leave before the next one comes (onboarding.css, `onboarding-out`). */
const LEAVE_MS = 140
/** How long the welcome takes to fade into the home (onboarding.css, `onboarding-close`). */
const CLOSE_MS = 320

/** How a page comes: rising after a step forward, sliding in from the left after one back, or simply there. */
type Motion = 'forward' | 'back' | 'still'

/**
 * Jarvis's welcome, at first launch (shared/onboarding.ts), as one scene from edge to edge (Theo, 2026-11-18: « ça peut
 * très bien s'appliquer sur le tunnel du début »): the scene's ground under every page, the trail of the eight steps at
 * the top beside the Mac's buttons (a click goes to any). The first moment, I wake; then each step a page in the middle —
 * my face (joined to the service's mark when it is one), its title writing itself, one line, then what it holds, redrawn
 * in the scene's words —; the end lights up what is in place and grows into adding the first project. A step already
 * satisfied says so and you just go on; any but the first can wait ('Later', Esc). Enter goes on. Finished or left, it
 * is remembered (`onboarding.finish`), and ⌘K brings it back.
 */
export function Onboarding({ onClose, onAddProject }: { onClose: () => void; onAddProject: () => void }): React.JSX.Element {
  const [at, setAt] = useState<OnboardingStepId>('welcome')
  const [motion, setMotion] = useState<Motion>('forward')
  const [leaving, setLeaving] = useState(false)
  const [closing, setClosing] = useState(false)
  const [done, setDone] = useState<Partial<Record<OnboardingStepId, boolean>>>({})
  const report = (id: OnboardingStepId) => (ok: boolean) => setDone((d) => (d[id] === ok ? d : { ...d, [id]: ok }))
  // Each step read once at start: one already satisfied says so when you reach it.
  useEffect(() => {
    for (const id of MIDDLE) void STEPS[id].probe?.().then(report(id)).catch(() => undefined)
  }, [])
  const stage = useRef<HTMLDivElement>(null)

  // The page on screen leaves first, then the next one comes: rising when it is ahead, from the left when behind.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const go = (id: OnboardingStepId): void => {
    if (id === at || timer.current || closing) return
    const how: Motion = ONBOARDING_STEPS.indexOf(id) > ONBOARDING_STEPS.indexOf(at) ? 'forward' : 'back'
    if (stillMotion()) return (setMotion('still'), setAt(id))
    setLeaving(true)
    timer.current = setTimeout(() => {
      timer.current = null
      setLeaving(false)
      setMotion(how)
      setAt(id)
    }, LEAVE_MS)
  }
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
  // Finished or left: remembered at once; the scene fades into the home — or, adding a project, the card grown over it goes.
  const leave = (then?: () => void, fade = true): void => {
    if (closing) return
    void window.atelier.onboarding.finish()
    const end = (): void => (onClose(), then?.())
    if (!fade || stillMotion()) return end()
    setClosing(true)
    timer.current = setTimeout(end, CLOSE_MS)
  }
  const add = (card: HTMLElement | null): void => {
    if (closing) return
    setClosing(true)
    void growCard(card, stage.current).then(() => (onClose(), onAddProject()))
  }
  const next = (): void => (at === 'ready' ? add(stage.current?.querySelector<HTMLElement>('.onboarding-add') ?? null) : go(stepAfter(at)))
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

  const typing = motion === 'forward' && !stillMotion()
  const ok = at !== 'welcome' && at !== 'ready' && !!done[at]

  let page: React.ReactNode
  if (at === 'welcome') page = <WelcomePage typing={typing} onStart={next} />
  else if (at === 'ready') page = <ReadyPage steps={MIDDLE} done={done} typing={typing} onAdd={add} />
  else {
    const { Body, brand } = STEPS[at]
    page = (
      <>
        <header className="flex flex-col items-center gap-4 pt-[6vh] text-center">
          {brand ? <OnboardingLink brand={brand} on={ok} /> : <JarvisMark size={40} className="scene-mascot" />}
          <div className="flex flex-col items-center gap-2">
            <SceneTitle text={t(`onboarding.${at}.title`)} typing={typing} />
            <p className="scene-lead max-w-[52ch] text-md text-balance text-muted">{t(`onboarding.${at}.lead`)}</p>
          </div>
        </header>
        <div className="mt-8 w-full">
          <Body key={at} report={report(at)} />
        </div>
      </>
    )
  }

  return (
    <div className={cn('absolute inset-0 z-40 flex flex-col bg-pane', closing && 'onboarding-closing')}>
      <Scene ref={stage} entrance className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* The Mac's three buttons sit at the left of this band, which drags the window; the trail in its middle. */}
        <div className="flex h-12 shrink-0 items-center justify-center" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
          <span style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <SceneTrail steps={ONBOARDING_STEPS.map((id) => ({ id, name: t(`onboarding.step.${id}`), onGo: () => go(id) }))} at={at} label={t('assistant.steps')} />
          </span>
        </div>
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6">
          <div
            key={at}
            className={cn(
              'mx-auto flex w-full max-w-xl flex-col items-center pb-12',
              leaving ? 'onboarding-leaving' : motion === 'forward' ? 'scene-arrive-page' : motion === 'back' && 'scene-back-page onboarding-back',
            )}
          >
            {page}
          </div>
        </main>
        {at !== 'welcome' && (
          <footer className="flex h-14 shrink-0 items-center gap-3 border-t border-subtle px-5">
            <span className="flex items-center gap-1.5 text-sm text-muted">
              <Kbd>↩</Kbd>
              <span className="mr-2">{at === 'ready' ? t('onboarding.ready.add') : t('assistant.next')}</span>
              <Kbd>{t('onboarding.escape')}</Kbd>
              <span>{t('onboarding.later')}</span>
            </span>
            <span className="flex-1" />
            <Button variant="quiet" size="lg" className="onboarding-press" onClick={() => go(stepBefore(at))}>
              {t('assistant.back')}
            </Button>
            {at === 'ready' ? (
              <Button variant="secondary" size="lg" className="onboarding-press" onClick={() => leave()}>
                {t('onboarding.later')}
              </Button>
            ) : ok ? (
              <OnboardingNext label={t('assistant.next')} onClick={next} />
            ) : (
              <Button variant="secondary" size="lg" className="onboarding-press" onClick={skip}>
                {t('onboarding.later')}
              </Button>
            )}
          </footer>
        )}
      </Scene>
    </div>
  )
}
