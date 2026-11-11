import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { ExternalLink, Loader2 } from '@/components/ui/icons'

/**
 * « Se connecter » for a server that logs in by the browser (main/mcpSignIn.ts): its page opens in a window of Jarvis,
 * Claude Code keeps the login. The same button on the MCP pages and in a conversation's alert; `chatKey` signs in from
 * that conversation's own session, whose tools arrive at once. A failure is said on the button's hover.
 */
export default function LoginButton({ project, name, chatKey = '', onDone }: { project: string; name: string; chatKey?: string; onDone?: () => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const go = (): void => {
    setBusy(true)
    setFailed('')
    void window.atelier
      .mcpLogin(project, name, chatKey)
      .then((r) => {
        if (r.status === 'failed') setFailed(r.message)
        if (r.status === 'connected') onDone?.()
      })
      .finally(() => setBusy(false))
  }
  return (
    <Button variant="secondary" size="sm" disabled={busy} onClick={go} title={failed ? t('mcpLogin.failed', { reason: failed }) : t('mcpSection.health.loginHow')}>
      {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <ExternalLink />}
      {busy ? t('mcpLogin.connecting') : t('mcpLogin.connect')}
    </Button>
  )
}
