// What a message or an answer joins: a file, a link — as cards of the thread (threadCard.tsx), never the paths or
// addresses the AI reads.
import { t } from '../../../../shared/i18n'
import { navigation } from '@/lib/navigation'
import StackLogo from '@/components/project/stackLogo'
import { FileIcon, Globe } from '@/components/ui/icons'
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
 * its kind and folder in grey; a click opens it with the Mac's own app for it (Preview for a PDF). The path, which the
 * AI reads, on hover.
 */
export function FileCard({ path }: { path: string }): React.JSX.Element {
  const { name, kind, folder } = fileParts(path)
  return <Joined mark={<FileIcon name={name} className="size-5" />} name={name} detail={[kind, folder].filter(Boolean).join(' · ')} title={path} onClick={() => window.atelier.revealInFinder(path)} />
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
