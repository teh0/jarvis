// A project's Design page: the index of its design deliverables, and one of them open on its canvas.
import { useEffect, useRef, useState } from 'react'
import { kindOf, type CanvasFrame } from '../../../../shared/canvas'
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
import { cardName, DeliverableIndex, ScreensSummary } from '@/components/canvas/deliverableIndex'
import { DeliverableActions } from '@/components/canvas/deliverableExport'
import { FrameActions } from '@/components/canvas/frameActions'
import { SETTLED } from '@/components/canvas/galleryBar'
import { FlowView } from '@/components/flow/flowView'
import { flowKey, useFlowState } from '@/components/flow/flowStore'
import { useDesignFocus } from '@/lib/designFocus'

/**
 * The Design page (Theo, 2026-11-05: « avoir un Design dans le scope du projet »): it opens on the index of the
 * deliverables `skills/design/deliverables.yaml` declares, read again as `.jarvis/design/` moves; a card opens that
 * deliverable alone on the canvas (components/canvas/, docs/design/canvas.md), its breadcrumb leading back — as the
 * catalogue's product page. A flow deliverable's diagram (`.mmd`) opens its flow view (components/flow/), one level
 * deeper in the breadcrumb; a deliverable that is one diagram opens on it straight away. The project's Figma files (its
 * foundation's `figma:`) head the index, each opening live in the browser panel, in its account's web connection. The
 * index is a scene, its entrance played the first time it shows; its head goes on with the design in a discussion
 * (`onStart`, `@design` written in its box).
 */
export function DesignPage({ project, onOpen, onStart }: { project: Project; onOpen: (p: Panel | null) => void; onStart: (draft: string) => void }): React.JSX.Element {
  const [index, setIndex] = useState<DesignIndex | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [flow, setFlow] = useState<string | null>(null)
  const readIndex = (): void => void window.atelier.designIndex(project.path).then(setIndex).catch(() => undefined)
  useGitWatch(project.path, readIndex)
  // The design system and the screens are there once the app's list has entries: read again when a build, an opening
  // or a capture ends, the list and the captures being in Jarvis's folder or git-ignored, where git sees nothing move.
  useEffect(
    () => window.atelier.designGallery.onStatus((s) => s.project === project.path && SETTLED.has(s.phase) && readIndex()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.path],
  )
  // What Figma says of the project's files: asked when the page opens, and kept a minute in main — not at every write.
  const [figma, setFigma] = useState<FigmaView | null>(null)
  useEffect(() => {
    if (typeof window.atelier.designFigma !== 'function') return
    let alive = true
    void window.atelier.designFigma(project.path).then((v) => alive && setFigma(v)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [project.path])
  // The index comes in as a scene once; back from a deliverable, it is simply there.
  const entered = useRef(false)
  useEffect(() => {
    if (open) entered.current = true
  }, [open])
  // Asked from elsewhere (a question's « Voir sur le canevas »): that deliverable opens, its canvas on the place asked.
  const focus = useDesignFocus(project.path)
  useEffect(() => {
    if (!focus) return
    setFlow(null)
    setOpen(focus.deliverable)
  }, [focus])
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
          right={
            flow ? (
              <FrameActions project={project.path} slug={project.slug} frame={diagramFrame(flow, flowTitle)} shown />
            ) : (
              <span className="flex items-center gap-4">
                {card.screens && <ScreensSummary count={card.screens} className="text-sm" />}
                {card.files.length > 0 && <DeliverableActions project={project.path} slug={project.slug} id={open} name={name} />}
              </span>
            )
          }
          lead={!flow && card.screens ? t('canvas.screens.why') : undefined}
        />
        {flow ? (
          <FlowView key={flow} project={project.path} slug={project.slug} file={flow} title={flowTitle} onPanel={onOpen} />
        ) : (
          <CanvasPane
            key={open}
            project={project}
            deliverable={open}
            empty={card.state === 'skipped' ? (card.why ? t('canvas.index.skippedWhy', { why: card.why }) : t('canvas.index.skipped')) : t('canvas.index.nothing')}
            onOpen={onOpen}
            onFlow={setFlow}
            focus={focus?.deliverable === open ? focus : null}
          />
        )}
      </>
    )
  }
  return (
    <>
      <PageHeader size="shell" mark={<PAGE_ICON.design />} title={t('shell.design')} sub={project.name} />
      {index ? (
        <DeliverableIndex
          project={project.path}
          slug={project.slug}
          index={index}
          figma={figma}
          entrance={!entered.current}
          onStart={onStart}
          onOpen={choose}
          onFigma={(f) => onOpen({ kind: 'page', url: f.url, project: project.path, title: f.name, ...(f.partition && { partition: f.partition }) })}
        />
      ) : (
        <EmptyState icon={Loader2}>{t('canvas.loading')}</EmptyState>
      )}
    </>
  )
}

/** A diagram open in its flow view as the canvas's frame of it: what its head's actions take out. */
const diagramFrame = (file: string, title: string): CanvasFrame => ({ id: `flow:${file}`, file, kind: 'diagram', title, width: 0, height: 0, x: 0, y: 0, missing: false, stamp: '' })

/** A card of the index by its id: a deliverable, the notes, the others. */
const find = (index: DesignIndex, id: string): DeliverableCard | null =>
  index.phases.flatMap((p) => p.deliverables).find((d) => d.id === id) ?? (id === NOTES ? index.notes : id === OTHERS ? index.others : null)
