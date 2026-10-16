import { useEffect, useState } from 'react'
import { SquareArrowOutUpRight } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/design/state'
import { RowGroup, SettingsRow, EmptyRow, Segments } from '@/components/design/settings'
import { daysLeft, TOKEN_DAYS, TOKEN_SCOPES, type FigmaAccount, type FigmaDisplayState } from '../../shared/figma'
import { areFigmaAccountsAvailable, loadFigmaAccounts } from './lib/figma'
import { t } from '../../shared/i18n'

const errorText = (e: Error): string => e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/**
 * Réglages › Comptes › Figma: the studio's account, each client who invites
 * us. Two lines per account, each with its state: « Affichage », the web
 * connection its tickets' Figma tabs use, and « Accès MCP », the token through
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
        <EmptyRow>{t('figmaAccounts.restart')}</EmptyRow>
      </RowGroup>
    )

  const replace = (a: FigmaAccount): void => setAccounts((l) => (l ?? []).map((x) => (x.id === a.id ? a : x)))

  return (
    <div className="flex flex-col gap-4">
      {(accounts ?? []).map((a) => (
        <Account
          key={a.id}
          account={a}
          onChange={replace}
          onRemoved={setAccounts}
        />
      ))}
      <RowGroup>
        {accounts && accounts.length === 0 && <EmptyRow>{t('figmaAccounts.none')}</EmptyRow>}
        {!accounts && <EmptyRow>{t('settings.reading')}</EmptyRow>}
        <form
          className="flex items-center gap-2 px-3 py-2"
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
            className="h-7 min-w-0 flex-1 text-ui md:text-ui"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!name.trim()}>
            {t('settings.add')}
          </Button>
        </form>
        {error && <p className="px-3 pb-2 text-note text-etat-danger-texte">{error}</p>}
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

  return (
    <RowGroup>
      <SettingsRow label={a.name}>
        {confirming ? (
          <>
            <span className="text-note text-muted-foreground">{t('figmaAccounts.confirmRemove', { name: a.name })}</span>
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-ui text-etat-danger-texte"
              onClick={() => void window.atelier.removeFigmaAccount(a.id).then(onRemoved)}
            >
              {t('figmaAccounts.remove')}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setConfirming(true)}>
            {t('figmaAccounts.remove')}
          </Button>
        )}
      </SettingsRow>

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
            className="h-7 text-ui"
            onClick={() => void window.atelier.figmaSignOut(a.id).then(readDisplay)}
          >
            {t('figmaAccounts.signOut')}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-ui"
            disabled={display === 'checking'}
            onClick={() => void window.atelier.figmaSignIn(a.id).then(readDisplay)}
          >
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
        <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => setTokenForm((v) => !v)}>
          {a.token ? t('figmaAccounts.changeToken') : t('figmaAccounts.addToken')}
        </Button>
        {a.token && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-ui"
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
    </RowGroup>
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
      className="flex flex-col gap-2 px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (token.trim() && !busy) save()
      }}
    >
      <div className="flex flex-col gap-1 text-note text-muted-foreground">
        <span>{t('figmaAccounts.where')}</span>
        <span>
          <span className="font-mono text-foreground">{TOKEN_SCOPES[0]}</span> — {t('figmaAccounts.scopeFiles')}
          {' · '}
          <span className="font-mono text-foreground">{TOKEN_SCOPES[1]}</span> — {t('figmaAccounts.scopeMe')}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 px-2 text-ui"
          onClick={() => window.open('https://www.figma.com/settings', '_blank')}
        >
          <SquareArrowOutUpRight className="size-3.5" />
          {t('figmaAccounts.createToken')}
        </Button>
        <span className="flex-1" />
        <span className="text-note text-muted-foreground">{t('figmaAccounts.duration')}</span>
        <Segments
          label={t('figmaAccounts.duration')}
          value={days}
          options={TOKEN_DAYS.map((d) => ({ id: String(d), name: t('figmaAccounts.days', { count: d }) }))}
          onChoose={setDays}
        />
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={t('figmaAccounts.tokenPlaceholder')}
          aria-label={t('figmaAccounts.token')}
          autoComplete="off"
          className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
        />
        <Button type="submit" size="sm" className="h-7 text-ui" disabled={!token.trim() || busy}>
          {busy ? t('figmaAccounts.saving') : t('figmaAccounts.save')}
        </Button>
      </div>
      <span className="text-note text-muted-foreground">{t('figmaAccounts.tokenHelp')}</span>
      {reason && <span className="text-note text-etat-danger-texte">{reason}</span>}
    </form>
  )
}
