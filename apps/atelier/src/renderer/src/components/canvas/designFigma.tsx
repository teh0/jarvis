// The project's Figma files at the head of the Design page's index: each as Figma draws it now, with its note, opening live.
import type { FigmaView } from '../../../../shared/designFigma'
import { t } from '../../../../shared/i18n'
import { LogoFigma, TriangleAlert } from '@/components/ui/icons'
import { SectionHeader } from '@/components/ui/section-header'
import { INDEX_GRID, IndexCard } from './indexCard'

/**
 * The files of the foundation's `figma:` entries (shared/designFigma.ts), as the index's living cards: the picture Figma
 * gives of each (Figma's mark while it's asked, or when Figma can't be; a dashed frame when the file is gone), its name,
 * its note in the person's words — what the file is to the project —, what kept Figma from answering. A click opens
 * the file in Figma's editor, beside.
 */
export function FigmaFiles({ view, onOpen }: { view: FigmaView; onOpen: (file: FigmaView['files'][number]) => void }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader count={view.files.length}>{t('canvas.figma.title')}</SectionHeader>
      <div className={INDEX_GRID}>
        {view.files.map((f) => {
          const trouble = f.missing ? t('canvas.figma.missing') : f.state !== 'ok' ? t(`canvas.figma.${f.state}`) : ''
          return (
            <IndexCard
              key={f.url}
              frame={
                f.thumb
                  ? { picture: <img src={f.thumb} alt="" loading="lazy" draggable={false} className="size-full object-cover object-top" /> }
                  : {
                      picture: (
                        <span className="grid size-full place-items-center">
                          <LogoFigma className="size-6 text-faint" aria-hidden />
                        </span>
                      ),
                      dashed: f.missing,
                    }
              }
              name={f.name || t('canvas.figma.file')}
              title={trouble || f.note || undefined}
              onOpen={() => onOpen(f)}
              lines={
                <>
                  {f.note && <span className="line-clamp-2 text-xs text-muted">{f.note}</span>}
                  {trouble && (
                    <span className="flex min-w-0 items-center gap-1.5 text-xs text-warning-text">
                      <TriangleAlert className="size-3.5 shrink-0" />
                      <span className="truncate">{trouble}</span>
                    </span>
                  )}
                </>
              }
            />
          )
        })}
      </div>
    </section>
  )
}
