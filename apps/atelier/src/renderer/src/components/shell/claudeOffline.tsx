import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Login } from '@/components/ui/icons'
import { Dialog, DialogSheet, DialogTitle } from '@/components/ui/dialog'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { LoginWaiting, loginEndedText, useClaudeAccounts } from '@/components/settings/claudeAccounts'
import './claudeOffline.css'

/**
 * Jarvis down (Theo, 2026-11-02: « le token d'auth de Claude a expiré… afficher à l'arrivée un Jarvis HS avec une popup
 * qui permet de reconnecter Claude »): when Claude refuses the account (main/claudeLogin.ts), the app goes grey behind a
 * window where Jarvis lies slumped, his eyes crossed out, sparks over his head; one button logs the account back in
 * through the browser, where it is, its sessions kept. « Later » leaves the app grey, with a way back to the window.
 */
export default function ClaudeOffline(): React.JSX.Element | null {
  const [lost, setLost] = useState<{ slug: string; label: string } | null>(null)
  const [later, setLater] = useState(false)
  const login = useClaudeAccounts(false)
  useEffect(() => {
    // A Jarvis started before this window knew of it has no `lost`.
    if (!window.atelier.claude?.lost) return
    const read = (): void => void window.atelier.claude.lost().then((x) => {
      setLost(x)
      if (x) setLater(false)
    })
    read()
    return window.atelier.claude.onLost(read)
  }, [])
  // The app behind goes grey while Claude is out of reach — and comes back in colour when this goes (the welcome hides it).
  useEffect(() => {
    if (lost) document.documentElement.dataset.claudeLost = ''
    else delete document.documentElement.dataset.claudeLost
    return () => void delete document.documentElement.dataset.claudeLost
  }, [lost])
  if (!lost) return null
  // Out of the app's tree, so the grey over it leaves this way back in colour.
  if (later)
    return createPortal(
      <Button size="sm" className="claude-offline-back fixed right-4 bottom-4 z-50" onClick={() => setLater(false)}>
        <JarvisMark size={18} down />
        {t('claudeOffline.back')}
      </Button>,
      document.body,
    )
  return (
    <Dialog open onOpenChange={(o) => !o && setLater(true)}>
      <DialogSheet above onOpenAutoFocus={(e) => e.preventDefault()} className="w-[min(440px,calc(100%-2rem))] flex-col items-center px-8 pt-8 pb-6 text-center">
        <div className="claude-offline-figure" aria-hidden>
          <span className="claude-offline-spark claude-offline-spark-a" />
          <span className="claude-offline-spark claude-offline-spark-b" />
          <span className="claude-offline-spark claude-offline-spark-c" />
          <div className="claude-offline-body">
            <span className="claude-offline-grey">
              <JarvisMark size={112} down />
            </span>
          </div>
        </div>
        <DialogTitle className="mt-5 heading-lg text-default">{t('claudeOffline.title')}</DialogTitle>
        <p className="mt-2 text-sm text-muted">{lost.label ? t('claudeOffline.body', { account: lost.label }) : t('claudeOffline.bodyMac')}</p>
        {login.adding ? (
          <LoginWaiting login={login} className="mt-5 w-full text-left" />
        ) : (
          <>
            {loginEndedText(login.login) && <p className="mt-3 text-sm text-danger-text">{loginEndedText(login.login)}</p>}
            <div className="mt-6 flex w-full flex-col gap-2">
              <Button onClick={() => login.reconnect()}>
                <Login />
                {t('claudeOffline.reconnect')}
              </Button>
              <Button variant="ghost" onClick={() => setLater(true)}>
                {t('claudeOffline.later')}
              </Button>
            </div>
          </>
        )}
        <p className="mt-4 text-xs text-faint">{t('claudeOffline.note')}</p>
      </DialogSheet>
    </Dialog>
  )
}
