import { cn } from 'cn'
import { fileIconName, folderIconName } from './file-icon-names'
import { JarvisMark } from './jarvis-mark'
import './file-icons.css'

/** The vendored Material Icon Theme SVGs (assets/file-icons, MIT), by their path; each one a small file the page caches once. */
const URLS = import.meta.glob<string>('../../assets/file-icons/*.svg', { eager: true, query: '?url', import: 'default' })
const urlOf = (icon: string): string => URLS[`../../assets/file-icons/${icon}.svg`] ?? URLS['../../assets/file-icons/file.svg']

/**
 * A file's icon in a tree, coloured by what it is (file-icon-names.ts) — the one place colour helps to find one's way
 * (Theo, 2026-11-18). A plain image, cheap in a tree of thousands; toned down at rest, full colour on the row under the
 * pointer or chosen (file-icons.css).
 */
export function FileIcon({ name, className }: { name: string; className?: string }): React.JSX.Element {
  return <Icon icon={fileIconName(name)} className={className} />
}

/**
 * A folder's icon, open or closed, its own for a name that means something (`src`, `ios`, `.github`); `.jarvis` wears
 * Jarvis's mark. A chain read as one row (`.github/workflows`) wears the deepest of its names that means something.
 */
export function FolderIcon({ name, open, className }: { name: string; open: boolean; className?: string }): React.JSX.Element {
  const plain = folderIconName('', open)
  const icon = name.split('/').reverse().map((x) => folderIconName(x, open)).find((x) => x !== plain) ?? plain
  if (icon === 'jarvis') return <JarvisMark size={16} className={className} />
  return <Icon icon={icon} className={className} />
}

/** One vendored icon, by its name (`data-icon` says which). */
function Icon({ icon, className }: { icon: string; className?: string }): React.JSX.Element {
  return <img src={urlOf(icon)} data-icon={icon} alt="" aria-hidden draggable={false} decoding="async" className={cn('file-icon size-4 shrink-0', className)} />
}
