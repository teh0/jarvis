// The project's Figma files at the head of the Design page's index: each as Figma draws it now, with its note, opening live.
import { cn } from 'cn'
import type { FigmaView } from '../../../../shared/designFigma'
import { t } from '../../../../shared/i18n'
import { TriangleAlert } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { SectionHeader } from '@/components/ui/section-header'

/**
 * The files of the foundation's `figma:` entries (shared/designFigma.ts), as the index's cards: the picture Figma gives
 * of each (none while it's asked, or when Figma can't be), its name, its note in the person's words — what the file is
 * to the project —, what kept Figma from answering. A click opens the file in Figma's editor, beside.
 */
export function FigmaFiles({ view, onOpen }: { view: FigmaView; onOpen: (file: FigmaView['files'][number]) => void }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader count={view.files.length}>{t('canvas.figma.title')}</SectionHeader>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-6">
        {view.files.map((f) => {
          const trouble = f.missing ? t('canvas.figma.missing') : f.state !== 'ok' ? t(`canvas.figma.${f.state}`) : ''
          return (
            <Pressable key={f.url} onClick={() => onOpen(f)} title={trouble || f.note || undefined} className="group flex min-w-0 flex-col gap-2.5 text-left outline-none">
              <span
                className={cn(
                  'block aspect-[16/10] w-full overflow-hidden rounded-card border bg-input transition-colors duration-120 group-hover:border-strong group-focus-visible:border-strong',
                  f.missing ? 'border-dashed border-normal' : 'border-muted',
                )}
              >
                {f.thumb && <img src={f.thumb} alt="" loading="lazy" draggable={false} className="size-full object-cover object-top" />}
              </span>
              <span className="flex min-w-0 flex-col gap-1 px-0.5">
                <span className="truncate text-sm font-medium text-default">{f.name || t('canvas.figma.file')}</span>
                {f.note && <span className="line-clamp-2 text-xs text-muted">{f.note}</span>}
                {trouble && (
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-warning-text">
                    <TriangleAlert className="size-3.5 shrink-0" />
                    <span className="truncate">{trouble}</span>
                  </span>
                )}
              </span>
            </Pressable>
          )
        })}
      </div>
    </section>
  )
}
