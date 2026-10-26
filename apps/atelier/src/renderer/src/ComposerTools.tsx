import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import type { Effort, ModelChoice } from '../../shared/models'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Check, ChevronDown, Download } from '@/components/design/icons'
import { UsageBreakdown, dollars, useContextWindow, useSessionUsage } from './SessionUsage'

/**
 * What the composer says of the conversation, in its own bar at the right of the send, as ChatGPT and Codex put it
 * (Theo, 2026-10-26: « pas fan de cet affichage des infos en bas du textarea ») — no more mono line under the box:
 * a ring for the context, which opens on what it consumed and the export; the model and its effort, a real menu.
 */
export function ComposerTools({ chatKey, session, onExport }: { chatKey: string; session: string; onExport?: () => void }): React.JSX.Element {
  const c = useContextWindow(session)
  const usage = useSessionUsage(session)
  const percent = c && c.windowSize > 0 ? Math.round((100 * (c.baseline + c.conversation)) / c.windowSize) : null
  return (
    <>
      {session && (
        <HoverCard openDelay={150} closeDelay={120}>
          <HoverCardTrigger asChild>
            <button type="button" aria-label={percent === null ? t('composer.context') : t('chatView.context', { percent })} className="grid size-8 shrink-0 place-items-center transition-colors duration-120 hover:bg-[var(--bureau-survol)]">
              <ContextRing percent={percent ?? 0} />
            </button>
          </HoverCardTrigger>
          <HoverCardContent align="end" side="top" className="w-[400px] overflow-hidden p-0">
            <div className="flex flex-col gap-1.5 px-4 pt-3 pb-2">
              <div className="flex items-baseline gap-2 text-body text-[var(--strong-foreground)]">
                <span className="flex-1 font-medium">{t('composer.context')}</span>
                <span className="font-mono text-small tabular-nums">{percent === null ? '—' : `${percent} %`}</span>
              </div>
              <span className="h-1 overflow-hidden bg-[var(--bureau-creux)]" aria-hidden>
                <i className={cn('block h-full', (percent ?? 0) >= 80 ? 'bg-[var(--state-attention)]' : 'bg-[var(--reading-foreground)]')} style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
              </span>
              <span className="text-small text-[var(--bureau-ink-muted)]">{t('composer.contextHint')}</span>
            </div>
            {usage && usage.total > 0 && <UsageBreakdown usage={usage} main={usage.main.input + usage.main.cache + usage.main.output} />}
            {c && c.cost > 0 && <p className="px-4 pb-2 text-small text-[var(--bureau-ink-muted)]">{t('composer.cost', { cost: dollars(c.cost) })}</p>}
            {onExport && (
              <button type="button" onClick={onExport} className="flex h-10 w-full items-center gap-2 border-t border-[var(--bureau-filet)] px-4 text-left text-body text-[var(--reading-foreground)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--strong-foreground)]">
                <Download className="size-4 text-[var(--bureau-ink-muted)]" />
                {t('chatView.export')}
              </button>
            )}
          </HoverCardContent>
        </HoverCard>
      )}
      {chatKey && <ModelMenu chatKey={chatKey} />}
    </>
  )
}

/** How much of the context is used: a ring of 16 px, its arc in the reading ink, amber past 80 %. */
export function ContextRing({ percent }: { percent: number }): React.JSX.Element {
  const r = 6
  const round = 2 * Math.PI * r
  const p = Math.max(0, Math.min(100, percent))
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden className="-rotate-90">
      <circle cx={8} cy={8} r={r} fill="none" stroke="var(--bureau-filet-fort)" strokeWidth={2} />
      {p > 0 && <circle cx={8} cy={8} r={r} fill="none" stroke={p >= 80 ? 'var(--state-attention)' : 'var(--bureau-ink-muted)'} strokeWidth={2} strokeDasharray={`${(round * Math.max(p, 4)) / 100} ${round}`} />}
    </svg>
  )
}

let listed: Promise<ModelChoice[]> | null = null

/** The model and its effort, « Opus Élevé ⌄ », as ChatGPT's; a choice holds for this conversation, from its next answer. */
function ModelMenu({ chatKey }: { chatKey: string }): React.JSX.Element | null {
  const [models, setModels] = useState<ModelChoice[]>([])
  const [now, setNow] = useState<{ model: string; effort: Effort | '' } | null>(null)
  useEffect(() => {
    // A main process older than this window (Jarvis not restarted since the update) has no model to tell: no menu.
    if (typeof window.atelier.chat.model !== 'function') return
    listed ??= window.atelier.models()
    void listed.then(setModels)
    void window.atelier.chat.model(chatKey).then(setNow)
  }, [chatKey])
  if (!now) return null
  const model = models.find((m) => m.value === now.model)
  const choose = (m: string, e: Effort | ''): void => {
    setNow({ model: m, effort: e })
    void window.atelier.chat.setModel(chatKey, m, e)
  }
  return <ModelButton name={model?.name ?? now.model} effort={now.effort} models={models} model={now.model} onChoose={choose} />
}

/** The button and its menu: the models, then the efforts of the one chosen. Drawn alone on the System page. */
export function ModelButton({
  name,
  effort,
  models = [],
  model = '',
  onChoose,
}: {
  name: string
  effort: Effort | ''
  models?: ModelChoice[]
  model?: string
  onChoose?: (model: string, effort: Effort | '') => void
}): React.JSX.Element {
  const efforts = models.find((m) => m.value === model)?.efforts ?? []
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex h-8 shrink-0 items-center gap-1.5 px-2 text-body transition-colors duration-120 hover:bg-[var(--bureau-survol)] data-[state=open]:bg-[var(--bureau-survol)]">
          <span className="font-medium text-[var(--strong-foreground)]">{name}</span>
          {effort && <span className="text-[var(--bureau-ink-muted)]">{t(`composer.effort.${effort}`)}</span>}
          <ChevronDown className="size-3.5 text-[var(--bureau-ink-faint)]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="min-w-[240px]">
        <DropdownMenuLabel>{t('composer.model')}</DropdownMenuLabel>
        {models.map((m) => (
          // Its name alone: the SDK's descriptions are in English, and a name says enough here.
          <DropdownMenuItem key={m.value} onSelect={() => onChoose?.(m.value, m.efforts.includes(effort as Effort) ? effort : '')} className="justify-between gap-6">
            {m.name}
            {m.value === model && <Check className="size-3.5 shrink-0" />}
          </DropdownMenuItem>
        ))}
        {efforts.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('composer.effortLabel')}</DropdownMenuLabel>
            {(['', ...efforts] as (Effort | '')[]).map((e) => (
              <DropdownMenuItem key={e || 'auto'} onSelect={() => onChoose?.(model, e)} className="justify-between gap-6">
                {t(`composer.effort.${e || 'auto'}`)}
                {e === effort && <Check className="size-3.5" />}
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
