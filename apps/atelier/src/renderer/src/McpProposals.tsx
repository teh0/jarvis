import { useEffect, useState } from 'react'
import { SquareArrowOutUpRight } from '@/components/design/icons'
import ServiceMark from './ServiceMark'
import type { Proposal } from '../../shared/mcp'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { StateLabel } from '@/components/design/state'
import { RowGroup, EmptyRow } from '@/components/design/settings'

/**
 * Whether each variable reaches the project's sessions (its secrets, or the machine's environment),
 * read once the names are known and again when `tick` moves. Never a value.
 */
export function useEnvHas(names: string[], project: string, tick = 0): Record<string, boolean> {
  const [has, setHas] = useState<Record<string, boolean>>({})
  const key = [...new Set(names)].sort().join(',')
  useEffect(() => {
    if (key) void window.atelier.envHas(key.split(','), project).then(setHas)
  }, [key, project, tick])
  return has
}

/**
 * The servers proposed for a project's stack, as checkboxes, in the
 * project's MCP tab. A checked server is in
 * the `.mcp.json` (or about to be); its token goes in an environment variable
 * whose NAME is given here — never a value.
 */
export default function McpProposals({
  proposals,
  checked,
  onToggle,
  project,
  tick,
}: {
  proposals: Proposal[]
  checked: (id: string) => boolean
  onToggle: (p: Proposal, on: boolean) => void
  project: string
  tick: number
}): React.JSX.Element {
  const env = useEnvHas(proposals.flatMap((p) => p.entry.vars), project, tick)
  return (
    <RowGroup>
      {proposals.length === 0 && <EmptyRow>{t('mcpProposals.none')}</EmptyRow>}
      {proposals.map((p) => {
        const on = checked(p.entry.id)
        return (
          <div key={p.entry.id} className="bureau-rang flex min-h-10 items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 py-1.5">
            <Checkbox checked={on} onCheckedChange={(v) => onToggle(p, v === true)} aria-label={p.entry.name} />
            <ServiceMark icon={p.entry.icon} tint={p.entry.tint} size={14} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="font-mono text-small">{p.entry.id}</span>
                <span className="text-small text-muted-foreground">{t('mcpProposals.for', { what: p.because })}</span>
              </span>
              {p.entry.note && <span className="block text-small text-muted-foreground">{p.entry.note}</span>}
            </span>
            {on && p.entry.vars.length > 0 && (
              <span className="flex shrink-0 flex-col items-end gap-1">
                {p.entry.vars.map((v) => (
                  <span key={v} className="flex items-center gap-2 text-small text-muted-foreground">
                    {/(TOKEN|KEY|SECRET)/.test(v) ? t('mcpProposals.inVariable') : t('mcpProposals.valueIn')}
                    <code className="font-mono text-small text-[var(--reading-foreground)]">{v}</code>
                    <StateLabel
                      state={env[v] ? 'done' : 'pending'}
                      label={env[v] ? t('mcpProposals.set') : t('mcpProposals.toSet')}
                      muted
                    />
                  </span>
                ))}
              </span>
            )}
            {p.entry.docs && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0 text-[var(--bureau-ink-muted)]"
                title={t('mcpProposals.docs')}
                aria-label={t('mcpProposals.docsOf', { name: p.entry.name })}
                onClick={() => window.open(p.entry.docs)}
              >
                <SquareArrowOutUpRight />
              </Button>
            )}
          </div>
        )
      })}
    </RowGroup>
  )
}
