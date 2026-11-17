// The Design page's index: every design deliverable of the project in its phase, done or not, each opening its canvas.
import { useMemo } from 'react'
import { cn } from 'cn'
import { frameUrl } from '../../../../shared/canvas'
import type { DeliverableCard, DeliverableState, DesignIndex } from '../../../../shared/designDeliverables'
import { pageKey, type FigmaView } from '../../../../shared/designFigma'
import { t } from '../../../../shared/i18n'
import { TriangleAlert } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { SectionHeader } from '@/components/ui/section-header'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { useSnapshots } from './useSnapshots'
import { FlowThumb } from '@/components/flow/flowDrawing'

const DOT: Record<DeliverableState, DotState> = { todo: 'todo', wip: 'active', done: 'success', skipped: 'neutral', figma: 'success' }

/** Made, here or in Figma: what the index counts as done. */
export const isMade = (c: DeliverableCard): boolean => c.state === 'done' || c.state === 'figma'

/** A card's name on screen: a deliverable's from the registry, the two groups' from the catalogue. */
export const cardName = (c: DeliverableCard, kind: 'deliverable' | 'notes' | 'others'): string => (kind === 'deliverable' ? c.name : t(`canvas.index.${kind}`))

/**
 * The index (the owner, 2026-11-16: the canvas in one mosaic was « un cafouillis »): the seven phases as rows in their
 * order, each with its deliverables as cards — the picture of each, its name, its state in a word —, then the notes at
 * the folder's root and what no deliverable holds, when there are some. A card opens its deliverable alone.
 */
export function DeliverableIndex({ slug, index, figma, onOpen }: { slug: string; index: DesignIndex; figma: FigmaView | null; onOpen: (id: string) => void }): React.JSX.Element {
  const aside = [index.notes && { card: index.notes, kind: 'notes' as const }, index.others && { card: index.others, kind: 'others' as const }].filter((x) => !!x)
  const thumbs = useMemo(
    () => [...index.phases.flatMap((p) => p.deliverables), index.notes, index.others].flatMap((c) => (c?.thumb ? [c.thumb] : [])),
    [index],
  )
  const shots = useSnapshots(slug, thumbs)
  const picture = (c: DeliverableCard): React.ReactNode => {
    // Nothing here but its page in Figma: its picture, as Figma draws it now.
    const linked = !c.thumb && c.figma && figma?.pages[pageKey(c.figma)]?.thumb
    if (linked) return <img src={linked} alt="" loading="lazy" draggable={false} className="size-full object-contain object-top" />
    if (!c.thumb) return undefined
    if (c.thumb.kind === 'diagram') return <FlowThumb slug={slug} file={c.thumb.file} stamp={c.thumb.stamp} />
    const src = c.thumb.kind === 'image' ? frameUrl(slug, c.thumb) : shots[c.thumb.id]
    return src ? <img src={src} alt="" loading="lazy" draggable={false} className="size-full object-cover object-top" /> : undefined
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-page min-w-0 flex-col gap-8 px-5 pt-5 pb-24">
        {index.error && (
          <p className="flex items-center gap-2 px-1 text-sm text-muted">
            <TriangleAlert className="size-4 shrink-0 text-danger-text" />
            {t('canvas.index.invalid', { error: index.error })}
          </p>
        )}
        {figma && figma.state !== 'ok' && (
          <p className="flex items-center gap-2 px-1 text-sm text-muted">
            <TriangleAlert className="size-4 shrink-0 text-warning-text" />
            {t(`canvas.figma.${figma.state}`)}
          </p>
        )}
        {index.phases.map((p) => (
          <section key={p.id} className="flex min-w-0 flex-col gap-3">
            <SectionHeader count={`${p.deliverables.filter(isMade).length}/${p.deliverables.length}`}>{p.name}</SectionHeader>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-6">
              {p.deliverables.map((d) => (
                <DeliverableTile key={d.id} card={d} name={d.name} picture={picture(d)} flag={flagOf(d, figma)} onOpen={onOpen} />
              ))}
            </div>
          </section>
        ))}
        {aside.length > 0 && (
          <section className="flex min-w-0 flex-col gap-3">
            <SectionHeader>{t('canvas.index.aside')}</SectionHeader>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-6">
              {aside.map(({ card, kind }) => (
                <DeliverableTile key={card.id} card={card} name={cardName(card, kind)} picture={picture(card)} onOpen={onOpen} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

/** What a card warns of: its page gone from the Figma file, or the file changed since the tokens were taken from it. */
const flagOf = (c: DeliverableCard, figma: FigmaView | null): string | undefined =>
  c.figma && figma?.pages[pageKey(c.figma)]?.missing ? t('canvas.figma.missing') : c.id === 'tokens' && figma?.changed ? t('canvas.figma.changed') : undefined

/**
 * A deliverable as a card, as the catalogue's (storeCards.tsx): its picture in a frame on a hairline — its files' names
 * when it has no picture, a dashed frame while nothing is there —, its name, under it its state's dot and word and how
 * many files.
 */
function DeliverableTile({
  card: c,
  name,
  picture,
  flag,
  onOpen,
}: {
  card: DeliverableCard
  name: string
  picture?: React.ReactNode
  /** a warning under its state: its page gone from Figma, the Figma it was imported from changed since */
  flag?: string
  onOpen: (id: string) => void
}): React.JSX.Element {
  const state = c.state === 'skipped' && c.why ? `${t('canvas.index.state.skipped')} · ${c.why}` : t(`canvas.index.state.${c.state}`)
  // Made here and its page in Figma too (screens built in code from it): both said.
  const where = c.figma && c.state !== 'figma' ? [state, t('canvas.index.state.figma')].join(' · ') : state
  return (
    <Pressable onClick={() => onOpen(c.id)} title={c.why} className="group flex min-w-0 flex-col gap-2.5 text-left outline-none">
      <span
        className={cn(
          'block aspect-[16/10] w-full overflow-hidden rounded-card border bg-input transition-colors duration-120 group-hover:border-strong group-focus-visible:border-strong',
          c.files.length === 0 && !c.figma ? 'border-dashed border-normal' : 'border-muted',
        )}
      >
        {picture ??
          (c.files.length > 0 && (
            <span className="flex flex-col gap-1 p-3">
              {c.files.slice(0, 6).map((f) => (
                <span key={f} className="truncate font-mono text-xs text-faint">
                  {f}
                </span>
              ))}
            </span>
          ))}
      </span>
      <span className="flex min-w-0 flex-col gap-1 px-0.5">
        <span className={cn('truncate text-sm font-medium', c.state === 'skipped' ? 'text-muted' : 'text-default')}>{name}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
          <StateDot state={DOT[c.state]} />
          <span className="truncate">{c.files.length > 0 ? [where, t('canvas.index.files', { count: c.files.length })].join(' · ') : where}</span>
        </span>
        {flag && (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-warning-text">
            <TriangleAlert className="size-3.5 shrink-0" />
            <span className="truncate">{flag}</span>
          </span>
        )}
      </span>
    </Pressable>
  )
}
