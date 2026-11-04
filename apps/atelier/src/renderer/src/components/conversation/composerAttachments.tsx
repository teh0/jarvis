import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { FileText, X } from '@/components/ui/icons'
import type { Pasted } from './composer'

/**
 * What's joined to the message being written, on one row above its words: the files as labels, the images as
 * thumbnails, each with its number — the one its tag carries in the words (`[Image 2]`, shared/inlineImages.ts).
 */
export function Attached({
  files,
  images,
  onRemoveFile,
  onRemoveImage,
  onEnlarge,
}: {
  files: { name: string; path: string }[]
  images: Pasted[]
  onRemoveFile: (path: string) => void
  /** the image at this rank taken out: its tag goes with it, the next ones renumbered */
  onRemoveImage: (k: number) => void
  onEnlarge: (k: number) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
      {files.map((f) => (
        <span key={f.path} title={f.path} className="flex h-6 max-w-65 items-center gap-1.5 rounded-md border border-strong pr-0.5 pl-2 font-mono text-xs text-default">
          <FileText className="size-3 shrink-0 text-faint" />
          <span className="truncate">{f.name}</span>
          <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => onRemoveFile(f.path)} className="size-5 text-faint">
            <X className="size-3" />
          </Button>
        </span>
      ))}
      {images.map((img, k) => (
        <div key={k} className="relative">
          <Pressable onClick={() => onEnlarge(k)} title={t('chatView.enlarge')} className="cursor-zoom-in">
            <img src={img.url} alt="" className="size-14 rounded-md border border-strong object-cover" />
          </Pressable>
          <span aria-hidden className="pointer-events-none absolute bottom-1 left-1 rounded-xs bg-scrim/70 px-1 font-mono text-xs leading-4 text-strong">{k + 1}</span>
          <Button variant="secondary" size="icon-xs" type="button" title={t('chatView.removeImage')} onClick={() => onRemoveImage(k)} className="absolute -top-1.5 -right-1.5 size-4 bg-surface-high text-faint">
            <X className="size-2.5" />
          </Button>
        </div>
      ))}
    </div>
  )
}
