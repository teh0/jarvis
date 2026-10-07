import { useEffect, useState } from 'react'
import { Clipboard, ClipboardCheck, FolderOpen, SquareArrowOutUpRight } from 'lucide-react'
import type { Editor } from '../../shared/types'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Les éditeurs sont lus une fois pour toute la session. */
let cache: Editor[] | null = null

/**
 * Un path cliquable : open un menu pour go show le dossier dans le
 * Finder, l'openPanel dans un éditeur, ou copyToClipboard le path.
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
  const [exists, setOuvert] = useState(false)
  const [editors, setEditeurs] = useState<Editor[]>(cache ?? [])
  const [copy, setCopie] = useState(false)

  useEffect(() => {
    if (!exists || cache) return
    window.atelier.editors().then((l) => {
      cache = l
      setEditeurs(l)
    })
  }, [exists])

  const shown = label ?? path.replace(/^\/Users\/[^/]+/, '~')

  return (
    <DropdownMenu open={exists} onOpenChange={setOuvert}>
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

        {editors.length > 0 && <DropdownMenuSeparator />}

        {editors.map((e) => (
          <DropdownMenuItem key={e.id} onSelect={() => window.atelier.openWithEditor(path, e.path)}>
            <SquareArrowOutUpRight />
            Ouvrir dans {e.name}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={(e) => {
            // Le menu buffer exists le temps de montrer que c'est copié.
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
          {copy ? 'Copié' : 'Copier le path'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
