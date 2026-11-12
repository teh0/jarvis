// A card's detail, opened by a click on it: what is rare on the page — where it is declared, how it is reached, its
// tokens, a secret written in plain text, its tools — and the gestures that go with it (remove, edit the file).
import { t } from '../../../../shared/i18n'
import type { McpServer } from '../../../../shared/mcp'
import type { McpTool } from '../../../../shared/mcpHealth'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription } from '@/components/ui/dialog'
import { ExternalLink } from '@/components/ui/icons'
import { StateLabel } from '@/components/ui/state'
import { ServiceTile, StateWord, type CardState } from './mcpCard'

/** A fact of the detail: its label, its value — in mono when it comes from the machine. */
export type Fact = { label: string; value: React.ReactNode; mono?: boolean }

/** The detail's frame: the service's tile and name, what it does, its facts in one framed list, its tools, its gestures. */
export function McpDetail({
  name,
  icon,
  tint,
  address,
  about,
  note,
  state,
  stateAction,
  facts,
  tools,
  docs,
  actions,
  onClose,
}: {
  name: string
  icon?: string
  tint?: string
  address?: string
  /** what it does; none for a server I don't know: its address says it */
  about?: string
  note?: string
  state: CardState
  /** the gesture its state calls for, beside it */
  stateAction?: React.ReactNode
  facts: Fact[]
  tools?: McpTool[]
  docs?: string
  actions?: React.ReactNode
  onClose: () => void
}): React.JSX.Element {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        heading={
          <span className="flex min-w-0 items-center gap-3">
            <ServiceTile icon={icon} tint={tint} name={name} address={address} size="sm" />
            <span className="truncate">{name}</span>
          </span>
        }
        className="sm:max-w-xl"
        // One column that never grows past the dialog: a long path or address wraps or is cut, it never pushes the gestures out.
        bodyClassName="grid-cols-[minmax(0,1fr)] gap-5"
      >
        {(about || note) && (
          <DialogDescription className="flex flex-col gap-1.5">
            {about && <span>{about}</span>}
            {note && note !== about && <span className="text-xs">{note}</span>}
          </DialogDescription>
        )}
        <dl className="flex flex-col divide-y divide-subtle rounded-card border border-subtle">
          <DetailLine label={t('mcpSection.detail.state')}>
            <StateWord state={state} />
            {stateAction}
          </DetailLine>
          {facts.map((f) => (
            <DetailLine key={f.label} label={f.label} mono={f.mono}>
              {f.value}
            </DetailLine>
          ))}
        </dl>
        {tools && tools.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="flex items-baseline gap-2 text-sm font-medium text-default">
              {t('mcpSection.detail.tools')}
              <span className="font-mono text-xs font-normal text-muted tabular-nums">{tools.length}</span>
            </h3>
            <ul className="flex max-h-52 flex-col overflow-y-auto rounded-card border border-subtle p-1.5">
              {tools.map((x) => (
                <li key={x.name} className="flex min-w-0 flex-col gap-0.5 rounded-control px-2 py-1.5">
                  <span className="truncate font-mono text-xs text-default">{x.name}</span>
                  {x.description && <span className="line-clamp-1 text-xs text-muted">{x.description}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {(docs || actions) && (
          <div className="flex items-center gap-2 pt-1">
            {docs && (
              <Button variant="link" size="inline" type="button" onClick={() => window.open(docs)} className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
                <ExternalLink className="size-3.5" />
                {t('mcpProposals.docs')}
              </Button>
            )}
            <span className="ml-auto flex items-center gap-2">{actions}</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** One fact: its label on the left, its value and its gesture on the right. */
function DetailLine({ label, mono = false, children }: { label: string; mono?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex min-h-11 items-center gap-4 px-3 py-2">
      <dt className="w-32 shrink-0 text-sm text-muted">{label}</dt>
      <dd className={mono ? 'flex min-w-0 flex-1 items-center justify-between gap-3 font-mono text-xs break-all text-default' : 'flex min-w-0 flex-1 items-center justify-between gap-3 text-sm text-default'}>{children}</dd>
    </div>
  )
}

/** What a server launches or calls, as its facts: how it is reached, then the address or the command line. */
export function reachFacts(s: McpServer): Fact[] {
  return [
    { label: t('mcpSection.detail.transport'), value: 'type' in s && s.type ? s.type : 'stdio', mono: true },
    'url' in s
      ? { label: t('mcpSection.detail.url'), value: s.url, mono: true }
      : { label: t('mcpSection.detail.command'), value: `${s.command} ${(s.args ?? []).join(' ')}`, mono: true },
  ]
}

/** The variables a server reads, each with whether it reaches the sessions. */
export function varsFact(vars: string[], env: Record<string, boolean>, action?: React.ReactNode): Fact {
  return {
    label: t('mcpSection.detail.variables'),
    value: (
      <>
        <span className="flex min-w-0 flex-col gap-1">
          {vars.map((v) => (
            <span key={v} className="flex min-w-0 items-center gap-2">
              <code className="truncate font-mono text-xs text-default">{v}</code>
              <StateLabel state={env[v] ? 'done' : 'pending'} label={env[v] ? t('mcpProposals.set') : t('mcpProposals.toSet')} muted />
            </span>
          ))}
        </span>
        {action}
      </>
    ),
  }
}
