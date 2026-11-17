// A deliverable's frames that live in Figma: their pictures as Figma draws them now, each opening live in the browser panel.
import { cn } from 'cn'
import { figmaFrameUrl, linkKey, type FigmaLink, type FigmaView } from '../../../../shared/designFigma'
import { t } from '../../../../shared/i18n'
import type { Project } from '../../../../shared/types'
import { TriangleAlert } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { SectionHeader } from '@/components/ui/section-header'
import type { Panel } from '@/components/shell/place'

/** Why Figma said nothing of the frames, in a sentence; empty when it answered. */
export const figmaTrouble = (view: FigmaView | null | undefined): string => (view && view.state !== 'ok' ? t(`canvas.figma.${view.state}`) : '')

/**
 * The frames the session linked to a deliverable (canvas.json's `figma`), as the index's cards: the picture Figma draws
 * of each (none while it is asked, or when Figma can't be), its title, « frame introuvable » when it was deleted. A click
 * opens it in Figma's editor in the browser panel, in its account's web connection: the live frame, never a copy.
 */
export function FigmaFrames({ project, name, links, view, onOpen }: { project: Project; name: string; links: FigmaLink[]; view: FigmaView | null; onOpen: (p: Panel) => void }): React.JSX.Element {
  const trouble = figmaTrouble(view)
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader count={links.length}>{name ? t('canvas.figma.inFile', { name }) : t('canvas.index.state.figma')}</SectionHeader>
      {trouble && (
        <p className="flex items-center gap-2 px-1 text-sm text-muted">
          <TriangleAlert className="size-4 shrink-0 text-warning-text" />
          {trouble}
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-6">
        {links.map((l) => {
          const seen = view?.frames[linkKey(l)]
          const url = seen?.url ?? figmaFrameUrl(l.file, l.node)
          return (
            <Pressable
              key={linkKey(l)}
              onClick={() => onOpen({ kind: 'page', url, project: project.path, title: l.title, ...(seen?.partition && { partition: seen.partition }) })}
              className="group flex min-w-0 flex-col gap-2.5 text-left outline-none"
            >
              <span
                className={cn(
                  'block aspect-[16/10] w-full overflow-hidden rounded-card border bg-input transition-colors duration-120 group-hover:border-strong group-focus-visible:border-strong',
                  seen?.missing ? 'border-dashed border-normal' : 'border-muted',
                )}
              >
                {seen?.thumb && <img src={seen.thumb} alt="" loading="lazy" draggable={false} className="size-full object-contain object-top" />}
              </span>
              <span className="flex min-w-0 flex-col gap-1 px-0.5">
                <span className="truncate text-sm font-medium text-default">{l.title}</span>
                <span className="truncate text-xs text-muted">{seen?.missing ? t('canvas.figma.missing') : l.node}</span>
              </span>
            </Pressable>
          )
        })}
      </div>
    </section>
  )
}
