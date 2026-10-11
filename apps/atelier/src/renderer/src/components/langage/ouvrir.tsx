import { SquareArrowOutUpRight } from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu'
import { useEditors } from '../../lib/editeurs'

/**
 * « Ouvrir dans » dans un menu : l'éditeur par défaut en action directe, les
 * autres un cran plus bas. Une liste de six éditeurs à chaque menu, c'était
 * six lignes à lire pour en choisir toujours la même. L'éditeur par défaut se
 * règle dans Réglages › Éditeurs ; sans choix, c'est le premier trouvé.
 */
export function OpenWithItems({ path: path }: { path: string }): React.JSX.Element | null {
  const { defaultEditor: defaultEditor, others: others } = useEditors()
  if (!defaultEditor) return null
  return (
    <>
      <DropdownMenuItem onSelect={() => window.atelier.openWithEditor(path, defaultEditor.path)}>
        <SquareArrowOutUpRight className="size-3.5" />
        Ouvrir dans {defaultEditor.name}
      </DropdownMenuItem>
      {others.length > 0 && (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SquareArrowOutUpRight className="invisible size-3.5" aria-hidden />
            Ouvrir dans un autre éditeur…
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {others.map((e) => (
              <DropdownMenuItem key={e.id} onSelect={() => window.atelier.openWithEditor(path, e.path)}>
                {e.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
    </>
  )
}
