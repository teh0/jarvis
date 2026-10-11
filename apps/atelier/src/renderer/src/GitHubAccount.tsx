import { useEffect, useState } from 'react'
import type { GhState } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/design/state'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/design/settings'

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
        <EmptyRow>{t('gitHubAccount.checking')}</EmptyRow>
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
        label={gh.connected ? <>{t('gitHubAccount.connectedAs')} <span className="font-mono">{gh.account}</span></> : t('gitHubAccount.noAccount')}
        description={
          gh.connected
            ? t('gitHubAccount.tokenIn', { storage: gh.storage === 'keyring' ? t('gitHubAccount.keyring') : String(gh.storage) })
            : t('gitHubAccount.agentsBlind')
        }
      >
        <StateLabel state={state} label={state === 'done' ? t('gitHubAccount.connected') : state === 'waitingOnYou' ? t('gitHubAccount.missingRights') : t('gitHubAccount.disconnected')} />
        <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => setInput((v) => !v)}>
          {gh.connected ? t('gitHubAccount.change') : t('gitHubAccount.connectMore')}
        </Button>
      </SettingsRow>

      {scopes.map((x) => {
        const a = gh.scopes.includes(x.name)
        return (
          <SettingsRow key={x.name} label={x.name} mono description={x.reason}>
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
          className="flex flex-col gap-1.5 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (token.trim() && !busy) connect()
          }}
        >
          <div className="flex items-center gap-2">
            <Input
              id="jeton"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={t('gitHubAccount.tokenPlaceholder')}
              aria-label={t('gitHubAccount.token')}
              className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
            />
            <Button type="submit" size="sm" className="h-7 text-ui" disabled={!token.trim() || busy}>
              {busy ? t('gitHubAccount.connecting') : t('gitHubAccount.connect')}
            </Button>
          </div>
          <span className="text-note text-muted-foreground">
            {t('gitHubAccount.tokenHelp')}
          </span>
          {reason && <span className="text-note text-etat-danger-texte">{reason}</span>}
        </form>
      )}
    </RowGroup>
  )
}
