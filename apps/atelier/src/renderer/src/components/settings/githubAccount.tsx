import { useEffect, useState } from 'react'
import type { GhState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/ui/state'
import { AccountSquare, RowGroup, SettingsRow } from '@/components/settings/section'
import { Login, Locked, LogoGithub } from '@/components/ui/icons'
import { EmptyState } from '@/components/ui/empty-state'

type Scope = { name: string; reason: string; required: boolean }

export default function GitHubAccount({
  gh,
  reload,
}: {
  gh: GhState | null
  reload: () => void
}): React.JSX.Element {
  const [scopes, setScopes] = useState<Scope[]>([])
  const [token, setToken] = useState('')
  const [input, setInput] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.ghScopes().then(setScopes)
  }, [])

  const connect = (): void => {
    setBusy(true)
    setReason(null)
    window.atelier
      .ghLogin(token)
      .then((r) => {
        if (r.ok) {
          setToken('')
          setInput(false)
          reload()
        } else setReason(r.reason ?? t('gitHubAccount.failed'))
      })
      .finally(() => setBusy(false))
  }

  if (!gh)
    return (
      <RowGroup>
        <EmptyState inline>{t('gitHubAccount.checking')}</EmptyState>
      </RowGroup>
    )

  if (!gh.installed)
    return (
      <RowGroup>
        <SettingsRow label={t('gitHubAccount.cli')} description={t('gitHubAccount.install')}>
          <StateLabel state="error" label={t('settings.absent')} />
        </SettingsRow>
      </RowGroup>
    )

  const state = !gh.connected ? 'error' : gh.missing.length ? 'waitingOnYou' : 'done'

  return (
    <RowGroup>
      <SettingsRow
        before={gh.connected ? <AccountSquare name={gh.account ?? ''} /> : undefined}
        icon={gh.connected ? undefined : LogoGithub}
        label={gh.connected ? <>{t('gitHubAccount.connectedAs')} <span className="font-mono">{gh.account}</span></> : t('gitHubAccount.noAccount')}
        description={
          gh.connected
            ? t('gitHubAccount.tokenIn', { storage: gh.storage === 'keyring' ? t('gitHubAccount.keyring') : String(gh.storage) })
            : t('gitHubAccount.agentsBlind')
        }
      >
        <StateLabel state={state} label={state === 'done' ? t('gitHubAccount.connected') : state === 'waitingOnYou' ? t('gitHubAccount.missingRights') : t('gitHubAccount.disconnected')} />
        <Button variant={gh.connected ? 'secondary' : 'primary'} size="sm" onClick={() => setInput((v) => !v)}>
          <Login />
          {gh.connected ? t('gitHubAccount.change') : t('gitHubAccount.connectMore')}
        </Button>
      </SettingsRow>

      {scopes.map((x) => {
        const a = gh.scopes.includes(x.name)
        return (
          <SettingsRow key={x.name} icon={Locked} label={x.name} mono description={x.reason}>
            {a ? (
              <StateLabel state="done" label={t('gitHubAccount.granted')} />
            ) : x.required ? (
              <StateLabel state="error" label={t('gitHubAccount.missing')} />
            ) : (
              <StateLabel state="pending" label={t('gitHubAccount.optional')} />
            )}
          </SettingsRow>
        )
      })}

      {input && (
        <form
          className="mt-3 flex flex-col gap-2 px-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (token.trim() && !busy) connect()
          }}
        >
          <div className="flex items-center gap-3">
            <Input
              id="github-token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={t('gitHubAccount.tokenPlaceholder')}
              aria-label={t('gitHubAccount.token')}
              className="h-9 min-w-0 flex-1 font-mono text-small"
            />
            <Button type="submit" size="sm" disabled={!token.trim() || busy}>
              {busy ? t('gitHubAccount.connecting') : t('gitHubAccount.connect')}
            </Button>
          </div>
          <span className="text-small text-muted">
            {t('gitHubAccount.tokenHelp')}
          </span>
          {reason && <span className="text-small text-danger-text">{reason}</span>}
        </form>
      )}
    </RowGroup>
  )
}
