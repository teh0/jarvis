import { useState } from 'react'
import { Clipboard, ClipboardCheck, FolderOpen } from 'lucide-react'
import { OpenWithItems } from '@/components/langage/ouvrir'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/**
 * Un chemin cliquable : un menu pour révéler le dossier dans le Finder,
 * l'ouvrir dans un éditeur, ou copier le chemin.
 */
export default function PathChip({
  path,
  label,
  mono = true,
}: {
  path: string
  label?: string
  mono?: boolean
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [copy, setCopy] = useState(false)

  const shown = label ?? path.replace(/^\/Users\/[^/]+/, '~')

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Badge
          variant="secondary"
          title="Ouvrir ce dossier"
          className={mono ? 'cursor-pointer font-mono font-normal' : 'cursor-pointer font-normal'}
        >
          {shown}
        </Badge>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-62">
        <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(path)}>
          <FolderOpen />
          Révéler dans le Finder
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <OpenWithItems path={path} />

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={(e) => {
            // Le menu reste ouvert le temps de montrer que c'est copié.
            e.preventDefault()
            window.atelier.copyToClipboard(path)
            setCopy(true)
            setTimeout(() => {
              setCopy(false)
              setOpen(false)
            }, 700)
          }}
        >
          {copy ? <ClipboardCheck /> : <Clipboard />}
          {copy ? 'Copié' : 'Copier le chemin'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
