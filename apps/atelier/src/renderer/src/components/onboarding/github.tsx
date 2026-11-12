import { useEffect, useState } from 'react'
import type { GhState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { StateLabel } from '@/components/ui/state'
import { EmptyState } from '@/components/ui/empty-state'
import { LogoGithub } from '@/components/ui/icons'
import { AccountSquare, RowGroup, SettingsRow } from '@/components/settings/section'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'

/**
 * GitHub, for now (tranche 2 replaces this file with a sign-in through the browser): connected, its account ticked;
 * not, a word that it comes soon, and the step left for later.
 */
function GitHubBody({ report }: StepBodyProps): React.JSX.Element {
  const [gh, setGh] = useState<GhState | null>(null)
  useEffect(() => {
    void window.atelier.gh().then((g) => {
      setGh(g)
      report(g.connected)
    })
  }, [])
  if (!gh)
    return (
      <RowGroup>
        <EmptyState inline>{t('onboarding.github.checking')}</EmptyState>
      </RowGroup>
    )
  if (!gh.connected)
    return (
      <RowGroup>
        <SettingsRow icon={LogoGithub} label={t('onboarding.github.none')} description={gh.installed ? t('onboarding.github.soon') : t('onboarding.github.noCli')}>
          <StateLabel state="pending" label={t('onboarding.later')} />
        </SettingsRow>
      </RowGroup>
    )
  return (
    <RowGroup>
      <SettingsRow before={<AccountSquare name={gh.account ?? ''} />} label={<span className="font-mono">{gh.account}</span>} description={gh.name || undefined}>
        <StateLabel state="done" label={t('gitHubAccount.connected')} />
      </SettingsRow>
    </RowGroup>
  )
}

export const githubStep: StepDef = {
  probe: () => window.atelier.gh().then((g) => g.connected),
  Body: GitHubBody,
}
