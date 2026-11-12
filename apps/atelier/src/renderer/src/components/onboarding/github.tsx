import { useEffect, useState } from 'react'
import type { GhState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LogoGithub } from '@/components/ui/icons'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import { GhLoginCode, useGhWebLogin } from '@/components/settings/githubWebLogin'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'
import { OnboardingStatus, OnboardingTick } from '@/components/onboarding/marks'
import ServiceMark from '@/components/project/serviceMark'

/** Done: an account, with the rights the chain needs. */
const ready = (g: GhState): boolean => g.connected && g.missing.length === 0

/** The account, as GitHub shows it: its picture (else its initial), its name, @login; the check draws itself once it is all there. */
function GitHubIdentity({ gh }: { gh: GhState }): React.JSX.Element {
  const name = gh.name || gh.account || ''
  return (
    <div className="onboarding-rise flex items-center gap-4">
      <Avatar name={name} src={gh.avatar || githubPicture(gh.account)} size={48} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-md font-medium text-strong">{name}</span>
        <span className="truncate font-mono text-xs text-muted">@{gh.account}</span>
      </div>
      {ready(gh) ? (
        <span className="flex items-center gap-2 text-xs text-muted">
          {t('gitHubAccount.connected')}
          <OnboardingTick delay={200} className="size-4" />
        </span>
      ) : (
        <OnboardingStatus state="waiting" label={t('gitHubAccount.missingRights')} />
      )}
    </div>
  )
}

/**
 * GitHub, signed in from here, through the person's browser (main/githubLogin.ts): 'Sign in with GitHub', then the
 * one-time code to paste on the page I opened, then the account, its picture and name, ticked. An account without the
 * rights the chain needs gets them the same way. No GitHub CLI: the tools step installs it.
 */
function GitHubBody({ report }: StepBodyProps): React.JSX.Element {
  const [gh, setGh] = useState<GhState | null>(null)
  const take = (g: GhState): void => {
    setGh(g)
    report(ready(g))
  }
  useEffect(() => void window.atelier.gh().then(take), [])
  const login = useGhWebLogin((g) => (g ? take(g) : void window.atelier.gh().then(take)))

  if (!gh)
    return (
      <RowGroup>
        <EmptyState inline>{t('onboarding.github.checking')}</EmptyState>
      </RowGroup>
    )
  if (!gh.installed)
    return (
      <RowGroup>
        <SettingsRow icon={LogoGithub} label={t('onboarding.github.noCli')} description={t('onboarding.github.installFirst')}>
          <OnboardingStatus state="waiting" label={t('settings.absent')} />
        </SettingsRow>
      </RowGroup>
    )
  if (login.live) return <GhLoginCode login={login} />
  if (ready(gh))
    return (
      <div className="flex flex-col gap-4">
        <GitHubIdentity gh={gh} />
        <span className="onboarding-rise text-sm text-muted" style={{ '--i': 1 } as React.CSSProperties}>
          {t('onboarding.github.hello', { name: (gh.name || gh.account || '').split(' ')[0] })}
        </span>
      </div>
    )
  return (
    <div className="flex flex-col gap-5">
      {gh.connected && (
        <>
          <GitHubIdentity gh={gh} />
          <span className="text-sm text-muted">{t('onboarding.github.rights', { scopes: gh.missing.join(', ') })}</span>
        </>
      )}
      <span className="onboarding-rise flex flex-col items-start gap-2">
        <Button size="lg" className="onboarding-press" onClick={login.start}>
          <LogoGithub />
          {gh.connected ? t('onboarding.github.grant') : t('gitHubLogin.signIn')}
        </Button>
        <span className={login.failure ? 'text-xs text-danger-text' : 'text-xs text-muted'}>{login.failure ?? t('onboarding.github.how')}</span>
      </span>
    </div>
  )
}

export const githubStep: StepDef = {
  brand: <ServiceMark icon="siGithub" tint="var(--text-strong)" />,
  probe: () => window.atelier.gh().then(ready),
  Body: GitHubBody,
}
