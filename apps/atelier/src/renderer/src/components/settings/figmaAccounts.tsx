import { useEffect, useState } from 'react'
import { Login, Logout, Plus, SquareArrowOutUpRight } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { CopySecret } from '@/components/ui/copy-secret'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/ui/state'
import { AccountCard } from '@/components/onboarding/marks'
import { AccountSquare, RowGroup, SettingsRow } from '@/components/settings/section'
import { Tabs } from '@/components/ui/tabs'
import { daysLeft, TOKEN_DAYS, TOKEN_SCOPES, type FigmaAccount, type FigmaDisplayState } from '../../../../shared/figma'
import { areFigmaAccountsAvailable, loadFigmaAccounts } from '../../lib/figma'
import { t } from '../../../../shared/i18n'
import { EmptyState } from '@/components/ui/empty-state'

const errorText = (e: Error): string => e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/**
 * Settings › Accounts › Figma: the studio's account, each client who invites
 * us. Two lines per account, each with its state: 'Display', the web
 * connection its tickets' Figma tabs use, and 'MCP access', the token through
 * which sessions read its designs. An account may have only one of the two.
 */
export default function FigmaAccounts(): React.JSX.Element {
  const [accounts, setAccounts] = useState<FigmaAccount[] | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    void loadFigmaAccounts().then(setAccounts)
  }, [])

  if (!areFigmaAccountsAvailable())
    return (
      <RowGroup>
        <EmptyState inline>{t('figmaAccounts.restart')}</EmptyState>
      </RowGroup>
    )

  const replace = (a: FigmaAccount): void => setAccounts((l) => (l ?? []).map((x) => (x.id === a.id ? a : x)))

  return (
    <div className="flex flex-col gap-3">
      {(accounts ?? []).map((a) => (
        <Account
          key={a.id}
          account={a}
          onChange={replace}
          onRemoved={setAccounts}
        />
      ))}
      <RowGroup>
        {accounts && accounts.length === 0 && <EmptyState art="board" small>{t('figmaAccounts.none')}</EmptyState>}
        {!accounts && <EmptyState inline>{t('settings.reading')}</EmptyState>}
        <form
          className="flex items-center gap-3 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            setError('')
            void window.atelier
              .addFigmaAccount(name.trim())
              .then((l) => {
                setAccounts(l)
                setName('')
              })
              .catch((err: Error) => setError(errorText(err)))
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('figmaAccounts.namePlaceholder')}
            aria-label={t('figmaAccounts.nameLabel')}
            className="h-9 min-w-0 flex-1"
          />
          <Button type="submit" size="sm" disabled={!name.trim()}>
            <Plus />
            {t('settings.add')}
          </Button>
        </form>
        {error && <p className="px-3 pb-2 text-xs text-danger-text">{error}</p>}
      </RowGroup>
    </div>
  )
}

