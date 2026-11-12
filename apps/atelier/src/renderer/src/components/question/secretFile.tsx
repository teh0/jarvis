import { useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { FileText, Folder } from '@/components/ui/icons'

/** Whether a drag carries files (not a text, nor a link dragged from a page). */
export const carriesFiles = (e: React.DragEvent): boolean => [...e.dataTransfer.types].includes('Files')

/** A folder as the person reads it: their home as `~`, a deep one by its last two folders (the whole path on hover). */
const shortFolder = (path: string): string => {
  const folder = path.slice(0, path.lastIndexOf('/')).replace(/^\/Users\/[^/]+/, '~') || '/'
  const parts = folder.split('/')
  return parts.length > 4 ? `…/${parts.slice(-2).join('/')}` : folder
}

/**
 * The file a secret is made of (`secret_request` with `value` `file-path` or `file-contents`): chosen in the Mac's
 * own window or dropped on the card (SecretForm takes the drop), never a path typed out of the Finder. Empty, a dashed
 * zone says what is kept — its path or its text; chosen, the file as a chip, its name and its folder, « Changer » to
 * pick another. The main process checks it (main/secretFile.ts) before « Ranger ».
 */
export function SecretFilePick({
  kind,
  picked,
  over,
  onFile,
}: {
  kind: 'file-path' | 'file-contents'
  /** the file chosen and checked, its absolute path */
  picked: string | null
  /** files dragged over the card */
  over: boolean
  onFile: (file: File) => void
}): React.JSX.Element {
  const picker = useRef<HTMLInputElement>(null)
  const choose = (): void => picker.current?.click()
  return (
    <>
      <input ref={picker} type="file" hidden data-secret-picker onChange={(e) => (e.target.files?.[0] && onFile(e.target.files[0]), (e.target.value = ''))} />
      {picked ? (
        <span
          title={picked}
          data-secret-file
          className={cn(
            'flex h-10 min-w-0 items-center gap-2 rounded-control border border-muted bg-input pr-1 pl-3 text-sm transition-colors duration-120',
            over && 'border-active',
          )}
        >
          <FileText className="size-4 shrink-0 text-muted" />
          <span className="shrink-0 truncate font-mono text-default">{picked.split('/').pop()}</span>
          <span className="flex min-w-0 flex-1 items-center gap-1 text-xs text-muted">
            <Folder className="size-3 shrink-0" />
            <span className="truncate">{shortFolder(picked)}</span>
          </span>
          <Button variant="quiet" size="xs" type="button" onClick={choose}>
            {t('secretRequest.file.change')}
          </Button>
        </span>
      ) : (
        <Pressable
          onClick={choose}
          className={cn(
            'flex min-h-16 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-control border border-dashed border-muted bg-input px-3 py-2.5 transition-colors duration-120 hover:border-normal',
            over && 'border-active',
          )}
        >
          <span className="flex items-center gap-2 text-sm font-medium text-default">
            <FileText className="size-4 text-muted" />
            {t('secretRequest.file.choose')}
            <span className="font-normal text-muted">{t('secretRequest.file.drop')}</span>
          </span>
          <span className="text-xs text-muted">{t(kind === 'file-path' ? 'secretRequest.file.keepsPath' : 'secretRequest.file.keepsText')}</span>
        </Pressable>
      )}
    </>
  )
}
