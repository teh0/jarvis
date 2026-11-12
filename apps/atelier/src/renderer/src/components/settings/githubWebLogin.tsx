import { useEffect, useRef, useState } from 'react'
import type { GhState } from '../../../../shared/types'
import type { GhLoginView } from '../../../../shared/githubLogin'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateDot } from '@/components/ui/state-dot'
import { Check, Copy, ExternalLink } from '@/components/ui/icons'
import '@/components/onboarding/onboarding.css'

/**
 * Signing in to GitHub through the browser (main/githubLogin.ts), as the welcome and Settings › Accounts both use it:
 * where it stands, pushed on every change; `onConnected` once `gh` has the account, with its state.
 */
export function useGhWebLogin(onConnected: (gh: GhState | null) => void) {
  const [view, setView] = useState<GhLoginView | null>(null)
  const started = useRef(false)
  useEffect(() => {
    void window.atelier.ghWebLogin.state().then(setView)
    return window.atelier.ghWebLogin.onChange(setView)
  }, [])
  // Only a sign-in started from here counts: one that ended before this screen opened is old news.
  useEffect(() => {
    if (view?.phase === 'connected' && started.current) (started.current = false), onConnected(view.gh)
  }, [view?.phase])
  const live = view?.phase === 'waiting' || view?.phase === 'code'
  return {
    view,
    live,
    /** how the last one started from here ended, when it didn't connect */
    failure: started.current ? failureText(view) : null,
    start: (): void => {
      started.current = true
      void window.atelier.ghWebLogin.start()
    },
    cancel: (): void => {
      started.current = false
      void window.atelier.ghWebLogin.cancel()
    },
    reopen: (): void => void window.atelier.ghWebLogin.open(),
  }
}

function failureText(v: GhLoginView | null): string | null {
  if (v?.phase !== 'failed') return null
  if (v.failure === 'expired') return t('gitHubLogin.expired')
  if (v.failure === 'denied') return t('gitHubLogin.denied')
  if (v.failure === 'timeout') return t('gitHubLogin.timeout')
  return v.detail ? t('gitHubLogin.failedBecause', { detail: v.detail.slice(0, 160) }) : t('gitHubAccount.failed')
}

/**
 * A sign-in under way: first a word while GitHub gives the code; then the code, large, letter by letter, already on
 * the clipboard (copied again on a click), where to paste it, a quiet dot while GitHub waits on you; 'Open the page
 * again' and 'Cancel'.
 */
export function GhLoginCode({ login }: { login: ReturnType<typeof useGhWebLogin> }): React.JSX.Element {
  const { view } = login
  const [copied, setCopied] = useState(false)
  const code = view?.phase === 'code' ? view.code : null
  const copy = (): void => {
    if (!code) return
    void navigator.clipboard.writeText(code).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))
  }
  return (
    <div className="flex flex-col items-start gap-4">
      {code ? (
        <>
          <div className="onboarding-rise flex items-center gap-3">
            <span aria-label={t('gitHubLogin.code')} className="rounded-card border border-normal bg-base-low px-5 py-3 heading-xl font-mono tracking-widest text-strong tabular-nums select-all">
              {code}
            </span>
            <Button variant="secondary" size="icon-sm" title={t('gitHubLogin.copy')} aria-label={t('gitHubLogin.copy')} onClick={copy}>
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
          <div className="onboarding-rise flex flex-col gap-1" style={{ '--i': 1 } as React.CSSProperties}>
            <span className="text-sm text-default">{t('gitHubLogin.paste')}</span>
            <span className="text-xs text-muted">{t('gitHubLogin.copied')}</span>
          </div>
          <span className="onboarding-rise flex items-center gap-2 text-xs text-muted" style={{ '--i': 2 } as React.CSSProperties}>
            <StateDot state="active" pulse />
            {t('gitHubLogin.waiting')}
          </span>
        </>
      ) : (
        <span className="flex items-center gap-2 text-sm text-muted">
          <StateDot state="active" pulse />
          {t('gitHubLogin.asking')}
        </span>
      )}
      <span className="onboarding-rise flex items-center gap-2" style={{ '--i': 3 } as React.CSSProperties}>
        {code && (
          <Button variant="secondary" size="sm" onClick={login.reopen}>
            <ExternalLink />
            {t('gitHubLogin.reopen')}
          </Button>
        )}
        <Button variant="quiet" size="sm" onClick={login.cancel}>
          {t('gitHubLogin.cancel')}
        </Button>
      </span>
    </div>
  )
}
