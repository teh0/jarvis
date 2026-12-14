// What a message or an answer joins: a file, a link — as cards of the thread (threadCard.tsx), never the paths or
// addresses the AI reads.
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { navigation } from '@/lib/navigation'
import StackLogo from '@/components/project/stackLogo'
import { ExternalLink, FileIcon, Globe } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Dialog, DialogCloseButton, DialogSheet } from '@/components/ui/dialog'
import { ThreadCard } from '@/components/conversation/threadCard'
import { fileParts, linkParts } from './attachments'

/** A joined thing's card: its mark on a tile, its name, a grey line under it; as wide as it needs, never wider than the thread. */
function Joined({ mark, name, detail, title, onClick }: { mark: React.ReactNode; name: string; detail: string; title: string; onClick: () => void }): React.JSX.Element {
  return (
    <ThreadCard onClick={onClick} label={title} className="w-fit max-w-thread flex-row items-center gap-3 py-2 pr-4 pl-2">
      <span title={title} className="grid size-9 shrink-0 place-items-center rounded-control bg-hover">
        {mark}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-default">{name}</span>
        {detail && <span className="truncate text-xs text-muted">{detail}</span>}
      </span>
    </ThreadCard>
  )
}

/**
 * A file joined to your message, as an attachment on Discord: its kind's icon (the tree's, file-icons.tsx), its name,
 * its kind and folder in grey; a click opens it with the Mac's own app for it — a PDF in a window over the conversation
 * (Theo, 2026-12-10: « au clic afficher le contenu du pdf dans une popup »). The path, which the AI reads, on hover.
 */
export function FileCard({ path }: { path: string }): React.JSX.Element {
  const { name, kind, folder } = fileParts(path)
  const pdf = /\.pdf$/i.test(path)
  const [reading, setReading] = useState(false)
  return (
    <>
      <Joined mark={<FileIcon name={name} className="size-5" />} name={name} detail={[kind, folder].filter(Boolean).join(' · ')} title={path} onClick={() => (pdf ? setReading(true) : window.atelier.revealInFinder(path))} />
      {pdf && <PdfSheet path={path} name={name} open={reading} onClose={() => setReading(false)} />}
    </>
  )
}

/**
 * A PDF read wide, in the kit's large sheet as a file of the folder is (fileReaderSheet.tsx): its name, « Ouvrir dans
 * Aperçu » and the × on top, then its pages in Chromium's own reader — scroll, zoom, search, print. Escape closes it.
 */
function PdfSheet({ path, name, open, onClose }: { path: string; name: string; open: boolean; onClose: () => void }): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open && (
        <DialogSheet size="lg" title={name} className="flex-col">
          <div className="flex h-12 shrink-0 items-center gap-3 border-b border-subtle pr-2 pl-4">
            <FileIcon name={name} className="size-4 shrink-0" />
            <span title={path} className="min-w-0 flex-1 truncate text-sm font-medium text-strong">
              {name}
            </span>
            <Button variant="quiet" size="xs" onClick={() => window.atelier.revealInFinder(path)}>
              <ExternalLink />
              {t('chatView.pdf.preview')}
            </Button>
            <DialogCloseButton />
          </div>
          <iframe title={name} src={`atelier://pdf/?path=${encodeURIComponent(path)}`} className="min-h-0 w-full flex-1 border-0" />
        </DialogSheet>
      )}
    </Dialog>
  )
}

/** A link given as an answer, as its card: Figma's logo and the file's name with the node it points at, else the site
 *  and its path; a click opens it in Jarvis's browser. The address whole on hover. */
export function LinkCard({ url }: { url: string }): React.JSX.Element {
  const { figma, name, detail } = linkParts(url)
  return (
    <Joined
      mark={figma ? <StackLogo stack="Figma" size={20} /> : <Globe className="size-5 text-muted" aria-hidden />}
      name={name}
      detail={figma && detail ? t('chatView.figmaNode', { node: detail }) : detail}
      title={url}
      onClick={() => navigation.current?.openUrl(url)}
    />
  )
}
