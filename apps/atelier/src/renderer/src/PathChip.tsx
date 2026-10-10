import { useState } from 'react'
import { Clipboard, ClipboardCheck, FolderOpen } from 'lucide-react'
import { ItemsOuvrir } from '@/components/langage/ouvrir'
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
  const [ouvert, setOuvert] = useState(false)
  const [copy, setCopie] = useState(false)

  const shown = label ?? path.replace(/^\/Users\/[^/]+/, '~')

  return (
    <DropdownMenu open={ouvert} onOpenChange={setOuvert}>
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
        <ItemsOuvrir chemin={path} />

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={(e) => {
            // Le menu reste ouvert le temps de montrer que c'est copié.
            e.preventDefault()
            window.atelier.copyToClipboard(path)
            setCopie(true)
            setTimeout(() => {
              setCopie(false)
              setOuvert(false)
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
