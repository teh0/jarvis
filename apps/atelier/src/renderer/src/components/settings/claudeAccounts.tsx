import { useCallback, useEffect, useState } from 'react'
import { cn } from 'cn'
import type { ClaudeAccountView } from '../../../../shared/types'
import type { LoginProblem } from '../../../../shared/claudeAccount'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AccountSquare, RowGroup } from '@/components/settings/section'
import { nameOf, type PlanWindow } from '../../lib/plan'
import { Login, Plus } from '@/components/ui/icons'
import { EmptyState } from '@/components/ui/empty-state'
import { AccountCard } from '@/components/onboarding/marks'
import ServiceMark from '@/components/project/serviceMark'

const CLAUDE = <ServiceMark icon="siClaude" size={24} />
/** A gesture kept out of the way on a signed-in card: it comes under the pointer, or the keyboard's focus. */
const QUIET = 'opacity-0 transition-opacity duration-200 group-hover/account:opacity-100 focus-visible:opacity-100'

/**
 * The Claude accounts of this Mac (main/claudeAccounts.ts), as every screen that shows them reads them: each with its
 * plan and its windows; `use` moves the sessions started from then on onto one; `add` logs one in through the browser,
 * watched while it waits (a code pasted back if the page asks for one). Read while `watching`, every 30 s, every 1.5 s
 * during a login.
 */
export function useClaudeAccounts(watching: boolean, onChanged: () => void = () => undefined) {
  const [list, setList] = useState<ClaudeAccountView[] | null>(null)
  const [login, setLogin] = useState<{ link: string; ended: boolean | null; problem?: LoginProblem | null } | null>(null)
  // The account Claude refused (main/claudeLogin.ts), even when the CLI still thinks it logged in.
  const [lost, setLost] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const load = useCallback((): void => {
    // A Jarvis started before the accounts has no `claude` yet.
    if (!window.atelier.claude) return setList([])
    void window.atelier.claude.accounts().then((r) => {
      setList(r.accounts)
      setLogin(r.login)
      setLost(r.lost ?? null)
    })
  }, [])
  useEffect(() => {
    if (!watching && !adding) return
    load()
    const timer = setInterval(load, adding ? 1500 : 30_000)
    return () => clearInterval(timer)
  }, [watching, adding, load])
  useEffect(() => {
    if (adding && login?.ended !== null && login?.ended !== undefined) {
      setAdding(false)
      setCode('')
      onChanged()
    }
  }, [adding, login, onChanged])
  const changed = (): void => {
    load()
    onChanged()
  }
  return {
    list,
    login,
    lost,
    adding,
    code,
    setCode,
    use: (slug: string): void => void window.atelier.claude.use(slug).then(changed),
    remove: (slug: string): void => void window.atelier.claude.remove(slug).then(changed),
    add: (): void => {
      setAdding(true)
      void window.atelier.claude.add()
    },
    /** An account logged back in where it is: `slug`, else the one Claude refused (main/claudeLogin.ts). */
    reconnect: (slug?: string): void => {
      setAdding(true)
      void window.atelier.claude.reconnect(slug)
    },
    send: (): void => void window.atelier.claude.code(code),
    cancel: (): void => {
      void window.atelier.claude.cancel()
      setAdding(false)
    },
  }
}

/** 'Session 12 % · Week 40 %': an account's first two windows, as people say them. */
const windowsOf = (a: ClaudeAccountView): string =>
  a.windows
    .slice(0, 2)
    .map((w) => `${nameOf(w as PlanWindow)} ${w.percent} %`)
    .join(' · ')

/**
 * How the last login ended, said when it didn't give what was asked (main/claudeAccounts.ts, `LoginProblem`): another
 * account than the row's, one already in the list, or no login at all; null when it went well or is under way.
 */
export function loginEndedText(login: { ended: boolean | null; problem?: LoginProblem | null } | null): string | null {
  const p = login?.problem
  if (p?.kind === 'wrongAccount') return t('claudeAccounts.wrongAccount', { got: p.got, expected: p.expected })
  if (p?.kind === 'duplicate') return t('claudeAccounts.duplicate', { got: p.got })
  return login?.ended === false ? t('footer.accounts.failed') : null
}

/** What a row says under its email: its plan and windows, or, first, that its login isn't the account it should be. */
function detailOf(x: ClaudeAccountView): React.ReactNode {
  const usage = [x.plan && x.plan[0].toUpperCase() + x.plan.slice(1), x.loggedIn && windowsOf(x), x.identity === 'status' && t('claudeAccounts.unverified'), (!x.slug || x.terminal) && t('claudeAccounts.terminal')].filter(Boolean).join(' · ')
  const warning = x.wrongAccount ? t('claudeAccounts.wrongAccount', x.wrongAccount) : x.sameAs !== null ? t('claudeAccounts.sameAs') : null
  if (!warning) return usage || undefined
  return (
    <span className="flex flex-col gap-1">
      {usage && <span>{usage}</span>}
      <span className="text-warning-text">{warning}</span>
      <span className="text-warning-text">{t('claudeAccounts.browserHint')}</span>
    </span>
  )
}

