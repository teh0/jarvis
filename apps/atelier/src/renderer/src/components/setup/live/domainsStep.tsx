// The prototype's recurring domains: one at a time, pre-selected, for the person's yes.
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { ArrowLeft, ArrowRight, Check } from '@/components/ui/icons'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { DOMAINS } from './script'

const TONE = { mockup: 'active', docs: 'active', studio: 'neutral' } as const

/**
 * The brief's recurring domains (skills/foundation-product/domains/), one per screen (Theo, 2026-11-03: « question
 * par question »): its options as cards, the one pre-selected and why — seen in the mockup, read in a document, or
 * the studio's default —; « Keep and go on » takes the pre-selection or the card clicked, so nothing is settled unseen.
 */
export function DomainsStep({ chosen, onChoose, onDone }: { chosen: Record<string, string>; onChoose: (domain: string, option: string) => void; onDone: () => void }): React.JSX.Element {
  const [i, setI] = useState(0)
  const d = DOMAINS[i]
  const on = chosen[d.id] ?? d.options[0]
  const next = (): void => {
    onChoose(d.id, on)
    if (i + 1 < DOMAINS.length) setI(i + 1)
    else onDone()
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="font-mono text-xs text-muted tabular-nums">{t('proto.domainCount', { n: i + 1, total: DOMAINS.length })}</span>
        <div className="flex flex-1 gap-1" aria-hidden>
          {DOMAINS.map((x, k) => (
            <span key={x.id} className={cn('h-1 flex-1 rounded-full', k < i ? 'bg-success/60' : k === i ? 'bg-text-default' : 'bg-text-faint/20')} />
          ))}
        </div>
      </div>
      <section key={d.id} className="anim-appear flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="heading-lg text-default">{d.name}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={TONE[d.source]} size="sm">{t(`proto.source.${d.source}`)}</Pill>
            {d.where && <span className="text-sm text-muted">{d.where}</span>}
          </div>
        </div>
        <div role="radiogroup" aria-label={d.name} className="flex flex-col gap-2">
          {d.options.map((o) => (
            <Pressable
              key={o}
              role="radio"
              aria-checked={o === on}
              onClick={() => onChoose(d.id, o)}
              className={cn('flex items-center gap-3 rounded-card border px-4 py-3 text-left text-sm', o === on ? 'border-active bg-surface-highest text-default' : 'border-subtle bg-surface-high text-muted hover:border-strong')}
            >
              <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border', o === on ? 'border-control-primary bg-control-primary text-control-primary' : 'border-normal')}>{o === on && <Check className="size-3" />}</span>
              {o}
            </Pressable>
          ))}
        </div>
        {d.note && <p className="text-sm text-warning-text">{d.note}</p>}
      </section>
      <div className="flex items-center gap-2">
        <Button variant="quiet" size="sm" disabled={i === 0} onClick={() => setI(i - 1)}>
          <ArrowLeft />
          {t('proto.previous')}
        </Button>
        <span className="flex-1" />
        <Button variant="primary" size="sm" onClick={next}>
          {i + 1 < DOMAINS.length ? t('proto.keepNext') : t('proto.keepLast')}
          <ArrowRight />
        </Button>
      </div>
    </div>
  )
}
