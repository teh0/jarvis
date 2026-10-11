import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { SettingsSection, RowGroup, SettingsRow, EmptyRow } from '@/components/design/settings'
import ServiceMark from '../ServiceMark'
import McpProposals, { VariableHint } from '../McpProposals'
import { SecretRisk } from '../McpSection'
import {
  catalogueOf,
  proposalsFor,
  secretKind,
  toVariables,
  type McpContext,
  type McpServer,
  type Proposal,
} from '../../../shared/mcp'
import { t } from '../../../shared/i18n'

const lineOf = (s: McpServer): string => ('url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`)

/**
 * « Les serveurs MCP »: the servers found in the repo's `.mcp.json` — a secret
 * in plain text is red, and « Passer en variable » rewrites the entry with a
 * `${VAR}` — then those proposed for its stack, as checkboxes. Every change is
 * written to the `.mcp.json` at once, the only file of the repo it touches.
 */
export default function McpStep({ project }: { project: string }): React.JSX.Element {
  const [servers, setServers] = useState<Record<string, McpServer> | null>(null)
  const [context, setContext] = useState<McpContext | null>(null)
  // Fixed when the step opens: a server checked here stays in the list, to be unchecked.
  const [proposals, setProposals] = useState<Proposal[] | null>(null)
  const [moved, setMoved] = useState<Record<string, string[]>>({})
  const [error, setError] = useState<string | null>(null)

  const reload = async (): Promise<Record<string, McpServer>> => {
    const r = await window.atelier.readMcp(project)
    setServers(r.servers)
    return r.servers
  }

  useEffect(() => {
    void Promise.all([reload(), window.atelier.mcpContext(project)]).then(([s, c]) => {
      setContext(c)
      setProposals(proposalsFor(c, s))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project])

  const run = async (change: () => Promise<unknown>): Promise<void> => {
    setError(null)
    try {
      await change()
    } catch (e) {
      setError(t('mcpStep.failed', { reason: e instanceof Error ? e.message : String(e) }))
    }
    await reload()
  }

  const toVariable = (name: string, s: McpServer): void => {
    const r = toVariables(name, s)
    void run(async () => {
      await window.atelier.putMcp(project, name, r.server)
      setMoved((m) => ({ ...m, [name]: r.vars }))
    })
  }

  const proposed = new Set((proposals ?? []).map((p) => p.entry.id))
  const found = Object.entries(servers ?? {}).filter(([name]) => !proposed.has(name))

  return (
    <>
      <SettingsSection title={t('mcpStep.found')}>
        <RowGroup>
          {servers === null && <EmptyRow>{t('settings.reading')}</EmptyRow>}
          {servers !== null && found.length === 0 && <EmptyRow>{t('mcpStep.noneFound')}</EmptyRow>}
          {found.map(([name, s]) => {
            const c = catalogueOf(name)
            const k = secretKind(s)
            const exposed = k === 'inline' || k === 'argv'
            return (
              <SettingsRow
                key={name}
                label={
                  <span className="flex items-center gap-2">
                    <ServiceMark icon={c?.icon} tint={c?.tint} size={14} />
                    {name}
                  </span>
                }
                mono
                description={
                  moved[name] ? (
                    <VariableHint vars={moved[name]} committed={context?.committed ?? null} />
                  ) : (
                    <span className="block truncate font-mono">{lineOf(s)}</span>
                  )
                }
              >
                {exposed && (
                  <Button variant="outline" size="sm" className="h-6 text-note" onClick={() => toVariable(name, s)}>
                    {t('mcpStep.toVariable')}
                  </Button>
                )}
                <SecretRisk k={k} />
              </SettingsRow>
            )
          })}
        </RowGroup>
      </SettingsSection>

      <SettingsSection title={t('mcpStep.proposed')}>
        {proposals === null ? (
          <RowGroup>
            <EmptyRow>{t('settings.reading')}</EmptyRow>
          </RowGroup>
        ) : (
          <McpProposals
            proposals={proposals}
            checked={(id) => !!servers && id in servers}
            onToggle={(p, on) =>
              void run(() => window.atelier.putMcp(project, p.entry.id, on ? structuredClone(p.entry.template) : null))
            }
          />
        )}
      </SettingsSection>
      {error && <p className="mt-3 text-ui text-etat-danger-texte">{error}</p>}
    </>
  )
}
