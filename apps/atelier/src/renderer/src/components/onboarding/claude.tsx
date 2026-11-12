import { useEffect } from 'react'
import type { ClaudeAccountView } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Login } from '@/components/ui/icons'
import { AccountSquare, RowGroup, SettingsRow } from '@/components/settings/section'
import { LoginWaiting, loginEndedText, useClaudeAccounts } from '@/components/settings/claudeAccounts'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'
import { OnboardingStatus } from '@/components/onboarding/marks'
import ServiceMark from '@/components/project/serviceMark'

/** Signed in: an account logged in that Claude didn't refuse. */
const signedIn = (list: ClaudeAccountView[], lost: string | null): boolean => list.some((x) => x.loggedIn && x.slug !== lost)

/**
 * Claude: the account the sessions run on, as Settings › Accounts shows it, ticked once signed in; else 'Sign in',
 * through the browser — the account the Mac knew logged back in, or a new one (settings/claudeAccounts.tsx).
 */
function ClaudeBody({ report }: StepBodyProps): React.JSX.Element {
  const a = useClaudeAccounts(true)
  const done = a.list !== null && signedIn(a.list, a.lost)
  useEffect(() => {
    if (a.list) report(done)
  }, [a.list, done])

  if (a.list === null)
    return (
      <RowGroup>
        <EmptyState inline>{t('onboarding.claude.checking')}</EmptyState>
      </RowGroup>
    )
  const shown = a.list.filter((x) => x.loggedIn || x.email)
  // Logged out where it was: logged back in there; none at all: a new one.
  const known = a.list.find((x) => !x.loggedIn || x.slug === a.lost)
  const signIn = (): void => (known ? a.reconnect(known.slug) : a.add())
  const ended = loginEndedText(a.login)
  return (
    <div className="flex flex-col gap-3">
      {shown.length > 0 && (
        <RowGroup>
          {shown.map((x) => (
            <SettingsRow key={x.slug || 'mac'} before={<AccountSquare name={x.email || '?'} />} label={x.email || t('footer.accounts.unknown')} description={x.plan ? x.plan[0].toUpperCase() + x.plan.slice(1) : undefined}>
              {x.loggedIn && x.slug !== a.lost ? (
                <OnboardingStatus state="done" label={t('gitHubAccount.connected')} />
              ) : (
                <OnboardingStatus state="waiting" label={t('gitHubAccount.disconnected')} />
              )}
            </SettingsRow>
          ))}
        </RowGroup>
      )}
      {!done &&
        (a.adding ? (
          <LoginWaiting login={a} />
        ) : (
          <span className="flex flex-col items-start gap-2">
            <Button size="sm" onClick={signIn}>
              <Login />
              {t('onboarding.claude.signIn')}
            </Button>
            <span className={ended ? 'text-xs text-danger-text' : 'text-xs text-muted'}>{ended ?? t('claudeAccounts.browserHint')}</span>
          </span>
        ))}
    </div>
  )
}

export const claudeStep: StepDef = {
  brand: <ServiceMark icon="siClaude" />,
  probe: () => window.atelier.claude.accounts().then((r) => signedIn(r.accounts, r.lost)),
  Body: ClaudeBody,
}
