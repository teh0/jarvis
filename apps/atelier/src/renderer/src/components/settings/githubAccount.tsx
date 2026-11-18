import { useEffect, useState } from 'react'
import type { GhState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/ui/state'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import { Login, Locked, LogoGithub } from '@/components/ui/icons'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { GhLoginCode, useGhWebLogin } from '@/components/settings/githubWebLogin'
import { AccountCard } from '@/components/onboarding/marks'
import ServiceMark from '@/components/project/serviceMark'

type Scope = { name: string; reason: string; required: boolean }

const GITHUB = <ServiceMark icon="siGithub" tint="var(--text-strong)" size={24} />

/**
 * Settings › Accounts › GitHub: the agents' account as a living card, as the welcome's (`AccountCard`, laid flat) — its
 * picture, its name, @login and where its token is kept, « Connecté » and its check once it has every right the chain
 * needs, else its amber word and 'Sign in' through the browser (the code to paste under its rule); 'Change…' pastes a
 * token instead. Under it, each right the chain asks for, granted or missing.
 */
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
  // Through the browser first; the token pasted stays, second, for a Mac without one.
  const login = useGhWebLogin(() => {
    setInput(false)
    reload()
  })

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

  if (!gh) return <AccountCard flat calm face="checking" before={GITHUB} name="GitHub" detail={t('gitHubAccount.checking')} state="checking" />

  if (!gh.installed)
    return <AccountCard flat calm face="nocli" before={GITHUB} name={t('gitHubAccount.cli')} detail={t('gitHubAccount.install')} state="off" status={t('settings.absent')} />

  const done = gh.connected && gh.missing.length === 0
  const name = gh.name || gh.account || ''
  // What is under the card's rule: the code to paste while the browser signs in, why it failed, the token pasted.
  const under = login.live ? (
    <GhLoginCode login={login} />
  ) : login.failure || input ? (
    <>
      {login.failure && <span className="text-xs text-danger-text">{login.failure}</span>}
      {input && (
        <form
          className="settings-open flex w-full flex-col gap-2"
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
              className="h-9 min-w-0 flex-1 font-mono text-xs"
            />
            <Button type="submit" size="sm" disabled={!token.trim() || busy}>
              {busy ? t('gitHubAccount.connecting') : t('gitHubAccount.connect')}
            </Button>
          </div>
          <span className="text-xs text-muted">{t('gitHubAccount.tokenHelp')}</span>
          {reason && <span className="text-xs text-danger-text">{reason}</span>}
        </form>
      )}
    </>
  ) : null

  return (
    <div className="flex flex-col gap-3">
      <AccountCard
        flat
        calm
        face={`${gh.account}:${done}`}
        before={gh.connected ? <Avatar name={name} src={gh.avatar || githubPicture(gh.account)} size={40} /> : GITHUB}
        name={gh.connected ? name : t('gitHubAccount.noAccount')}
        detail={
          gh.connected ? (
            <>
              <span className="font-mono">@{gh.account}</span>
              {' · '}
              {t('gitHubAccount.tokenIn', { storage: gh.storage === 'keyring' ? t('gitHubAccount.keyring') : String(gh.storage) })}
            </>
          ) : (
            t('gitHubAccount.agentsBlind')
          )
        }
        state={done ? 'on' : 'off'}
        status={done ? undefined : gh.connected ? t('gitHubAccount.missingRights') : t('gitHubAccount.disconnected')}
        actions={
          <>
            {!login.live && !done && (
              <Button size="sm" onClick={login.start}>
                <LogoGithub />
                {gh.connected ? t('onboarding.github.grant') : t('gitHubLogin.signIn')}
              </Button>
            )}
            <Button variant={gh.connected ? 'secondary' : 'quiet'} size="sm" disabled={login.live} onClick={() => setInput((v) => !v)}>
              <Login />
              {gh.connected ? t('gitHubAccount.change') : t('gitHubAccount.pasteToken')}
            </Button>
          </>
        }
      >
        {under}
      </AccountCard>

      {scopes.length > 0 && (
        <RowGroup>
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
        </RowGroup>
      )}
    </div>
  )
}
