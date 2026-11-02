import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { McpServer } from '../../../../shared/mcp'
import type { McpHealth } from '../../../../shared/mcpHealth'
import { Button } from '@/components/ui/button'
import { StateLabel } from '@/components/ui/state'
import { KeyRound, RotateCw } from '@/components/ui/icons'
import { HOUR } from '@/components/conversation/blocks'

/**
 * Whether each server of a repo really works (shared/mcpHealth.ts): read as the page opens and whenever the file as
 * written changes, tried again on « Revérifier » and once a token is pasted (`tick`). `recheck`: when it was tried and
 * the button that tries again.
 */
export function useMcpHealth(repo: string, onDisk: Record<string, McpServer>, loaded: boolean, tick: number): { health: Record<string, McpHealth> | null; recheck: React.ReactNode } {
  const [health, setHealth] = useState<Record<string, McpHealth> | null>(null)
  const [checking, setChecking] = useState(false)
  const check = (force: boolean): void => {
    if (typeof window.atelier.mcpHealth !== 'function') return
    setChecking(true)
    void window.atelier.mcpHealth(repo, force).then((h) => {
      setHealth(h)
      setChecking(false)
    })
  }
  useEffect(() => {
    if (loaded) check(tick > 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDisk, loaded, tick])
  const checkedAt = Object.values(health ?? {}).map((h) => h.checkedAt).sort()[0]
  const recheck = (
    <>
      {checkedAt && <span className="text-xs text-muted">{t('mcpSection.health.checkedAt', { time: HOUR.format(new Date(checkedAt)) })}</span>}
      <Button variant="ghost" size="sm" disabled={checking} onClick={() => check(true)}>
        <RotateCw className={cn(checking && 'animate-spin motion-reduce:animate-none')} />
        {t('mcpSection.health.recheck')}
      </Button>
    </>
  )
  return { health, recheck }
}

/**
 * A server's state, tried as a session would (shared/mcpHealth.ts), and the one gesture it calls for (Paperclip's
 * button by cause): a token to paste when one is missing, to replace when it was refused; the server's own words on
 * hover. A server signed into in the browser is signed into from a session (`/mcp`): Claude keeps that login.
 */
export default function ServerHealth({ h, onToken }: { h: McpHealth; onToken: (names: string[]) => void }): React.JSX.Element {
  const word = t(`mcpSection.health.${h.state}`)
  const said = h.message ? `${word} : ${h.message}` : undefined
  if (h.state === 'missing_token')
    return (
      <Button variant="secondary" size="sm" onClick={() => onToken(h.missing)}>
        <KeyRound />
        {t('mcpSection.pasteToken')}
      </Button>
    )
  if (h.state === 'refused')
    return (
      <>
        <span title={said}>
          <StateLabel state="error" label={word} />
        </span>
        <Button variant="secondary" size="sm" onClick={() => onToken([])}>
          <KeyRound />
          {t('mcpSection.health.replace')}
        </Button>
      </>
    )
  if (h.state === 'ok') return <StateLabel state="done" label={h.tools === null ? word : t('mcpSection.health.okTools', { count: h.tools })} />
  if (h.state === 'local') return <StateLabel state="pending" label={word} muted />
  return (
    <span title={h.state === 'needs_login' ? t('mcpSection.health.loginHow') : said}>
      <StateLabel state={h.state === 'needs_login' ? 'waitingOnYou' : 'error'} label={word} />
    </span>
  )
}
