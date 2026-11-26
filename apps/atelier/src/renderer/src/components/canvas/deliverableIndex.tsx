// The Design page's index, a scene: where the project's design stands and what comes next, then every deliverable in
// its phase, done or not, each opening its canvas.
import { useMemo } from 'react'
import { frameUrl } from '../../../../shared/canvas'
import type { DeliverableCard, DeliverableState, DesignIndex, ScreenCount } from '../../../../shared/designDeliverables'
import type { FigmaView } from '../../../../shared/designFigma'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { ArrowRight, FileText, Folder, Smartphone, TriangleAlert } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { LiveCard, Scene, SceneBlock, stillMotion, useTyped } from '@/components/ui/scene'
import { SectionHeader } from '@/components/ui/section-header'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { useSnapshots } from './useSnapshots'
import { FlowThumb } from '@/components/flow/flowDrawing'
import { FigmaFiles } from './designFigma'
import { INDEX_GRID, IndexCard, walkCards, type Frame } from './indexCard'
import { CardExport } from './deliverableExport'
import './designIndex.css'

const DOT: Record<DeliverableState, DotState> = { todo: 'todo', wip: 'active', done: 'success', skipped: 'neutral' }

/** A card's name on screen: a deliverable's from the registry, the two groups' from the catalogue. */
export const cardName = (c: DeliverableCard, kind: 'deliverable' | 'notes' | 'others'): string => (kind === 'deliverable' ? c.name : t(`canvas.index.${kind}`))

/**
 * The index (the owner, 2026-11-16: the canvas in one mosaic was « un cafouillis »), a scene since 2026-11-18 (the life
 * from motion, not colours): its head says where the design stands in words, its line of cells filling in, and what
 * comes next with the one gesture that goes on (`onStart`: a discussion opened on `@design`); then the project's Figma
 * files when it has some (`figma`, each opening in Figma, `onFigma`); then the six phases as rows of living cards — the
 * picture of each, or of what it will be while it is to do, its name, its state in a word —; the notes at the folder's
 * root and what no deliverable holds last, quieter. A card opens its deliverable alone; the arrows walk the cards. A
 * card with files has its download over its picture's corner, under the pointer (deliverableExport.tsx).
 */
export function DeliverableIndex({
  project,
  slug,
  index,
  figma,
  entrance,
  onOpen,
  onFigma,
  onStart,
}: {
  /** its project's folder, to take a deliverable out */
  project: string
  slug: string
  index: DesignIndex
  figma: FigmaView | null
  /** the scene's entrance: the first time the page shows the index */
  entrance: boolean
  onOpen: (id: string) => void
  onFigma: (file: FigmaView['files'][number]) => void
  /** a discussion on the project's design, its first words written in its box */
  onStart: (draft: string) => void
}): React.JSX.Element {
  const aside = [index.notes && { card: index.notes, kind: 'notes' as const }, index.others && { card: index.others, kind: 'others' as const }].filter((x) => !!x)
  const thumbs = useMemo(
    () => [...index.phases.flatMap((p) => p.deliverables), index.notes, index.others].flatMap((c) => (c?.thumb ? [c.thumb] : [])),
    [index],
  )
  const shots = useSnapshots(slug, thumbs)
  const picture = (c: DeliverableCard): React.ReactNode => {
    if (!c.thumb) return undefined
    if (c.thumb.kind === 'diagram') return <FlowThumb slug={slug} file={c.thumb.file} stamp={c.thumb.stamp} />
    const src = c.thumb.kind === 'image' ? frameUrl(slug, c.thumb) : shots[c.thumb.id]
    return src ? <img src={src} alt="" loading="lazy" draggable={false} className="size-full object-cover object-top" /> : undefined
  }
  const frameOf = (c: DeliverableCard): Frame => {
    const p = picture(c)
    if (p) return { picture: p }
    if (c.files.length > 0) return { files: c.files }
    return { art: c.art, skipped: c.state === 'skipped' }
  }
  // Each block takes the next place in the entrance, whichever are there.
  let at = 0
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Scene entrance={entrance} onKeyDown={walkCards} className="design-scene flex w-full min-w-0 flex-col">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-8 pt-10 pb-24">
        <DesignHead index={index} typing={entrance && !stillMotion()} onStart={onStart} />
        {index.error && (
          <p className="flex items-center gap-2 px-1 text-sm text-muted">
            <TriangleAlert className="size-4 shrink-0 text-danger-text" />
            {t('canvas.index.invalid', { error: index.error })}
          </p>
        )}
        {figma && figma.files.length > 0 && (
          <SceneBlock index={at++}>
            <FigmaFiles view={figma} onOpen={onFigma} />
          </SceneBlock>
        )}
        {index.phases.map((p) => (
          <SceneBlock key={p.id} index={at++} className="flex min-w-0 flex-col gap-3">
            <SectionHeader count={`${p.deliverables.filter((d) => d.state === 'done').length}/${p.deliverables.length}`}>{p.name}</SectionHeader>
            <div className={INDEX_GRID}>
              {p.deliverables.map((d) => (
                <div key={d.id} className="card-host relative flex min-w-0 flex-col">
                  <IndexCard
                    frame={frameOf(d)}
                    name={d.name}
                    quiet={d.state === 'skipped'}
                    title={d.why ?? (d.screens && t('canvas.screens.why'))}
                    lines={
                      <>
                        <StateLine card={d} />
                        {d.screens && <ScreensSummary count={d.screens} className="text-xs" />}
                      </>
                    }
                    onOpen={() => onOpen(d.id)}
                  />
                  {d.files.length > 0 && <CardExport project={project} slug={slug} id={d.id} name={d.name} className="absolute top-2 right-2" />}
                </div>
              ))}
            </div>
          </SceneBlock>
        ))}
        {aside.length > 0 && (
          <SceneBlock index={at++} className="flex min-w-0 flex-col gap-3">
            <SectionHeader>{t('canvas.index.aside')}</SectionHeader>
            <div className={INDEX_GRID}>
              {aside.map(({ card, kind }) => (
                <AsideCard key={card.id} name={cardName(card, kind)} icon={kind === 'notes' ? FileText : Folder} files={card.files.length} onOpen={() => onOpen(card.id)} />
              ))}
            </div>
          </SceneBlock>
        )}
        </div>
      </Scene>
    </div>
  )
}

