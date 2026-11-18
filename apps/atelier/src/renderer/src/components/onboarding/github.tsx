import { useEffect, useState } from 'react'
import type { GhState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { LogoGithub } from '@/components/ui/icons'
import { GhLoginCode, useGhWebLogin } from '@/components/settings/githubWebLogin'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'
import { AccountCard } from '@/components/onboarding/marks'
import ServiceMark from '@/components/project/serviceMark'

/** Done: an account, with the rights the chain needs. */
const ready = (g: GhState): boolean => g.connected && g.missing.length === 0
const GITHUB = <ServiceMark icon="siGithub" tint="var(--text-strong)" size={24} />

/**
 * GitHub, signed in from here, through the person's browser (main/githubLogin.ts), as one living card that turns over
 * at each answer: while I look; not connected, 'Sign in with GitHub' on it, then the one-time code to paste on the page
 * I opened; connected, the account — its picture, its name, @login — and « Connecté ». An account without the rights the
 * chain needs gets them the same way. No GitHub CLI: the tools step installs it.
 */
function GitHubBody({ report }: StepBodyProps): React.JSX.Element {
  const [gh, setGh] = useState<GhState | null>(null)
  const take = (g: GhState): void => {
    setGh(g)
    report(ready(g))
  }
  useEffect(() => void window.atelier.gh().then(take), [])
  const login = useGhWebLogin((g) => (g ? take(g) : void window.atelier.gh().then(take)))

  let card: React.ReactNode
  if (!gh) card = <AccountCard key={0} face="checking" before={GITHUB} name="GitHub" detail={t('onboarding.github.checking')} state="checking" />
  else if (!gh.installed)
    card = <AccountCard key={0} face="nocli" before={GITHUB} name={t('onboarding.github.noCli')} detail={t('onboarding.github.installFirst')} state="off" status={t('settings.absent')} />
  else {
    const name = gh.name || gh.account || ''
    const action = ready(gh) ? null : login.live ? (
      <GhLoginCode login={login} />
    ) : (
      <>
        {gh.connected && <span className="text-sm text-default">{t('onboarding.github.rights', { scopes: gh.missing.join(', ') })}</span>}
        <Button size="lg" className="onboarding-press" onClick={login.start}>
          <LogoGithub />
          {gh.connected ? t('onboarding.github.grant') : t('gitHubLogin.signIn')}
        </Button>
        <span className={login.failure ? 'text-xs text-danger-text' : 'text-xs text-muted'}>{login.failure ?? t('onboarding.github.how')}</span>
      </>
    )
    card = gh.connected ? (
      <AccountCard
        key={0}
        face={`${gh.account}:${ready(gh)}`}
        before={<Avatar name={name} src={gh.avatar || githubPicture(gh.account)} size={40} />}
        name={name}
        detail={<span className="font-mono">@{gh.account}</span>}
        state={ready(gh) ? 'on' : 'off'}
        status={ready(gh) ? undefined : t('gitHubAccount.missingRights')}
      >
        {action}
      </AccountCard>
    ) : (
      <AccountCard key={0} face="off" before={GITHUB} name="GitHub" detail={t('gitHubAccount.noAccount')} state="off" status={t('gitHubAccount.disconnected')}>
        {action}
      </AccountCard>
    )
  }
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full">{card}</div>
      {gh && ready(gh) && <span className="scene-arrive text-sm text-muted">{t('onboarding.github.hello', { name: (gh.name || gh.account || '').split(' ')[0] })}</span>}
    </div>
  )
}

export const githubStep: StepDef = {
  brand: <ServiceMark icon="siGithub" tint="var(--text-strong)" />,
  probe: () => window.atelier.gh().then(ready),
  Body: GitHubBody,
}
