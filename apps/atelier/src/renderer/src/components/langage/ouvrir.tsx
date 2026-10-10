import { SquareArrowOutUpRight } from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu'
import { useEditeurs } from '../../lib/editeurs'

/**
 * « Ouvrir dans » dans un menu : l'éditeur par défaut en action directe, les
 * autres un cran plus bas. Une liste de six éditeurs à chaque menu, c'était
 * six lignes à lire pour en choisir toujours la même. L'éditeur par défaut se
 * règle dans Réglages › Éditeurs ; sans choix, c'est le premier trouvé.
 */
export function ItemsOuvrir({ chemin }: { chemin: string }): React.JSX.Element | null {
  const { defaut, autres } = useEditeurs()
  if (!defaut) return null
  return (
    <>
      <DropdownMenuItem onSelect={() => window.atelier.openWithEditor(chemin, defaut.path)}>
        <SquareArrowOutUpRight className="size-3.5" />
        Ouvrir dans {defaut.name}
      </DropdownMenuItem>
      {autres.length > 0 && (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SquareArrowOutUpRight className="invisible size-3.5" aria-hidden />
            Ouvrir dans un autre éditeur…
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {autres.map((e) => (
              <DropdownMenuItem key={e.id} onSelect={() => window.atelier.openWithEditor(chemin, e.path)}>
                {e.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
    </>
  )
}
