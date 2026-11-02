import { useCallback, useEffect, useState } from 'react'
import { cn } from 'cn'
import type { ClaudeAccountView } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/ui/state'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import { nameOf, type PlanWindow } from '../../lib/plan'
import { AccountSquare } from '@/components/settings/section'
import { Login, Plus } from '@/components/ui/icons'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * The Claude accounts of this Mac (main/claudeAccounts.ts), as every screen that shows them reads them: each with its
 * plan and its windows; `use` moves the sessions started from then on onto one; `add` logs one in through the browser,
 * watched while it waits (a code pasted back if the page asks for one). Read while `watching`, every 30 s, every 1.5 s
 * during a login.
 */
export function useClaudeAccounts(watching: boolean, onChanged: () => void = () => undefined) {
  const [list, setList] = useState<ClaudeAccountView[] | null>(null)
  const [login, setLogin] = useState<{ link: string; ended: boolean | null } | null>(null)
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
 * Settings › Accounts › Claude: the accounts in the Control Panel's frame, as GitHub's and Figma's beside it — each a
 * row (its email, its plan and windows, the one in use ticked), 'Use' to move onto another, 'Forget' to drop
 * it; 'Add an account' logs one in through the browser; 'Reconnect' logs back in one logged out or refused by Claude
 * (Theo, 2026-11-02), where it is.
 */
export default function ClaudeAccounts(): React.JSX.Element {
  const a = useClaudeAccounts(true)
  return (
    <div className="flex flex-col gap-3">
      <RowGroup>
        {a.list === null && <EmptyState inline>{t('settings.reading')}</EmptyState>}
        {a.list?.length === 0 && <EmptyState inline>{t('claudeAccounts.none')}</EmptyState>}
        {a.list?.map((x) => (
          <SettingsRow
            key={x.slug || 'mac'}
            before={<AccountSquare name={x.email || '?'} />}
            label={x.email || t('footer.accounts.unknown')}
            description={[x.plan && x.plan[0].toUpperCase() + x.plan.slice(1), x.loggedIn && windowsOf(x)].filter(Boolean).join(' · ') || undefined}
          >
            {!x.loggedIn || a.lost === x.slug ? (
              <>
                <StateLabel state="waitingOnYou" label={t(x.loggedIn ? 'claudeAccounts.refused' : 'footer.accounts.loggedOut')} />
                <Button variant="secondary" size="sm" disabled={a.adding} onClick={() => a.reconnect(x.slug)}>
                  <Login />
                  {t('claudeAccounts.reconnect')}
                </Button>
              </>
            ) : x.active ? (
              <StateLabel state="done" label={t('claudeAccounts.inUse')} />
            ) : (
              <Button variant="secondary" size="sm" onClick={() => a.use(x.slug)}>
                <Login />
                {t('claudeAccounts.use')}
              </Button>
            )}
            {x.slug && (
              <Button variant="ghost" size="sm" onClick={() => a.remove(x.slug)}>
                {t('claudeAccounts.forget')}
              </Button>
            )}
          </SettingsRow>
        ))}
        {a.adding ? (
          <LoginWaiting login={a} className="mt-3 px-3" />
        ) : (
          <EmptyState inline
            action={
              <Button size="sm" onClick={a.add}>
                <Plus />
                {t('footer.accounts.add')}
              </Button>
            }
          >
            {a.login?.ended === false ? <span className="text-danger-text">{t('footer.accounts.failed')}</span> : t('claudeAccounts.addHelp')}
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
