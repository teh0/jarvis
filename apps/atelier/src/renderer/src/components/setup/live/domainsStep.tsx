// The prototype's recurring domains: each one shown, pre-selected, for the person's yes.
import { cn } from 'cn'
import { t } from '../../../../../shared/i18n'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { DOMAINS } from './script'

const TONE = { mockup: 'active', docs: 'active', studio: 'neutral' } as const

/**
 * The brief's recurring domains (skills/foundation-product/domains/), one row each: its options, the one
 * pre-selected and why — seen in the mockup, read in a document, or the studio's default — so nothing is
 * settled unseen; a click changes it.
 */
export function DomainsStep({ chosen, onChoose }: { chosen: Record<string, string>; onChoose: (domain: string, option: string) => void }): React.JSX.Element {
  return (
    <div className="flex flex-col divide-y divide-subtle rounded-card border border-subtle bg-surface-high">
      {DOMAINS.map((d) => {
        const on = chosen[d.id] ?? d.options[0]
        return (
          <section key={d.id} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium text-default">{d.name}</h3>
              <Pill tone={TONE[d.source]} size="sm">{t(`proto.source.${d.source}`)}</Pill>
              {d.where && <span className="text-xs text-muted">{d.where}</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {d.options.map((o) => (
                <Pressable
                  key={o}
                  onClick={() => onChoose(d.id, o)}
                  className={cn('rounded-control border px-2.5 py-1 text-left text-xs', o === on ? 'border-active bg-surface-highest text-default' : 'border-subtle text-muted hover:border-strong')}
                >
                  {o}
                </Pressable>
              ))}
            </div>
            {d.note && <p className="text-xs text-warning-text">{d.note}</p>}
          </section>
        )
      })}
    </div>
  )
}
