import { useEffect } from 'react'
import type { ClaudeAccountView } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Login } from '@/components/ui/icons'
import { AccountSquare } from '@/components/settings/section'
import { LoginWaiting, loginEndedText, useClaudeAccounts } from '@/components/settings/claudeAccounts'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'
import { AccountCard } from '@/components/onboarding/marks'
import ServiceMark from '@/components/project/serviceMark'

/** Signed in: an account logged in that Claude didn't refuse. */
const signedIn = (list: ClaudeAccountView[], lost: string | null): boolean => list.some((x) => x.loggedIn && x.slug !== lost)
const CLAUDE = <ServiceMark icon="siClaude" size={24} />

/**
 * Claude: the account the sessions run on, as a living card that turns over to « Connecté » once signed in; else
 * 'Sign in' on it, through the browser — the account the Mac knew logged back in, or a new one (settings/claudeAccounts.tsx).
 */
function ClaudeBody({ report }: StepBodyProps): React.JSX.Element {
  const a = useClaudeAccounts(true)
  const done = a.list !== null && signedIn(a.list, a.lost)
  useEffect(() => {
    if (a.list) report(done)
  }, [a.list, done])

  // One column of cards from the first look on, so the first card turns over to the answer rather than being replaced.
  if (a.list === null)
    return (
      <div className="flex flex-col gap-3">
        <AccountCard key={0} face="checking" before={CLAUDE} name="Claude" detail={t('onboarding.claude.checking')} state="checking" />
      </div>
    )
  const shown = a.list.filter((x) => x.loggedIn || x.email)
  // Logged out where it was: logged back in there; none at all: a new one.
  const known = a.list.find((x) => !x.loggedIn || x.slug === a.lost)
  const signIn = (): void => (known ? a.reconnect(known.slug) : a.add())
  const ended = loginEndedText(a.login)
  const action = done ? null : a.adding ? (
    <LoginWaiting login={a} />
  ) : (
    <>
      <Button size="lg" className="onboarding-press" onClick={signIn}>
        <Login />
        {t('onboarding.claude.signIn')}
      </Button>
      <span className={ended ? 'text-xs text-danger-text' : 'text-xs text-muted'}>{ended ?? t('claudeAccounts.browserHint')}</span>
    </>
  )
  if (shown.length === 0)
    return (
      <div className="flex flex-col gap-3">
        <AccountCard key={0} face="off" before={CLAUDE} name="Claude" detail={t('onboarding.claude.none')} state="off" status={t('gitHubAccount.disconnected')}>
          {action}
        </AccountCard>
      </div>
    )
  return (
    <div className="flex flex-col gap-3">
      {shown.map((x, i) => {
        const on = x.loggedIn && x.slug !== a.lost
        return (
          <AccountCard
            key={i}
            index={i}
            face={`${x.slug}:${on}`}
            before={<AccountSquare name={x.email || '?'} className="size-10 text-md" />}
            name={x.email || t('footer.accounts.unknown')}
            detail={x.plan ? x.plan[0].toUpperCase() + x.plan.slice(1) : undefined}
            state={on ? 'on' : 'off'}
            status={on ? undefined : t('gitHubAccount.disconnected')}
          >
            {i === shown.length - 1 && action}
          </AccountCard>
        )
      })}
    </div>
  )
}

export const claudeStep: StepDef = {
  brand: <ServiceMark icon="siClaude" />,
  probe: () => window.atelier.claude.accounts().then((r) => signedIn(r.accounts, r.lost)),
  Body: ClaudeBody,
}