/**
 * Where the design stands, in words (Theo, 2026-11-18): how many deliverables are done out of those not left out —
 * written as the scene comes —, what comes next, and the one gesture that goes on: « Lancer @design » before
 * anything, « Continuer » after, nothing once all is done. Under it a cell a deliverable, grouped by phase, the done
 * ones in ink and the one under way in the accent, filling in from the left.
 */
function DesignHead({ index, typing, onStart }: { index: DesignIndex; typing: boolean; onStart: (draft: string) => void }): React.JSX.Element {
  const kept = index.phases.map((p) => ({ ...p, deliverables: p.deliverables.filter((d) => d.state !== 'skipped') })).filter((p) => p.deliverables.length > 0)
  const all = kept.flatMap((p) => p.deliverables)
  const done = all.filter((d) => d.state === 'done').length
  const started = all.some((d) => d.state !== 'todo')
  const next = all.find((d) => d.state === 'wip') ?? all.find((d) => d.state === 'todo')
  const title = started ? t('canvas.index.done', { count: done, total: all.length }) : t('canvas.index.fresh')
  const typed = useTyped(title, typing)
  const lead = !next ? t('canvas.index.allDone') : next.state === 'wip' ? t('canvas.index.underWay', { name: next.name }) : t('canvas.index.next', { name: next.name })
  let k = 0
  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="heading-xl text-strong" aria-label={title}>
            <span aria-hidden>{typed}</span>
            {typed.length < title.length && <span className="scene-caret" aria-hidden />}
          </h2>
          <p className="scene-lead text-md text-muted">{lead}</p>
        </div>
        {next && (
          <Button variant="primary" className="scene-lead" onClick={() => onStart(started ? `@design ${t('canvas.index.continueDraft', { name: next.name })}` : '@design ')}>
            {started ? t('canvas.index.continue') : t('canvas.index.launch')}
            <ArrowRight />
          </Button>
        )}
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {kept.map((p) => (
          <span key={p.id} className="flex flex-1 gap-0.5" title={p.name} style={{ flexGrow: p.deliverables.length }}>
            {p.deliverables.map((d) => (
              <i key={d.id} className="dp-cell" data-state={d.state} style={{ '--k': k++ } as React.CSSProperties} />
            ))}
          </span>
        ))}
      </div>
    </header>
  )
}

/** A deliverable's state in a word, after its dot — why it was left out, how many files it has. */
function StateLine({ card: c }: { card: DeliverableCard }): React.JSX.Element {
  const state = c.state === 'skipped' && c.why ? `${t('canvas.index.state.skipped')} · ${c.why}` : t(`canvas.index.state.${c.state}`)
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
      <StateDot state={DOT[c.state]} />
      <span className="truncate">{c.files.length > 0 ? [state, t('canvas.index.files', { count: c.files.length })].join(' · ') : state}</span>
    </span>
  )
}

/**
 * How far the screens are (Theo, 2026-11-19: « je pensais travailler sur l'app », they were in the gallery): those the
 * app's gallery lists and, of them, those its code says wired into the app — « 14 écrans codés · 0 dans l'app ».
 */
export function ScreensSummary({ count, className }: { count: ScreenCount; className?: string }): React.JSX.Element {
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5 text-muted', className)}>
      <Smartphone className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{[t('canvas.screens.coded', { count: count.coded }), t('canvas.screens.inApp', { count: count.wired })].join(' · ')}</span>
    </span>
  )
}

/** The notes or the others, quieter than a deliverable: a flat card on one line, its icon, its name, how many files. */
function AsideCard({ name, icon: Icon, files, onOpen }: { name: string; icon: typeof FileText; files: number; onOpen: () => void }): React.JSX.Element {
  return (
    <LiveCard data-index-card data-flat onClick={onOpen} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
      <Icon className="size-4 shrink-0 text-muted" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-sm text-default">{name}</span>
      <span className="shrink-0 text-xs text-muted">{t('canvas.index.files', { count: files })}</span>
      <ArrowRight className="scene-go size-3.5 shrink-0 text-default" aria-hidden />
    </LiveCard>
  )
}
