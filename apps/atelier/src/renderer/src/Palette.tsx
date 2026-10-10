import { useEffect, useState } from 'react'
import { Monitor, Moon, Plus, Settings, Sun } from 'lucide-react'
import type { Project } from '../../shared/types'
import type { TicketRow } from '../../shared/entities'
import { identifiant } from '../../shared/format'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { useTheme } from '@/components/theme'
import { Ident, Raccourci } from '@/components/langage/divers'

/**
 * La palette de commandes, ⌘K (Linear, VS Code, Raycast). Minimale pour
 * l'instant : aller à un ticket par son identifiant ou son titre, en créer un,
 * changer de thème, ouvrir les réglages. Chaque commande porte un nom clair,
 * sans emoji, et son raccourci quand elle en a un.
 */
export default function Palette({
  ouverte,
  fermer,
  projects,
  ouvrirTicket,
  nouveauTicket,
  reglages,
}: {
  ouverte: boolean
  fermer: () => void
  projects: Project[]
  ouvrirTicket: (t: TicketRow) => void
  nouveauTicket: () => void
  reglages: () => void
}): React.JSX.Element {
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const { persist } = useTheme()

  // Relus à chaque ouverture : la palette doit trouver le ticket créé il y a
  // dix secondes.
  useEffect(() => {
    if (ouverte) void window.atelier.localTickets().then(setTickets)
  }, [ouverte])

  const faire = (f: () => void) => (): void => {
    fermer()
    f()
  }

  return (
    // Dialog + Command plutôt que CommandDialog : celui-ci impose des lignes
    // de 48 px par des sélecteurs descendants, qu'aucune classe ne défait.
    <Dialog open={ouverte} onOpenChange={(o) => !o && fermer()}>
      <DialogContent
        showCloseButton={false}
        className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[560px]"
      >
        <DialogTitle className="sr-only">Palette de commandes</DialogTitle>
        <DialogDescription className="sr-only">Aller à un ticket ou lancer une commande</DialogDescription>
        <Command className="[&_[cmdk-group-heading]]:text-note [&_[cmdk-item]_svg]:size-3.5">
      <CommandInput placeholder="Aller à un ticket, lancer une commande…" className="text-ui" />
      <CommandList className="max-h-[360px]">
        <CommandEmpty className="py-6 text-center text-ui text-muted-foreground">
          Aucun résultat
        </CommandEmpty>
        {tickets.length > 0 && (
          <CommandGroup heading="Tickets">
            {tickets.map((t) => {
              const p = projects.find((x) => x.path === t.project)
              const id = identifiant(p?.name ?? t.slug.split('/').pop() ?? '', t.numero)
              return (
                <CommandItem
                  key={t.id}
                  // cmdk filtre sur cette valeur : l'identifiant ET le titre.
                  value={`${id} ${t.title} ${t.id}`}
                  onSelect={faire(() => ouvrirTicket(t))}
                  className="h-8 gap-2.5 py-0 text-ui"
                >
                  <Ident className="w-14">{id}</Ident>
                  <span className="truncate">{t.title.trim() || 'Sans titre'}</span>
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}
        <CommandGroup heading="Commandes">
          <CommandItem value="Nouveau ticket" onSelect={faire(nouveauTicket)} className="h-8 py-0 text-ui">
            <Plus />
            Nouveau ticket
            <Raccourci touches="⌘N" className="ml-auto text-muted-foreground" />
          </CommandItem>
          <CommandItem value="Ouvrir les réglages" onSelect={faire(reglages)} className="h-8 py-0 text-ui">
            <Settings />
            Ouvrir les réglages
            <Raccourci touches="⌘," className="ml-auto text-muted-foreground" />
          </CommandItem>
          <CommandItem value="Thème clair" onSelect={faire(() => persist('light'))} className="h-8 py-0 text-ui">
            <Sun />
            Thème : clair
          </CommandItem>
          <CommandItem value="Thème sombre" onSelect={faire(() => persist('dark'))} className="h-8 py-0 text-ui">
            <Moon />
            Thème : sombre
          </CommandItem>
          <CommandItem
            value="Thème du système"
            onSelect={faire(() => persist('systeme'))}
            className="h-8 py-0 text-ui"
          >
            <Monitor />
            Thème : celui du système
          </CommandItem>
        </CommandGroup>
      </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
