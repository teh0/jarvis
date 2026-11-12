import { useEffect, useRef, useState } from 'react'
import { daysLeft, TOKEN_SCOPES, type FigmaAccount, type FigmaDisplayState } from '../../../../shared/figma'
import { figmaReady } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { ChevronRight, ExternalLink, Loader2, Login } from '@/components/ui/icons'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { AccountSquare, RowGroup, SettingsRow } from '@/components/settings/section'
import { loadFigmaAccounts } from '@/lib/figma'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'
import { FigmaLogo, OnboardingStatus } from '@/components/onboarding/marks'

/** A token I can read with: Figma took it, it hasn't run out. */
const usable = (a: FigmaAccount): boolean => figmaReady([a])
/** Where Figma makes a personal token: its settings, the Security tab. */
const TOKEN_PAGE = 'https://www.figma.com/settings'
/** The duration step 2 asks for; Figma exposes none, so Jarvis notes it (main/figmaAccounts.ts). */
const DAYS = 90
/** Shorter than any Figma token: not worth trying yet. */
const MIN_LENGTH = 20

/** Who the token belongs to and until when, as Settings › Accounts › Figma says it. */
function tokenLine(a: FigmaAccount): string {
  const left = a.token ? daysLeft(a.token.expiresAt) : null
  const until = left === null ? '' : left === 0 ? t('figmaAccounts.expired') : t('figmaAccounts.expiresIn', { count: left })
  return [t('figmaAccounts.tokenOf', { handle: a.token?.handle ?? '' }), until].filter(Boolean).join(' · ')
}

/** A numbered step of the three, its number in a small ring. */
function Numbered({ n, children }: { n: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <li className="onboarding-rise flex gap-3" style={{ '--i': n } as React.CSSProperties}>
      <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border border-normal font-mono text-xs text-muted">{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm text-default">{children}</div>
    </li>
  )
}

/**
 * The token, in three plain steps: open Figma, make a read-only token, paste it. Pasted, it is tried at once — a
 * spinner, then the check as the step turns connected, or why Figma refused it under the field. The scopes and the
 * read limit wait under 'Details'.
 */
function FigmaToken({ save, onSaved }: { save: (token: string, days: number) => Promise<{ ok: boolean; reason: string }>; onSaved: () => void }): React.JSX.Element {
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const tried = useRef('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tryIt = (value: string): void => {
    const clean = value.trim()
    if (clean.length < MIN_LENGTH || clean === tried.current) return
    tried.current = clean
    setBusy(true)
    setReason('')
    void save(clean, DAYS)
      .then((r) => (r.ok ? (setToken(''), onSaved()) : setReason(r.reason)))
      .catch((e: Error) => setReason(e.message))
      .finally(() => setBusy(false))
  }
  // Typed rather than pasted: tried once the typing stops.
  const change = (value: string): void => {
    setToken(value)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => tryIt(value), 600)
  }
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-4">
        <Numbered n={1}>
          <span className="flex min-h-7 items-center gap-3">
            <span className="flex-1">{t('onboarding.figma.step1')}</span>
            <Button variant="secondary" size="sm" className="onboarding-press" onClick={() => window.open(TOKEN_PAGE, '_blank')}>
              <ExternalLink />
              {t('onboarding.figma.open')}
            </Button>
          </span>
        </Numbered>
        <Numbered n={2}>
          <span className="flex min-h-7 items-center">{t('onboarding.figma.step2', { days: DAYS })}</span>
        </Numbered>
        <Numbered n={3}>
          <span className="flex min-h-7 items-center">{t('onboarding.figma.step3')}</span>
          <span className="relative flex items-center">
            <Input
              type="password"
              value={token}
              onChange={(e) => change(e.target.value)}
              onPaste={(e) => tryIt(e.clipboardData.getData('text'))}
              placeholder={t('onboarding.figma.placeholder')}
              aria-label={t('figmaAccounts.token')}
              aria-invalid={!!reason || undefined}
              autoComplete="off"
              spellCheck={false}
              className="h-9 pr-9 font-mono text-xs"
            />
            {busy && <Loader2 className="absolute right-3 size-4 animate-spin text-muted motion-reduce:animate-none" />}
          </span>
          <span className={reason ? 'text-xs text-danger-text' : 'text-xs text-muted'}>{busy ? t('onboarding.figma.testing') : reason || t('onboarding.figma.safe')}</span>
        </Numbered>
      </ol>
      <Collapsible className="onboarding-rise pl-8" style={{ '--i': 4 } as React.CSSProperties}>
        <CollapsibleTrigger className="group flex items-center gap-1 text-xs text-muted outline-none hover:text-default focus-visible:text-default">
          <ChevronRight className="size-3 transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" />
          {t('onboarding.figma.details')}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="flex flex-col gap-1 pt-2 text-xs text-muted">
            <span>
              <span className="font-mono text-default">{TOKEN_SCOPES[0]}</span> — {t('figmaAccounts.scopeFiles')}
              {' · '}
              <span className="font-mono text-default">{TOKEN_SCOPES[1]}</span> — {t('figmaAccounts.scopeMe')}
            </span>
            <span>{t('onboarding.figma.reads')}</span>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

