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

/**
 * A session's MCP servers in trouble (shared/mcpAlerts.ts), at the end of its conversation: one quiet line per server —
 * its mark, that it is not plugged into this session and why —, « Se connecter » signs in from this session when the
 * server logs in by the browser (its tools arrive at once), else « Réparer » opens the project's MCP page (each server
 * tried there, the token to paste or replace); « Ignorer » hides it here. Nobody works on without a server unseen.
 */
export function McpAlerts({ chatKey, project, className }: { chatKey: string; project: string; className?: string }): React.JSX.Element | null {
  const [alerts, setAlerts] = useState<McpAlert[]>([])
  const [hidden, setHidden] = useState<string[]>([])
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
      {shown.map((a) => {
        const c = catalogueOf(a.server)
        return (
          <div key={a.server} className="flex w-full max-w-thread min-w-0 items-center gap-3 rounded-card border border-warning/35 bg-warning/8 px-3 py-2">
            <ServiceMark icon={c?.icon} tint={c?.tint} size={16} />
            <span className="min-w-0 flex-1 text-sm text-default">
              {t('mcpAlerts.line', { server: c?.name ?? a.server })}
              <span className="text-muted"> · {t(`mcpAlerts.cause.${a.cause}`)}</span>
            </span>
            <Button variant="ghost" size="sm" className="text-subtle" onClick={() => setHidden((h) => [...h, `${a.server}:${a.cause}`])}>
              {t('mcpAlerts.ignore')}
            </Button>
            {a.cause === 'needs_login' ? (
              <LoginButton project={project} name={a.server} chatKey={chatKey} />
            ) : (
              <Button variant="secondary" size="sm" onClick={() => navigation.current?.openApp('mcp', project)}>
                {t('mcpAlerts.fix')}
              </Button>
            )}
          </div>
        )
      })}
    </div>
  )
}
