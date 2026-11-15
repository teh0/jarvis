// A project's Design page: the canvas of what `.jarvis/design/` holds.
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { PageHeader } from '@/components/ui/section-header'
import type { Panel } from '@/components/shell/place'
import { CanvasPane } from '@/components/canvas/canvasPane'

/**
 * The Design page (Theo, 2026-11-05: « avoir un Design dans le scope du projet »): the canvas (components/canvas/,
 * docs/design/canvas.md) — the pages, images and tokens a session put in `.jarvis/design/`, side by side (Theo,
 * 2026-11-15: « la toile doit rester ultra flexible en fonction de ce que Jarvis crée »).
 */
export function DesignPage({ project, onOpen }: { project: Project; onOpen: (p: Panel) => void }): React.JSX.Element {
  return (
    <>
      <PageHeader size="shell" mark={<PAGE_ICON.design />} title={t('shell.design')} sub={project.name} />
      <CanvasPane project={project} onOpen={onOpen} />
    </>
  )
}
