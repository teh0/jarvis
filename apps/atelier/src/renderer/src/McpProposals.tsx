import { useEffect, useState } from 'react'
import { SquareArrowOutUpRight } from 'lucide-react'
import ServiceMark from './ServiceMark'
import type { Proposal } from '../../shared/mcp'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { StateLabel } from '@/components/design/state'
import { RowGroup, EmptyRow } from '@/components/design/settings'

/** Whether each variable is set for the sessions, read once the names are known. Never a value. */
export function useEnvHas(names: string[]): Record<string, boolean> {
  const [has, setHas] = useState<Record<string, boolean>>({})
  const key = [...new Set(names)].sort().join(',')
  useEffect(() => {
    if (key) void window.atelier.envHas(key.split(',')).then(setHas)
  }, [key])
  return has
}

/**
 * The servers proposed for a project's stack, as checkboxes: the tunnel's
 * step and the project's MCP tab show the same rows. A checked server is in
 * the `.mcp.json` (or about to be); its token goes in an environment variable
 * whose NAME is given here — never a value.
 */
export default function McpProposals({
  proposals,
  checked,
  onToggle,
}: {
  proposals: Proposal[]
  checked: (id: string) => boolean
  onToggle: (p: Proposal, on: boolean) => void
}): React.JSX.Element {
  const env = useEnvHas(proposals.flatMap((p) => p.entry.vars))
  return (
    <RowGroup>
      {proposals.length === 0 && <EmptyRow>{t('mcpProposals.none')}</EmptyRow>}
      {proposals.map((p) => {
        const on = checked(p.entry.id)
        return (
          <div key={p.entry.id} className="flex min-h-11 items-center gap-3 px-3 py-2">
            <Checkbox checked={on} onCheckedChange={(v) => onToggle(p, v === true)} aria-label={p.entry.name} />
            <ServiceMark icon={p.entry.icon} tint={p.entry.tint} size={14} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="font-mono text-note">{p.entry.id}</span>
                <span className="text-note text-muted-foreground">{t('mcpProposals.for', { what: p.because })}</span>
              </span>
              {p.entry.note && <span className="block text-note text-muted-foreground">{p.entry.note}</span>}
            </span>
            {on && p.entry.vars.length > 0 && (
              <span className="flex shrink-0 flex-col items-end gap-1">
                {p.entry.vars.map((v) => (
                  <span key={v} className="flex items-center gap-2 text-note text-muted-foreground">
                    {/(TOKEN|KEY|SECRET)/.test(v) ? t('mcpProposals.inVariable') : t('mcpProposals.valueIn')}
                    <code className="rounded-[4px] border bg-muted px-1 font-mono text-note text-foreground">{v}</code>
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
                size="icon"
                className="size-7 shrink-0"
                title={t('mcpProposals.docs')}
                aria-label={t('mcpProposals.docsOf', { name: p.entry.name })}
                onClick={() => window.open(p.entry.docs)}
              >
                <SquareArrowOutUpRight className="size-3.5" />
              </Button>
            )}
          </div>
        )
      })}
    </RowGroup>
  )
}

/**
 * Where to put the value once a secret became a variable: the variable's
 * name, the shell profile, and — if the file is in git — that the old token
 * stays in the history. The value is never shown.
 */
export function VariableHint({ vars, committed }: { vars: string[]; committed: boolean | null }): React.JSX.Element {
  return (
    <span className="block text-note text-muted-foreground">
      {t('mcpProposals.moved', { names: vars.join(', '), first: vars[0] })}
      {committed && <> {t('mcpProposals.inHistory')}</>}
    </span>
  )
}
