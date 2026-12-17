// A file of a folder read wide, over the window: the reader the narrow panel couldn't give it.
import { t } from '../../../../shared/i18n'
import { Dialog, DialogCloseButton, DialogSheet } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { FileReader } from '@/components/project/fileReader'
import type { FolderFile } from '@/components/project/files'

/** A file opened: from the tree it reads as it is first, from the changes as its diff. */
export type OpenFile = { path: string; against: 'worktree' | 'branch'; mark?: FolderFile['mark']; view: 'content' | 'changes' }

/**
 * The file read wide (Theo, 2026-12-04: in the side panel « il est wrappé dans la barre… pour en voir plus »): the kit's
 * large sheet over the window, four fifths of it, the rest dimmed — its head the reader's own (the folder muted, the
 * name, « Contenu / Modifs », open in an editor, show it in the Finder) and the ×; its lines numbered, never wrapped, scrolled sideways.
 * Escape or a click on the veil closes it, the focus back on the file in the tree (`back`: where it goes, else where it
 * was). `live`: its changes read as they come.
 */
export function FileReaderSheet({ cwd, file, live = false, onClose, back }: { cwd: string; file: OpenFile | null; live?: boolean; onClose: () => void; back?: () => HTMLElement | null | undefined }): React.JSX.Element {
  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && onClose()}>
      {file && (
        <DialogSheet
          size="lg"
          title={file.path}
          data-file-reader
          className="flex-col"
          onCloseAutoFocus={(e) => {
            const to = back?.()
            if (!to) return
            e.preventDefault()
            to.focus()
          }}
        >
          <FileReader key={`${file.against}:${file.path}`} cwd={cwd} path={file.path} against={file.against} mark={file.mark} view={file.view} live={live} extra={
              <>
                {/* Selected in its Finder window, to drag it into a mail or an upload (Theo, 2026-12-17). */}
                <Button variant="link" size="inline" type="button" className="shrink-0 @max-lg:hidden" onClick={() => window.atelier.showInFinder(`${cwd.replace(/\/$/, '')}/${file.path}`)}>
                  {t('fileReader.finder')}
                </Button>
                <DialogCloseButton className="-mr-2" />
              </>
            } />
        </DialogSheet>
      )}
    </Dialog>
  )
}
