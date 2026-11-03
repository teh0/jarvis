// The prototype's middle: the step at work, then what waits on you.
import { cn } from 'cn'
import { t } from '../../../../../shared/i18n'
import type { FolderFile } from '@/components/project/files'
import StackLogo from '@/components/project/stackLogo'
import { Prose } from '@/components/content/prose'
import { Button } from '@/components/ui/button'
import { Check, FileText, Loader2 } from '@/components/ui/icons'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { DomainsStep } from './domainsStep'
import { DRAFT, DROPPED, FINDINGS, LAYERS, PARTS, PROOF, type Ask } from './script'

export type Live = {
  states: Record<string, string>
  domains: Record<string, string>
  dropped: boolean
  findings: number
  draft: number
  asks: Ask[]
  answered: Record<string, string>
  stack: Record<string, string>
  files: FolderFile[]
  proof: number
  writing: string
}

/**
 * What the step at work shows (`step`: its path in the workflow, « brief/draft »): the drop of what you have, the
 * mockup's findings, the draft writing itself, the stack in cards, the skeleton's live line, the proof; a human
 * step ends on its button. Under it, always, the questions waiting on you: answered whenever, never in the way.
 */
export function Work({
  live,
  step,
  title,
  onDone,
  onAnswer,
  onPick,
  onChoose,
}: {
  live: Live
  step: string
  title: string
  onDone: (path: string) => void
  onAnswer: (a: Ask, label: string) => void
  onPick: (part: string, stack: string) => void
  onChoose: (domain: string, option: string) => void
}): React.JSX.Element {
  const human = live.states[step] === 'waiting'
  const top = step.split('/')[0]
  return (
    <div className="mx-auto flex max-w-[78ch] flex-col gap-6 px-6 py-6">
      <header className="flex flex-col gap-1">
        <h2 className="heading-lg text-default">{title || t('proto.readyTitle')}</h2>
        {live.writing && step !== 'brief/domains' && <span className="truncate font-mono text-xs text-muted">{t('proto.writing', { path: live.writing })}</span>}
      </header>

      {step === 'brief/sources' && (
        <Pressable
          onClick={() => onDone(step)}
          className="flex flex-col items-center gap-2 rounded-card border border-dashed border-normal bg-input px-6 py-10 text-center hover:border-strong"
        >
          <FileText className="size-6 text-muted" aria-hidden />
          <span className="text-sm text-default">{t('proto.drop')}</span>
          <span className="text-xs text-muted">{t('proto.dropHint')}</span>
        </Pressable>
      )}
      {top === 'brief' && step !== 'brief/sources' && step !== 'brief/domains' && (
        <div className="flex flex-wrap gap-1.5">
          {DROPPED.map((d) => (
            <Pill key={d} tone="plain" size="sm">
              <FileText />
              {d}
            </Pill>
          ))}
        </div>
      )}
      {step === 'brief/mockup' && (
        <ul className="flex flex-col gap-1.5">
          {FINDINGS.slice(0, live.findings).map((f) => (
            <li key={f} className="anim-appear flex items-center gap-2 text-sm text-default">
              <Check className="size-3.5 text-success-text" aria-hidden />
              {f}
            </li>
          ))}
        </ul>
      )}
      {step === 'brief/domains' && <DomainsStep chosen={live.domains} onChoose={onChoose} onDone={() => onDone(step)} />}
      {top === 'brief' && live.draft > 0 && step !== 'brief/domains' && (
        <div className="rounded-card border border-subtle bg-surface-high px-5 py-4">
          <Prose text={DRAFT.slice(0, live.draft)} />
        </div>
      )}

      {top === 'stack' && (
        <div className="flex flex-col gap-4">
          {PARTS.map((p) => (
            <section key={p.id} className="anim-appear flex flex-col gap-2">
              <h3 className="text-sm font-medium text-default">{p.name}</h3>
              <div className="grid grid-cols-2 gap-2">
                {p.choices.map((c) => {
                  const on = (live.stack[p.id] ?? p.choices.find((x) => x.reco)?.stack) === c.stack
                  return (
                    <Pressable
                      key={c.stack}
                      onClick={() => onPick(p.id, c.stack)}
                      className={cn('flex items-start gap-3 rounded-card border px-3 py-3 text-left', on ? 'border-active bg-surface-highest' : 'border-subtle bg-surface-high hover:border-strong')}
                    >
                      <StackLogo stack={c.stack} size={20} />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="flex items-center gap-2 text-sm font-medium text-default">
                          {c.stack}
                          {c.reco && <Pill tone="active" size="sm">{t('proto.reco')}</Pill>}
                        </span>
                        <span className="text-xs text-muted">{c.why}</span>
                      </span>
                    </Pressable>
                  )
                })}
              </div>
              {(step === 'stack/layers' || step === 'stack/layers-ok' || step === 'stack/write') && (
                <div className="flex flex-wrap gap-1.5">
                  {LAYERS.map((l) => (
                    <Pill key={l} tone="neutral" size="sm">{l}</Pill>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {(step === 'rules' || step === 'sign-in' || step === 'release' || step === 'scaffold') && live.writing && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t('proto.writing', { path: live.writing })}
        </p>
      )}
      {step === 'recap' && <p className="text-sm text-muted">{t('proto.recapLead')}</p>}
      {(step === 'prove' || step === 'apply' || step === 'ready') && (
        <ul className="flex flex-col gap-1.5 font-mono text-xs">
          {PROOF.slice(0, step === 'prove' ? live.proof : PROOF.length).map((p) => (
            <li key={p} className="anim-appear flex items-center gap-2 text-default">
              <Check className="size-3.5 text-success-text" aria-hidden />
              {p}
            </li>
          ))}
        </ul>
      )}

      {human && step !== 'brief/sources' && step !== 'brief/domains' && (
        <div className="flex items-center gap-3 rounded-card border border-warning/40 bg-warning/10 px-4 py-3">
          <span className="flex-1 text-sm text-default">{t(`proto.human.${step.replace('/', '_')}` as Parameters<typeof t>[0])}</span>
          <Button variant="primary" size="sm" onClick={() => onDone(step)}>
            {t('proto.yes')}
          </Button>
        </div>
      )}

      {live.asks.length > 0 && (
        <section className="flex flex-col gap-3 border-t border-subtle pt-5">
          <h3 className="flex items-center gap-2 text-sm font-medium text-default">
            {t('proto.asks')}
            <Pill tone="attention" size="sm">{live.asks.length}</Pill>
            <span className="text-xs font-normal text-muted">{t('proto.asksLead')}</span>
          </h3>
          {live.asks.map((a, i) => (
            <div key={a.id} className="flex flex-col gap-2 rounded-card border border-subtle bg-surface-high px-4 py-3">
              <span className="text-sm text-default">
                <span className="mr-2 font-mono text-muted">{i + 1}.</span>
                {a.question}
              </span>
              <div className="flex flex-wrap gap-2">
                {a.options.map((o) => (
                  <Button key={o.label} variant={o.reco ? 'secondary' : 'quiet'} size="sm" onClick={() => onAnswer(a, o.label)}>
                    {o.label}
                    <span className="text-xs text-muted">{o.cost}</span>
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