/**
 * Settings › Accounts › Claude: each account a living card, as the welcome's (`AccountCard`, laid flat) — its email, its
 * plan and windows, « Utilisé » and its check on the one in use, « Connecté » on the others with 'Use' to move onto one;
 * logged out or refused, its amber word and 'Reconnect'. 'Reconnect' and 'Forget' on a signed-in card come under the
 * pointer or the keyboard (Theo, 2026-11-02, 2026-11-09). A card whose token is another account than it should be, or
 * the same as another card's, says so, with what to check in the browser first (main/claudeIdentity.ts). 'Add an
 * account' logs one in through the browser.
 */
export default function ClaudeAccounts(): React.JSX.Element {
  const a = useClaudeAccounts(true)
  return (
    <div className="flex flex-col gap-3">
      {a.list === null && (
        <AccountCard flat calm face="checking" before={CLAUDE} name="Claude" detail={t('settings.reading')} state="checking" />
      )}
      {a.list?.map((x) => {
        const on = x.loggedIn && a.lost !== x.slug
        // The terminal's own login leaves the list only while another account is there to take over.
        const forget = (x.slug || (a.list?.length ?? 0) > 1) && (
          <Button variant="ghost" size="sm" className={cn(on && QUIET)} title={x.slug ? undefined : t('claudeAccounts.forgetTerminal')} onClick={() => a.remove(x.slug)}>
            {t('claudeAccounts.forget')}
          </Button>
        )
        return (
          <div key={x.slug || 'mac'} className="group/account">
            <AccountCard
              flat
              calm
              face={`${on}:${x.active}`}
              before={<AccountSquare name={x.email || '?'} className="size-10 text-md" />}
              name={x.email || t('footer.accounts.unknown')}
              detail={detailOf(x)}
              state={on ? 'on' : 'off'}
              status={on ? (x.active ? t('claudeAccounts.inUse') : undefined) : t(x.loggedIn ? 'claudeAccounts.refused' : 'footer.accounts.loggedOut')}
              actions={
                on ? (
                  <>
                    <Button variant="ghost" size="sm" className={QUIET} disabled={a.adding} onClick={() => a.reconnect(x.slug)}>
                      {t('claudeAccounts.reconnect')}
                    </Button>
                    {forget}
                    {!x.active && (
                      <Button variant="secondary" size="sm" onClick={() => a.use(x.slug)}>
                        <Login />
                        {t('claudeAccounts.use')}
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    {forget}
                    <Button variant="secondary" size="sm" disabled={a.adding} onClick={() => a.reconnect(x.slug)}>
                      <Login />
                      {t('claudeAccounts.reconnect')}
                    </Button>
                  </>
                )
              }
            />
          </div>
        )
      })}
      <RowGroup>
        {a.list?.length === 0 && <EmptyState inline>{t('claudeAccounts.none')}</EmptyState>}
        {a.adding ? (
          <LoginWaiting login={a} className="settings-open px-3 py-3" />
        ) : (
          <EmptyState inline
            action={
              <Button size="sm" onClick={a.add}>
                <Plus />
                {t('footer.accounts.add')}
              </Button>
            }
          >
            {loginEndedText(a.login) ? (
              <span className="text-danger-text">{loginEndedText(a.login)}</span>
            ) : (
              <span className="flex flex-col gap-1">
                <span>{t('claudeAccounts.addHelp')}</span>
                <span>{t('claudeAccounts.browserHint')}</span>
              </span>
            )}
          </EmptyState>
        )}
      </RowGroup>
    </div>
  )
}

/**
 * A login under way through the browser (`add` or `reconnect`): what to do there, the page's link when the browser
 * didn't open, the code to paste back when the page shows one, and cancel. Settings and Jarvis down share it.
 */
export function LoginWaiting({ login: a, className }: { login: ReturnType<typeof useClaudeAccounts>; className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex flex-col gap-3 text-sm text-muted', className)}>
      <span>{t('footer.accounts.waiting')}</span>
      <span>{t('claudeAccounts.browserHint')}</span>
      {a.login?.link && (
        <a href={a.login.link} target="_blank" rel="noreferrer" className="text-accent-text underline">
          {t('footer.accounts.openLink')}
        </a>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (a.code.trim()) a.send()
        }}
      >
        <Input
          value={a.code}
          onChange={(e) => a.setCode(e.target.value)}
          placeholder={t('footer.accounts.codePlaceholder')}
          aria-label={t('footer.accounts.codePlaceholder')}
          className="h-9 min-w-0 flex-1"
        />
        <Button type="submit" size="sm" disabled={!a.code.trim()}>
          {t('footer.accounts.send')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={a.cancel}>
          {t('footer.accounts.cancel')}
        </Button>
      </form>
    </div>
  )
}
