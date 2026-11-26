import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { LoginAsk } from '../../../../shared/mcpLogin'
import { Button } from '@/components/ui/button'
import { QuestionFrame } from '@/components/question/frame'
import { ExternalLink, Loader2 } from '@/components/ui/icons'
import { ServerMark } from '@/components/project/serviceMark'

/** The sign-ins sessions wait on (`mcp_login`, main/mcpSignIn.ts), read again whenever they change. */
export function useLoginAsks(): LoginAsk[] {
  const [asks, setAsks] = useState<LoginAsk[]>([])
  useEffect(() => {
    if (typeof window.atelier.mcpLoginAsks !== 'function') return
    const read = (): void => void window.atelier.mcpLoginAsks().then(setAsks)
    read()
    return window.atelier.onMcpLoginAsks(read)
  }, [])
  return asks
}

/**
 * The sign-ins a conversation's session waits on, at the end of its stream (thread.tsx), as its secrets are: a card
 * each, « Se connecter » opening the server's page in a window of Jarvis. `folder`: the session's own.
 */
export function McpLoginBlocks({ folder, className }: { folder: string; className?: string }): React.JSX.Element | null {
  const mine = useLoginAsks().filter((a) => a.folder === folder)
  if (mine.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {mine.map((a) => (
        <LoginCard key={a.id} ask={a} />
      ))}
    </div>
  )
}

/**
 * One request: the server, what will happen, « Pas maintenant » and « Se connecter ». Under way — the page open in the
 * browser —, it says to finish there, and offers to open the page again or to stop, the card staying to try again
 * (Theo, 2026-11-26: « c'est chiant car je ne peux pas relancer la demande »). The session gets the result.
 */
export function LoginCard({ ask: a }: { ask: LoginAsk }): React.JSX.Element {
  // Under way as main says it (a card drawn again keeps it), or from the click until main has said.
  const [clicked, setClicked] = useState(false)
  const busy = clicked || !!a.connecting
  const answer = (go: boolean): void => {
    setClicked(go)
    void window.atelier.mcpLoginAnswer(a.id, go).finally(() => setClicked(false))
  }
  const stop = (): void => {
    setClicked(false)
    void window.atelier.mcpLoginStop(a.id)
  }
  return (
    <QuestionFrame waiting>
      <div className="flex min-w-0 items-start gap-3">
        <ServerMark server={a.name} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="heading-md text-default">{t('mcpLogin.block', { server: a.label })}</span>
          <p className="text-sm text-subtle">{busy ? t('mcpLogin.under') : t('mcpLogin.how', { server: a.label })}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {busy ? (
          <>
            <Button variant="ghost" size="sm" className="text-subtle" onClick={stop}>
              {t('mcpLogin.stop')}
            </Button>
            <Button size="sm" variant="secondary" className="min-w-24" onClick={() => void window.atelier.mcpLoginReopen(a.id)}>
              <Loader2 className="animate-spin motion-reduce:animate-none" />
              {t('mcpLogin.reopen')}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="sm" className="text-subtle" onClick={() => answer(false)}>
              {t('mcpLogin.later')}
            </Button>
            <Button size="sm" className="min-w-24" onClick={() => answer(true)}>
              <ExternalLink />
              {t('mcpLogin.connect')}
            </Button>
          </>
        )}
      </div>
    </QuestionFrame>
  )
}
