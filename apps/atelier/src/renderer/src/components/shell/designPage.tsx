// A project's Design page: the index of its design deliverables, and one of them open on its canvas.
import { useState } from 'react'
import type { Project } from '../../../../shared/types'
import { NOTES, OTHERS, type DeliverableCard, type DesignIndex } from '../../../../shared/designDeliverables'
import { t } from '../../../../shared/i18n'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { EmptyState } from '@/components/ui/empty-state'
import { Loader2 } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { PageHeader } from '@/components/ui/section-header'
import type { Panel } from '@/components/shell/place'
import { useGitWatch } from '@/lib/gitWatch'
import { CanvasPane } from '@/components/canvas/canvasPane'
import { cardName, DeliverableIndex } from '@/components/canvas/deliverableIndex'

/**
 * The Design page (Theo, 2026-11-05: « avoir un Design dans le scope du projet »): it opens on the index of the
 * deliverables `skills/design/deliverables.yaml` declares, read again as `.jarvis/design/` moves; a card opens that
 * deliverable alone on the canvas (components/canvas/, docs/design/canvas.md), its breadcrumb leading back — as the
 * catalogue's product page.
 */
export function DesignPage({ project, onOpen }: { project: Project; onOpen: (p: Panel) => void }): React.JSX.Element {
  const [index, setIndex] = useState<DesignIndex | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  useGitWatch(project.path, () => void window.atelier.designIndex(project.path).then(setIndex).catch(() => undefined))
  const card = open && index ? find(index, open) : null

  if (card && open)
    return (
      <>
        <PageHeader
          size="shell"
          sub={
            <Pressable onClick={() => setOpen(null)} className="flex items-center gap-2 text-muted transition-colors duration-120 hover:text-default">
              <PAGE_ICON.design className="size-4" />
              {t('shell.design')}
            </Pressable>
          }
          title={cardName(card, open === NOTES ? 'notes' : open === OTHERS ? 'others' : 'deliverable')}
        />
        <CanvasPane
          key={open}
          project={project}
          deliverable={open}
          empty={card.state === 'skipped' ? (card.why ? t('canvas.index.skippedWhy', { why: card.why }) : t('canvas.index.skipped')) : t('canvas.index.nothing')}
          onOpen={onOpen}
        />
      </>
    )
  const all = index?.phases.flatMap((p) => p.deliverables) ?? []
  return (
    <>
      <PageHeader
        size="shell"
        mark={<PAGE_ICON.design />}
        title={t('shell.design')}
        sub={project.name}
        right={index && <span className="text-xs text-muted tabular-nums">{t('canvas.index.progress', { done: all.filter((d) => d.state === 'done').length, total: all.length })}</span>}
      />
      {index ? <DeliverableIndex slug={project.slug} index={index} onOpen={setOpen} /> : <EmptyState icon={Loader2}>{t('canvas.loading')}</EmptyState>}
    </>
  )
}

/** A card of the index by its id: a deliverable, the notes, the others. */
const find = (index: DesignIndex, id: string): DeliverableCard | null =>
  index.phases.flatMap((p) => p.deliverables).find((d) => d.id === id) ?? (id === NOTES ? index.notes : id === OTHERS ? index.others : null)
