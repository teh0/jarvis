import { useEffect, useState } from 'react'
import { Trash2 } from '@/components/ui/icons'
import ServerHealth from './serverHealth'
import ServiceMark from './serviceMark'
import { catalogueOf, type McpServer } from '../../../../shared/mcp'
import type { McpHealth } from '../../../../shared/mcpHealth'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { StateLabel } from '@/components/ui/state'
import { EmptyState } from '@/components/ui/empty-state'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'

type Globals = Awaited<ReturnType<typeof window.atelier.mcpGlobals>>

/**
 * Jarvis's MCP servers for every project (main/mcp.ts globalFile), one row each: its logo, what it launches or calls,
 * whether it works and its tools on hover. Added by asking Jarvis (`mcp_add`), never by a form here. In a project
 * (`project` given): each one is switched on or off for it, and one its repo declares under the same name says the
 * repo's wins. In the settings: each one is removed from every project. Read again whenever a session changes a list.
 */
export default function GlobalMcp({ project, repo = {} }: { project?: string; repo?: Record<string, McpServer> }): React.JSX.Element | null {
  const [g, setG] = useState<Globals | null>(null)
  const [health, setHealth] = useState<Record<string, McpHealth>>({})
  useEffect(() => {
    const read = (force = false): void => {
      void window.atelier.mcpGlobals(project).then(setG)
      void window.atelier.mcpGlobalHealth(project, force).then(setHealth)
    }
    read()
    return window.atelier.onMcpChanged(() => read(true))
  }, [project])
  if (!g || (project && Object.keys(g.servers).length === 0)) return null

  const setOff = (name: string, off: boolean): void =>
    void window.atelier.mcpSetOff(project!, name, off).then(() => setG({ ...g, off: off ? [...g.off, name] : g.off.filter((x) => x !== name) }))

  return (
    <SettingsSection title={t('mcpSection.global.title')} lead={t('mcpSection.global.lead')} className={project ? 'mt-5' : undefined}>
      <RowGroup>
        {Object.keys(g.servers).length === 0 && <EmptyState inline>{t('mcpSection.global.none')}</EmptyState>}
        {Object.entries(g.servers).map(([name, s]) => {
          const c = catalogueOf(name)
          const shadowed = name in repo
          const on = !g.off.includes(name)
          return (
            <SettingsRow
              key={name}
              before={<ServiceMark icon={c?.icon} tint={c?.tint} size={14} />}
              label={
                <span className="flex items-center gap-2">
                  {c?.name ?? name}
                  <span className="font-mono text-xs font-normal text-muted">{'type' in s && s.type ? s.type : 'stdio'}</span>
                </span>
              }
              description={
                <span className="block truncate font-mono">
                  {shadowed ? t('mcpSection.global.shadowed') : 'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}
                </span>
              }
            >
              {health[name] &&
                (on || !project) &&
                // Its token is asked by the session that installs it (secret_request, for every project), not here.
                (health[name].state === 'missing_token' || health[name].state === 'refused' ? (
                  <span title={health[name].missing.join(', ') || health[name].message}>
                    <StateLabel state="error" label={t(`mcpSection.health.${health[name].state}`)} />
                  </span>
                ) : (
                  <ServerHealth h={health[name]} login={{ project: project ?? '', name }} onToken={() => undefined} />
                ))}
              {project ? (
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <Checkbox checked={on && !shadowed} disabled={shadowed} onCheckedChange={(v) => setOff(name, v !== true)} />
                  {t('mcpSection.global.here')}
                </label>
              ) : (
                <Button
                  variant="quiet"
                  size="icon-sm"
                  onClick={() => void window.atelier.mcpRemoveGlobal(name)}
                  title={t('mcpSection.global.remove')}
                  aria-label={t('mcpSection.global.removeNamed', { name: c?.name ?? name })}
                >
                  <Trash2 />
                </Button>
              )}
            </SettingsRow>
          )
        })}
      </RowGroup>
    </SettingsSection>
  )
}
