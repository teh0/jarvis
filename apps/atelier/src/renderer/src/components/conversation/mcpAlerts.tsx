import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { catalogueOf } from '../../../../shared/mcp'
import type { McpAlert } from '../../../../shared/mcpAlerts'
import { Button } from '@/components/ui/button'
import { navigation } from '@/lib/navigation'
import ServiceMark from '@/components/project/serviceMark'
import LoginButton from '@/components/project/loginButton'
import { useLoginAsks } from '@/components/question/mcpLoginRequests'
import { ThreadCard } from '@/components/conversation/threadCard'

/**
 * A session's MCP servers in trouble (shared/mcpAlerts.ts), at the end of its conversation: one quiet line per server —
 * its mark, that it is not plugged into this session and why —, « Se connecter » signs in from this session when the
 * server logs in by the browser (its tools arrive at once), else « Réparer » opens the project's MCP page (each server
 * tried there, the token to paste or replace); « Ne plus afficher » hides that server for that cause in every
 * conversation, for good (Theo, 2026-12-09: « ça revient assez fréquemment et ça pollue le feed »): a server never
 * used but never signed into stays quiet, while one whose token is refused under way, another cause, still says so.
 */
const IGNORED = 'atelier.mcpAlerts.ignored'
const ignoredNow = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(IGNORED) ?? '[]')
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}
const ignore = (id: string): string[] => {
  const next = [...new Set([...ignoredNow(), id])]
  try {
    localStorage.setItem(IGNORED, JSON.stringify(next))
  } catch {
    /* hidden for this run only */
  }
  return next
}

export function McpAlerts({ chatKey, project, className }: { chatKey: string; project: string; className?: string }): React.JSX.Element | null {
  const [alerts, setAlerts] = useState<McpAlert[]>([])
  const [hidden, setHidden] = useState<string[]>(ignoredNow)
  useEffect(() => {
    if (typeof window.atelier.mcpAlerts !== 'function') return
    const read = (): void => void window.atelier.mcpAlerts(chatKey).then(setAlerts)
    read()
    return window.atelier.onMcpAlerts((key) => key === chatKey && read())
  }, [chatKey])
  // A server its session already asks to sign into has its card (mcp_login): never said twice.
  const asked = useLoginAsks().filter((x) => x.project === project).map((x) => x.name)
  const shown = alerts.filter((a) => !hidden.includes(`${a.server}:${a.cause}`) && !asked.includes(a.server))
  if (shown.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {shown.map((a) => (
        <McpAlertLine key={a.server} alert={a} project={project} chatKey={chatKey} onIgnore={() => setHidden((h) => [...new Set([...h, ...ignore(`${a.server}:${a.cause}`)])])} />
      ))}
    </div>
  )
}

/**
 * One server in trouble, as a card of the thread waiting on you (its rule amber, threadCard.tsx): its mark, that it is
 * not plugged in and why, « Ignorer », then the way to fix it.
 */
export function McpAlertLine({ alert: a, project, chatKey, onIgnore }: { alert: McpAlert; project: string; chatKey: string; onIgnore: () => void }): React.JSX.Element {
  const c = catalogueOf(a.server)
  return (
    <ThreadCard waiting className="max-w-thread flex-row items-center gap-3 py-2 pr-2">
      <ServiceMark icon={c?.icon} tint={c?.tint} size={16} />
      <span className="min-w-0 flex-1 text-sm text-default">
        {t('mcpAlerts.line', { server: c?.name ?? a.server })}
        <span className="text-muted"> · {t(`mcpAlerts.cause.${a.cause}`)}</span>
      </span>
      <Button variant="ghost" size="sm" className="text-subtle" onClick={onIgnore}>
        {t('mcpAlerts.ignore')}
      </Button>
      {a.cause === 'needs_login' ? (
        <LoginButton project={project} name={a.server} chatKey={chatKey} />
      ) : (
        <Button variant="secondary" size="sm" onClick={() => navigation.current?.openApp('mcp', project)}>
          {t('mcpAlerts.fix')}
        </Button>
      )}
    </ThreadCard>
  )
}
