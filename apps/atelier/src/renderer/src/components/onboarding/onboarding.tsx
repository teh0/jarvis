import { useEffect, useState } from 'react'
import { ONBOARDING_STEPS, canSkip, stepAfter, stepBefore, stepLooks, type OnboardingStepId } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Check } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { PageHeader } from '@/components/ui/section-header'
import { CheckList, CheckRow } from '@/components/ui/check-list'
import { InstallerButtons, InstallerFrame } from '@/components/setup/installer'
import type { StepDef } from '@/components/onboarding/step'
import { toolsStep } from '@/components/onboarding/tools'
import { claudeStep } from '@/components/onboarding/claude'
import { githubStep } from '@/components/onboarding/github'
import { figmaStep } from '@/components/onboarding/figma'
import { mcpStep } from '@/components/onboarding/mcp'
import { projectsStep } from '@/components/onboarding/projects'

type Middle = Exclude<OnboardingStepId, 'welcome' | 'ready'>

/** The pages between the welcome and the end; a tranche to come replaces its step's file, nothing here. */
const STEPS: Record<Middle, StepDef> = { tools: toolsStep, claude: claudeStep, github: githubStep, figma: figmaStep, mcp: mcpStep, projects: projectsStep }
const MIDDLE = ONBOARDING_STEPS.filter((id): id is Middle => id in STEPS)

/** ↩ on a filled button: what Enter does here. */
function Primary({ label, onClick }: { label: string; onClick: () => void }): React.JSX.Element {
  return (
    <Button size="sm" className="min-w-24 pr-2" onClick={onClick}>
      {label}
      <Kbd aria-hidden className="ml-1">↩</Kbd>
    </Button>
  )
}

/**
 * Jarvis's welcome, at first launch (shared/onboarding.ts): the installer's frame (setup/installer.tsx) over the whole
 * window, one step a page — what Jarvis is, the tools, Claude, GitHub, Figma, the MCP tools, your projects, ready. A
 * step already satisfied is ticked in the column and you just go on; any but the first can wait ('Later'). Finished
 * or left, it is remembered (`onboarding.finish`), and ⌘K brings it back.
 */
export function Onboarding({ onClose, onAddProject }: { onClose: () => void; onAddProject: () => void }): React.JSX.Element {
  const [at, setAt] = useState<OnboardingStepId>('welcome')
  const [done, setDone] = useState<Partial<Record<OnboardingStepId, boolean>>>({})
  const report = (id: OnboardingStepId) => (ok: boolean) => setDone((d) => (d[id] === ok ? d : { ...d, [id]: ok }))
  // Each step read once at start, for its check in the column.
  useEffect(() => {
    for (const id of MIDDLE) void STEPS[id].probe?.().then(report(id)).catch(() => undefined)
  }, [])

  const leave = (then?: () => void): void => {
    void window.atelier.onboarding.finish()
    onClose()
    then?.()
  }
  const looks = stepLooks(at, done)
  const steps = ONBOARDING_STEPS.map((id) => ({ name: t(`onboarding.step.${id}`), look: looks[id], onGo: id === at ? undefined : () => setAt(id) }))
  const next = (): void => setAt(stepAfter(at))
  const back = (): void => setAt(stepBefore(at))
  const position = t('onboarding.position', { n: ONBOARDING_STEPS.indexOf(at) + 1, of: ONBOARDING_STEPS.length })

  let page: React.ReactNode
  if (at === 'welcome')
    page = (
      <InstallerFrame title={t('onboarding.title')} steps={steps} hint={position} onEnter={next} buttons={<Primary label={t('onboarding.start')} onClick={next} />}>
        <div className="flex max-w-[60ch] flex-col gap-6 pt-2">
          <JarvisMark size={56} />
          <div className="flex flex-col gap-1.5">
            <h2 className="heading-lg text-strong">{t('onboarding.welcome.title')}</h2>
            <p className="text-sm text-muted">{t('onboarding.welcome.lead')}</p>
          </div>
        </div>
      </InstallerFrame>
    )
  else if (at === 'ready')
    page = (
      <InstallerFrame
        title={t('onboarding.title')}
        steps={steps}
        hint={position}
        onEnter={() => leave(onAddProject)}
        buttons={
          <>
            <Button variant="quiet" size="sm" onClick={back}>
              {t('assistant.back')}
            </Button>
            <Button variant="quiet" size="sm" onClick={() => leave()}>
              {t('onboarding.later')}
            </Button>
            <Primary label={t('onboarding.ready.add')} onClick={() => leave(onAddProject)} />
          </>
        }
      >
        <div className="flex flex-col gap-6 pt-2">
          <span className="flex size-12 items-center justify-center bg-success text-bg-frame">
            <Check className="size-7" aria-hidden />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2 className="heading-lg text-strong">{t('onboarding.ready.title')}</h2>
            <p className="text-sm text-muted">{t('onboarding.ready.lead')}</p>
          </div>
          {/* What is in place, ticked; what waits for later, open. */}
          <CheckList>
            {MIDDLE.map((id) => (
              <CheckRow key={id} state={done[id] ? 'done' : 'todo'} fact={done[id] ? undefined : <span className="text-muted">{t('onboarding.later')}</span>}>
                {t(`onboarding.step.${id}`)}
              </CheckRow>
            ))}
          </CheckList>
        </div>
      </InstallerFrame>
    )
  else {
    const { Body } = STEPS[at]
    const ok = !!done[at]
    page = (
      <InstallerFrame
        title={t('onboarding.title')}
        steps={steps}
        heading={t(`onboarding.${at}.title`)}
        lead={t(`onboarding.${at}.lead`)}
        hint={position}
        onEnter={next}
        buttons={
          ok || !canSkip(at) ? (
            <InstallerButtons onBack={back} onNext={next} />
          ) : (
            <>
              <Button variant="quiet" size="sm" onClick={back}>
                {t('assistant.back')}
              </Button>
              <Button variant="secondary" size="sm" onClick={next}>
                {t('onboarding.later')}
              </Button>
            </>
          )
        }
      >
        <Body key={at} report={report(at)} />
      </InstallerFrame>
    )
  }

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-base-lowest">
      {/* The Mac's three buttons sit on this band, which drags the window. */}
      <div aria-hidden className="h-10 shrink-0" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />
      <div className="mx-2 mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-region bg-pane">
        <PageHeader size="shell" mark={<JarvisMark size={20} />} title={t('onboarding.title')} />
        {page}
      </div>
    </div>
  )
}
