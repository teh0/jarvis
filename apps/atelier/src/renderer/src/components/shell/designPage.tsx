// A project's Design page: the index of its design deliverables, and one of them open on its canvas.
import { useEffect, useState } from 'react'
import { kindOf } from '../../../../shared/canvas'
import { flowContext } from '../../../../shared/flowSource'
import type { Project } from '../../../../shared/types'
import { NOTES, OTHERS, type DeliverableCard, type DesignIndex } from '../../../../shared/designDeliverables'
import type { FigmaView } from '../../../../shared/designFigma'
import { t } from '../../../../shared/i18n'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { EmptyState } from '@/components/ui/empty-state'
import { ChevronRight, Loader2 } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { PageHeader } from '@/components/ui/section-header'
import type { Panel } from '@/components/shell/place'
import { useGitWatch } from '@/lib/gitWatch'
import { CanvasPane } from '@/components/canvas/canvasPane'
import { cardName, DeliverableIndex, isMade } from '@/components/canvas/deliverableIndex'
import { FigmaFrames } from '@/components/canvas/figmaFrames'
import { FlowView } from '@/components/flow/flowView'
import { flowKey, useFlowState } from '@/components/flow/flowStore'

/**
 * The Design page (Theo, 2026-11-05: « avoir un Design dans le scope du projet »): it opens on the index of the
 * deliverables `skills/design/deliverables.yaml` declares, read again as `.jarvis/design/` moves; a card opens that
 * deliverable alone on the canvas (components/canvas/, docs/design/canvas.md), its breadcrumb leading back — as the
 * catalogue's product page. A flow deliverable's diagram (`.mmd`) opens its flow view (components/flow/), one level
 * deeper in the breadcrumb; a deliverable that is one diagram opens on it straight away.
 */
export function DesignPage({ project, onOpen }: { project: Project; onOpen: (p: Panel | null) => void }): React.JSX.Element {
  const [index, setIndex] = useState<DesignIndex | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [flow, setFlow] = useState<string | null>(null)
  useGitWatch(project.path, () => void window.atelier.designIndex(project.path).then(setIndex).catch(() => undefined))
  // What Figma says of the linked frames: asked when the page opens and when the map changes, not at every write.
  const [figma, setFigma] = useState<FigmaView | null>(null)
  const map = index?.figma ? JSON.stringify([index.figma, index.phases.map((p) => p.deliverables.map((d) => d.figma))]) : ''
  useEffect(() => {
    if (!map || typeof window.atelier.designFigma !== 'function') return setFigma(null)
    let alive = true
    void window.atelier.designFigma(project.path).then((v) => alive && setFigma(v)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [project.path, map])
  const card = open && index ? find(index, open) : null
  const flowText = useFlowState(flowKey(project.path, flow ?? '')).text
  const choose = (id: string): void => {
    const files = index ? (find(index, id)?.files ?? []) : []
    setOpen(id)
    setFlow(files.length === 1 && kindOf(files[0]) === 'diagram' ? files[0] : null)
  }

  if (card && open) {
    const name = cardName(card, open === NOTES ? 'notes' : open === OTHERS ? 'others' : 'deliverable')
    const crumb = (label: React.ReactNode, onClick: () => void): React.JSX.Element => (
      <Pressable onClick={onClick} className="flex items-center gap-2 text-muted transition-colors duration-120 hover:text-default">
        {label}
      </Pressable>
    )
    const design = crumb(
      <>
        <PAGE_ICON.design className="size-4" />
        {t('shell.design')}
      </>,
      () => {
        setFlow(null)
        setOpen(null)
      },
    )
    const flowTitle = flow ? ((flowText && flowContext(flowText).title) ?? flow.split('/').pop()!.replace(/\.mmd$/i, '')) : ''
    return (
      <>
        <PageHeader
          size="shell"
          sub={
            flow ? (
              <span className="flex min-w-0 items-center gap-2">
                {design}
                <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint" />
                {crumb(name, () => setFlow(null))}
              </span>
            ) : (
              design
            )
          }
          title={flow ? flowTitle : name}
        />
        {flow ? (
          <FlowView key={flow} project={project.path} slug={project.slug} file={flow} title={flowTitle} onPanel={onOpen} />
        ) : card.figma && card.files.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <div className="mx-auto flex w-full max-w-page min-w-0 flex-col gap-8 px-5 pt-5 pb-24">
              <FigmaFrames project={project} name={index?.figma?.name ?? ''} links={card.figma} view={figma} onOpen={onOpen} />
            </div>
          </div>
        ) : (
          <>
            {/* Made here from frames in Figma (screens in code): the frames above, the canvas below. */}
            {card.figma && (
              <div className="max-h-[40%] shrink-0 overflow-y-auto border-b border-region px-5 py-4">
                <FigmaFrames project={project} name={index?.figma?.name ?? ''} links={card.figma} view={figma} onOpen={onOpen} />
              </div>
            )}
            <CanvasPane
              key={open}
              project={project}
              deliverable={open}
              empty={card.state === 'skipped' ? (card.why ? t('canvas.index.skippedWhy', { why: card.why }) : t('canvas.index.skipped')) : t('canvas.index.nothing')}
              onOpen={onOpen}
              onFlow={setFlow}
            />
          </>
        )}
      </>
    )
  }
  const all = index?.phases.flatMap((p) => p.deliverables) ?? []
  return (
    <>
      <PageHeader
        size="shell"
        mark={<PAGE_ICON.design />}
        title={t('shell.design')}
        sub={project.name}
        right={index && <span className="text-xs text-muted tabular-nums">{t('canvas.index.progress', { done: all.filter(isMade).length, total: all.length })}</span>}
      />
      {index ? <DeliverableIndex slug={project.slug} index={index} figma={figma} onOpen={choose} /> : <EmptyState icon={Loader2}>{t('canvas.loading')}</EmptyState>}
    </>
  )
}

/** A card of the index by its id: a deliverable, the notes, the others. */
const find = (index: DesignIndex, id: string): DeliverableCard | null =>
  index.phases.flatMap((p) => p.deliverables).find((d) => d.id === id) ?? (id === NOTES ? index.notes : id === OTHERS ? index.others : null)