function Account({
  account: a,
  onChange,
  onRemoved,
}: {
  account: FigmaAccount
  onChange: (a: FigmaAccount) => void
  onRemoved: (l: FigmaAccount[]) => void
}): React.JSX.Element {
  const [display, setDisplay] = useState<FigmaDisplayState | 'checking'>('checking')
  const [confirming, setConfirming] = useState(false)
  const [tokenForm, setTokenForm] = useState(false)

  const readDisplay = (): void => {
    setDisplay('checking')
    void window.atelier
      .figmaDisplay(a.id)
      .then(setDisplay)
      .catch(() => setDisplay('unknown'))
  }

  useEffect(() => {
    readDisplay()
    // Figma may have revoked or expired the token since: ask again.
    if (a.token) void window.atelier.checkFigmaToken(a.id).then((x) => x && onChange(x))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.id])

  const left = a.token ? daysLeft(a.token.expiresAt) : null
  const redo = a.token?.state === 'redo' || left === 0

  // Connected once it shows its designs or reads them; still being asked while the display is checked.
  const on = display === 'signedIn' || (a.token !== null && !redo)
  return (
    <AccountCard
      flat
      calm
      flush
      face={display === 'checking' ? 'checking' : String(on)}
      before={<AccountSquare name={a.name} className="size-10 text-md" />}
      name={a.name}
      detail={t('figmaAccounts.accountHelp')}
      state={display === 'checking' ? 'checking' : on ? 'on' : 'off'}
      status={on ? undefined : t('figmaAccounts.notConnected')}
      actions={
        confirming ? (
          <>
            <span className="text-xs text-muted">{t('figmaAccounts.confirmRemove', { name: a.name })}</span>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="text-danger-text"
              onClick={() => void window.atelier.removeFigmaAccount(a.id).then(onRemoved)}
            >
              {t('figmaAccounts.remove')}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            {t('figmaAccounts.remove')}
          </Button>
        )
      }
    >

      <SettingsRow
        label={t('figmaAccounts.display')}
        description={display === 'signedIn' ? t('figmaAccounts.displayIn') : t('figmaAccounts.displayHelp')}
      >
        {display === 'checking' ? (
          <StateLabel state="active" label={t('figmaAccounts.checking')} />
        ) : display === 'signedIn' ? (
          <StateLabel state="done" label={t('figmaAccounts.connected')} />
        ) : (
          <StateLabel state="pending" label={t('figmaAccounts.notConnected')} />
        )}
        {display === 'signedIn' ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void window.atelier.figmaSignOut(a.id).then(readDisplay)}
          >
            <Logout />
            {t('figmaAccounts.signOut')}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={display === 'checking'}
            onClick={() => void window.atelier.figmaSignIn(a.id).then(readDisplay)}
          >
            <Login />
            {t('figmaAccounts.signIn')}
          </Button>
        )}
      </SettingsRow>

      <SettingsRow
        label={t('figmaAccounts.mcp')}
        description={
          <>
            {t('figmaAccounts.mcpHelp')}
            {a.token && (
              <>
                {' · '}
                {t('figmaAccounts.tokenOf', { handle: a.token.handle })}
                {' · '}
                {left === null ? '' : left === 0 ? t('figmaAccounts.expired') : t('figmaAccounts.expiresIn', { count: left })}
              </>
            )}
          </>
        }
      >
        {!a.token ? (
          <StateLabel state="pending" label={t('figmaAccounts.noToken')} />
        ) : redo ? (
          <StateLabel state="error" label={t('figmaAccounts.redo')} />
        ) : (
          <StateLabel state="done" label={t('figmaAccounts.active')} />
        )}
        <Button variant="secondary" size="sm" onClick={() => setTokenForm((v) => !v)}>
          {a.token ? t('figmaAccounts.changeToken') : t('figmaAccounts.addToken')}
        </Button>
        {a.token && <CopySecret copy={() => window.atelier.copyFigmaToken(a.id)} label={t('copySecret.copyToken')} />}
        {a.token && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              void window.atelier.removeFigmaToken(a.id).then(() => onChange({ ...a, token: null }))
            }
          >
            {t('figmaAccounts.removeToken')}
          </Button>
        )}
      </SettingsRow>

      {tokenForm && (
        <TokenForm
          id={a.id}
          onSaved={() => {
            setTokenForm(false)
            void loadFigmaAccounts().then((l) => {
              const x = l.find((y) => y.id === a.id)
              if (x) onChange(x)
            })
          }}
        />
      )}
    </AccountCard>
  )
}

/**
 * Hand a token over: where to make it, the scopes written in clear, the
 * duration chosen in Figma (it exposes none: Jarvis notes it). The field is
 * emptied as soon as the main process has it.
 */
function TokenForm({ id, onSaved }: { id: number; onSaved: () => void }): React.JSX.Element {
  const [token, setToken] = useState('')
  const [days, setDays] = useState<string>('90')
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')

  const save = (): void => {
    setBusy(true)
    setReason('')
    void window.atelier
      .addFigmaToken(id, token, Number(days))
      .then((r) => {
        if (r.ok) {
          setToken('')
          onSaved()
        } else setReason(r.reason)
      })
      .finally(() => setBusy(false))
  }

  return (
    <form
      className="settings-open flex flex-col gap-3 px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (token.trim() && !busy) save()
      }}
    >
      <div className="flex flex-col gap-1 text-xs text-muted">
        <span>{t('figmaAccounts.where')}</span>
        <span>
          <span className="font-mono text-default">{TOKEN_SCOPES[0]}</span> — {t('figmaAccounts.scopeFiles')}
          {' · '}
          <span className="font-mono text-default">{TOKEN_SCOPES[1]}</span> — {t('figmaAccounts.scopeMe')}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="px-2"
          onClick={() => window.open('https://www.figma.com/settings', '_blank')}
        >
          <SquareArrowOutUpRight />
          {t('figmaAccounts.createToken')}
        </Button>
        <span className="flex-1" />
        <span className="text-xs text-muted">{t('figmaAccounts.duration')}</span>
        <Tabs role="radio" glide
          label={t('figmaAccounts.duration')}
          value={days}
          tabs={TOKEN_DAYS.map((d) => ({ id: String(d), name: t('figmaAccounts.days', { count: d }) }))}
          onChange={setDays}
        />
      </div>
      <div className="flex items-center gap-3">
        <Input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={t('figmaAccounts.tokenPlaceholder')}
          aria-label={t('figmaAccounts.token')}
          autoComplete="off"
          className="h-9 min-w-0 flex-1 font-mono text-xs"
        />
        <Button type="submit" size="sm" disabled={!token.trim() || busy}>
          {busy ? t('figmaAccounts.saving') : t('figmaAccounts.save')}
        </Button>
      </div>
      <span className="text-xs text-muted">{t('figmaAccounts.tokenHelp')}</span>
      {reason && <span className="text-xs text-danger-text">{reason}</span>}
    </form>
  )
}
