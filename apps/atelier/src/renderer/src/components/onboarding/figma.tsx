import { useEffect, useState } from 'react'
import type { FigmaAccount } from '../../../../shared/figma'
import { t } from '../../../../shared/i18n'
import { StateLabel } from '@/components/ui/state'
import { EmptyState } from '@/components/ui/empty-state'
import { LogoFigma } from '@/components/ui/icons'
import { AccountSquare, RowGroup, SettingsRow } from '@/components/settings/section'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'

/**
 * Figma, for now (tranche 3 replaces this file): the accounts Jarvis already has, ticked; none, a word that it comes
 * soon, and the step left for later.
 */
function FigmaBody({ report }: StepBodyProps): React.JSX.Element {
  const [accounts, setAccounts] = useState<FigmaAccount[] | null>(null)
  useEffect(() => {
    void window.atelier.figmaAccounts().then((l) => {
      setAccounts(l)
      report(l.length > 0)
    })
  }, [])
  return (
    <RowGroup>
      {accounts === null && <EmptyState inline>{t('onboarding.figma.checking')}</EmptyState>}
      {accounts?.length === 0 && (
        <SettingsRow icon={LogoFigma} label={t('onboarding.figma.none')} description={t('onboarding.figma.soon')}>
          <StateLabel state="pending" label={t('onboarding.later')} />
        </SettingsRow>
      )}
      {accounts?.map((x) => (
        <SettingsRow key={x.id} before={<AccountSquare name={x.name} />} label={x.name}>
          <StateLabel state="done" label={t('gitHubAccount.connected')} />
        </SettingsRow>
      ))}
    </RowGroup>
  )
}

export const figmaStep: StepDef = {
  probe: () => window.atelier.figmaAccounts().then((l) => l.length > 0),
  Body: FigmaBody,
}
