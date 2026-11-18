// What a message or an answer joins: a file, a link — as cards lit under the pointer (lit.ts), never the paths or
// addresses the AI reads.
import { t } from '../../../../shared/i18n'
import { navigation } from '@/lib/navigation'
import StackLogo from '@/components/project/stackLogo'
import { FileText, Globe } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { CardLight } from '@/components/ui/scene'
import { fileParts, linkParts } from './attachments'

/**
 * A file joined to your message, as an attachment on Discord: its kind on a tile, its name, its kind and folder in grey;
 * a click opens it with the Mac's own app for it (Preview for a PDF). The path, which the AI reads, on hover.
 */
export function FileCard({ path }: { path: string }): React.JSX.Element {
  const { name, kind, folder } = fileParts(path)
  return (
    <Pressable
      onClick={() => window.atelier.revealInFinder(path)}
      title={path}
      className="flex w-fit max-w-thread min-w-0 items-center gap-3 rounded-card border border-subtle bg-input py-2 pr-4 pl-2 text-left chat-lit"
    >
      <CardLight />
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-hover text-muted">
        <FileText className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-default">{name}</span>
        <span className="truncate text-xs text-muted">{[kind, folder].filter(Boolean).join(' · ')}</span>
      </span>
    </Pressable>
  )
}

/** A link given as an answer, as its card: Figma's logo and the file's name with the node it points at, else the site
 *  and its path; a click opens it in Jarvis's browser. The address whole on hover. */
export function LinkCard({ url }: { url: string }): React.JSX.Element {
  const { figma, name, detail } = linkParts(url)
  return (
    <Pressable
      onClick={() => navigation.current?.openUrl(url)}
      title={url}
      className="flex w-fit max-w-thread min-w-0 items-center gap-3 rounded-card border border-subtle bg-input py-2 pr-4 pl-2 text-left chat-lit"
    >
      <CardLight />
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-hover text-muted">
        {figma ? <StackLogo stack="Figma" size={20} /> : <Globe className="size-5" aria-hidden />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-default">{name}</span>
        {detail && <span className="truncate text-xs text-muted">{figma ? t('chatView.figmaNode', { node: detail }) : detail}</span>}
      </span>
    </Pressable>
  )
}
