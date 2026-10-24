import { useCallback, useEffect, useState } from 'react'
import type { ClaudeAccountView } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/design/state'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/design/settings'
import { nameOf, type PlanWindow } from './lib/plan'

/**
 * The Claude accounts of this Mac (main/claudeAccounts.ts), as every screen that shows them reads them: each with its
 * plan and its windows; `use` moves the sessions started from then on onto one; `add` logs one in through the browser,
 * watched while it waits (a code pasted back if the page asks for one). Read while `watching`, every 30 s, every 1.5 s
 * during a login.
 */
export function useClaudeAccounts(watching: boolean, onChanged: () => void = () => undefined) {
  const [list, setList] = useState<ClaudeAccountView[] | null>(null)
  const [login, setLogin] = useState<{ link: string; ended: boolean | null } | null>(null)
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const load = useCallback((): void => {
    // A Jarvis started before the accounts has no `claude` yet.
    if (!window.atelier.claude) return setList([])
    void window.atelier.claude.accounts().then((r) => {
      setList(r.accounts)
      setLogin(r.login)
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
    adding,
    code,
    setCode,
    use: (slug: string): void => void window.atelier.claude.use(slug).then(changed),
    remove: (slug: string): void => void window.atelier.claude.remove(slug).then(changed),
    add: (): void => {
      setAdding(true)
      void window.atelier.claude.add()
    },
    send: (): void => void window.atelier.claude.code(code),
    cancel: (): void => {
      void window.atelier.claude.cancel()
      setAdding(false)
    },
  }
}

/** « Session 12 % · Semaine 40 % »: an account's first two windows, as people say them. */
const windowsOf = (a: ClaudeAccountView): string =>
  a.windows
    .slice(0, 2)
    .map((w) => `${nameOf(w as PlanWindow)} ${w.percent} %`)
    .join(' · ')

/**
 * Réglages › Comptes › Claude: the accounts in the Control Panel's frame, as GitHub's and Figma's beside it — each a
 * row (its email, its plan and windows, the one in use ticked), « Utiliser » to move onto another, « Oublier » to drop
 * it; « Ajouter un compte » logs one in through the browser.
 */
export default function ClaudeAccounts(): React.JSX.Element {
  const a = useClaudeAccounts(true)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-[var(--bureau-encre-douce)]">{t('footer.accounts.note')}</p>
      <RowGroup>
        {a.list === null && <EmptyRow>{t('settings.reading')}</EmptyRow>}
        {a.list?.length === 0 && <EmptyRow>{t('claudeAccounts.none')}</EmptyRow>}
        {a.list?.map((x) => (
          <SettingsRow
            key={x.slug || 'mac'}
            label={x.email || t('footer.accounts.unknown')}
            description={[x.plan && x.plan[0].toUpperCase() + x.plan.slice(1), x.loggedIn && windowsOf(x)].filter(Boolean).join(' · ') || undefined}
          >
            {!x.loggedIn ? (
              <StateLabel state="waitingOnYou" label={t('footer.accounts.loggedOut')} />
            ) : x.active ? (
              <StateLabel state="done" label={t('claudeAccounts.inUse')} />
            ) : (
              <Button variant="gel" size="sm" className="h-7 text-[12px]" onClick={() => a.use(x.slug)}>
                {t('claudeAccounts.use')}
              </Button>
            )}
            {x.slug && (
              <Button variant="ghost" size="sm" className="h-7 text-[12px]" onClick={() => a.remove(x.slug)}>
                {t('claudeAccounts.forget')}
              </Button>
            )}
          </SettingsRow>
        ))}
        {a.adding ? (
          <div className="flex flex-col gap-2 px-3 py-2 text-[12px]">
            <span>{t('footer.accounts.waiting')}</span>
            {a.login?.link && (
              <a href={a.login.link} target="_blank" rel="noreferrer" className="text-[var(--bureau-lien,#1f5fbf)] underline">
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
                className="h-7 min-w-0 flex-1 text-[12px] md:text-[12px]"
              />
              <Button type="submit" variant="gel" size="sm" className="h-7 text-[12px]" disabled={!a.code.trim()}>
                {t('footer.accounts.send')}
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-7 text-[12px]" onClick={a.cancel}>
                {t('footer.accounts.cancel')}
              </Button>
            </form>
          </div>
        ) : (
          <EmptyRow
            action={
              <Button variant="gel" size="sm" className="h-7 text-[12px]" onClick={a.add}>
                {t('footer.accounts.add')}
              </Button>
            }
          >
            {a.login?.ended === false ? <span className="text-etat-danger-texte">{t('footer.accounts.failed')}</span> : t('claudeAccounts.addHelp')}
          </EmptyRow>
        )}
      </RowGroup>
    </div>
  )
}
