import { useEffect, useState } from 'react'
import { Clipboard, ClipboardCheck, FolderOpen, SquareArrowOutUpRight } from 'lucide-react'
import type { Editeur } from '../../partage/types'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Les éditeurs sont lus une fois pour toute la session. */
let cache: Editeur[] | null = null

/**
 * Un chemin cliquable : ouvre un menu pour aller voir le dossier dans le
 * Finder, l'ouvrir dans un éditeur, ou copier le chemin.
 */
export default function Chemin({
  chemin,
  libelle,
  mono = true,
}: {
  chemin: string
  libelle?: string
  mono?: boolean
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const [editeurs, setEditeurs] = useState<Editeur[]>(cache ?? [])
  const [copie, setCopie] = useState(false)

  useEffect(() => {
    if (!ouvert || cache) return
    window.atelier.editeurs().then((l) => {
      cache = l
      setEditeurs(l)
    })
  }, [ouvert])

  const affiche = libelle ?? chemin.replace(/^\/Users\/[^/]+/, '~')

  return (
    <DropdownMenu open={ouvert} onOpenChange={setOuvert}>
      <DropdownMenuTrigger asChild>
        <Badge
          variant="secondary"
          title="Ouvrir ce dossier"
          className={mono ? 'cursor-pointer font-mono font-normal' : 'cursor-pointer font-normal'}
        >
          {affiche}
        </Badge>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-62">
        <DropdownMenuItem onSelect={() => window.atelier.finder(chemin)}>
          <FolderOpen />
          Révéler dans le Finder
        </DropdownMenuItem>

        {editeurs.length > 0 && <DropdownMenuSeparator />}

        {editeurs.map((e) => (
          <DropdownMenuItem key={e.id} onSelect={() => window.atelier.ouvrirDans(chemin, e.chemin)}>
            <SquareArrowOutUpRight />
            Ouvrir dans {e.nom}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={(e) => {
            // Le menu reste ouvert le temps de montrer que c'est copié.
            e.preventDefault()
            window.atelier.copier(chemin)
            setCopie(true)
            setTimeout(() => {
              setCopie(false)
              setOuvert(false)
            }, 700)
          }}
        >
          {copie ? <ClipboardCheck /> : <Clipboard />}
          {copie ? 'Copié' : 'Copier le chemin'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