/**
 * The second mechanism, optional: the account's web sign-in, so its designs open in a Figma tab of Jarvis. It opens
 * figma.com/login in a window of Jarvis (main/figmaDisplay.ts), in this account's own connection.
 */
function FigmaDisplay({ account }: { account: FigmaAccount }): React.JSX.Element | null {
  const [display, setDisplay] = useState<FigmaDisplayState | 'checking'>('checking')
  useEffect(() => void window.atelier.figmaDisplay(account.id).then(setDisplay, () => setDisplay('unknown')), [account.id])
  if (display === 'checking') return null
  if (display === 'signedIn') return <OnboardingStatus state="done" label={t('onboarding.figma.shown')} />
  return (
    <span className="onboarding-rise flex items-center gap-3" style={{ '--i': 1 } as React.CSSProperties}>
      <span className="min-w-0 flex-1 text-xs text-muted">{t('onboarding.figma.showToo')}</span>
      <Button variant="secondary" size="sm" className="onboarding-press" onClick={() => void window.atelier.figmaSignIn(account.id).then(setDisplay)}>
        <Login />
        {t('figmaAccounts.signIn')}
      </Button>
    </span>
  )
}

/**
 * Figma, the way the docs set it (docs: two mechanisms, display and MCP access): I read designs through Framelink, with
 * a personal read-only token — Figma gives a desktop app no sign-in of its own. So the token comes first; it goes to an
 * account without a usable one, else to a new one. Once I can read, the accounts ticked, and the web sign-in offered
 * for the Figma tabs.
 */
function FigmaBody({ report }: StepBodyProps): React.JSX.Element {
  const [accounts, setAccounts] = useState<FigmaAccount[] | null>(null)
  const read = (): void =>
    void loadFigmaAccounts().then((l) => {
      setAccounts(l)
      report(figmaReady(l))
    })
  useEffect(read, [])

  if (!accounts)
    return (
      <RowGroup>
        <EmptyState inline>{t('onboarding.figma.checking')}</EmptyState>
      </RowGroup>
    )
  const shown = accounts.filter((a) => a.token)
  const reading = accounts.find(usable)
  // A new account whose token Figma refused leaves nothing behind.
  const save = async (token: string, days: number): Promise<{ ok: boolean; reason: string }> => {
    const free = accounts.find((a) => !usable(a))
    const id = free?.id ?? (await window.atelier.addFigmaAccount(t('onboarding.figma.accountName'))).at(-1)!.id
    const r = await window.atelier.addFigmaToken(id, token, days)
    if (!r.ok && !free) await window.atelier.removeFigmaAccount(id)
    return r
  }
  return (
    <div className="flex flex-col gap-5">
      {shown.length > 0 && (
        <RowGroup>
          {shown.map((a, i) => (
            <div key={a.id} className="onboarding-rise" style={{ '--i': i } as React.CSSProperties}>
              <SettingsRow before={<AccountSquare name={a.name} />} label={a.name} description={tokenLine(a)}>
                {usable(a) ? (
                  <OnboardingStatus state="done" label={t('gitHubAccount.connected')} delay={i * 90} />
                ) : (
                  <OnboardingStatus state="waiting" label={t('figmaAccounts.redo')} />
                )}
              </SettingsRow>
            </div>
          ))}
        </RowGroup>
      )}
      {reading ? <FigmaDisplay account={reading} /> : <FigmaToken save={save} onSaved={read} />}
    </div>
  )
}

export const figmaStep: StepDef = {
  brand: <FigmaLogo />,
  probe: () => loadFigmaAccounts().then((l) => figmaReady(l)),
  Body: FigmaBody,
}
