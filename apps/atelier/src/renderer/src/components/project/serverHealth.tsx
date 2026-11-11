import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { McpServer } from '../../../../shared/mcp'
import type { McpHealth, McpTool } from '../../../../shared/mcpHealth'
import { Button } from '@/components/ui/button'
import { StateLabel } from '@/components/ui/state'
import { KeyRound, RotateCw } from '@/components/ui/icons'
import { HOUR } from '@/components/conversation/blocks'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Pressable } from '@/components/ui/pressable'
import LoginButton from './loginButton'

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
 * button by cause): a token to paste when one is missing, to replace when it was refused, « Se connecter » when it
 * logs in by the browser (`login`: its project and name); the server's own words on hover. Claude keeps that login.
 */
export default function ServerHealth({ h, onToken, login }: { h: McpHealth; onToken: (names: string[]) => void; login?: { project: string; name: string } }): React.JSX.Element {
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
  if (h.state === 'ok') return h.tools === null ? <StateLabel state="done" label={word} /> : <ToolNames tools={h.tools} />
  if (h.state === 'local') return <StateLabel state="pending" label={word} muted />
  if (h.state === 'needs_login' && login)
    return (
      <>
        <StateLabel state="waitingOnYou" label={word} />
        <LoginButton project={login.project} name={login.name} />
      </>
    )
  return (
    <span title={h.state === 'needs_login' ? t('mcpSection.health.loginHow') : said}>
      <StateLabel state={h.state === 'needs_login' ? 'waitingOnYou' : 'error'} label={word} />
    </span>
  )
}

/**
 * A server that answered: its tools' count, and on hover or focus their names — what a session will be able to call
 * (`mcp__<server>__<tool>`), each with the first words of what it does.
 */
function ToolNames({ tools }: { tools: McpTool[] }): React.JSX.Element {
  const label = <StateLabel state="done" label={t('mcpSection.health.okTools', { count: tools.length })} />
  if (tools.length === 0) return label
  return (
    <HoverCard openDelay={200} closeDelay={80}>
      <HoverCardTrigger asChild>
        <Pressable aria-label={tools.map((x) => x.name).join(', ')} className="rounded-control outline-none focus-visible:ring-2 focus-visible:ring-focus/50">
          {label}
        </Pressable>
      </HoverCardTrigger>
      <HoverCardContent align="end" className="flex max-h-80 w-96 flex-col gap-1.5 overflow-y-auto">
        {tools.map((x) => (
          <span key={x.name} className="flex flex-col">
            <span className="font-mono text-xs text-default">{x.name}</span>
            {x.description && <span className="text-xs text-muted">{x.description}</span>}
          </span>
        ))}
      </HoverCardContent>
    </HoverCard>
  )
}
