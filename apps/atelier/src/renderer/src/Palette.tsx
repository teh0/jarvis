import { useEffect, useState } from 'react'
import {
  AppWindow,
  ChevronRight,
  Columns2,
  RotateCcw,
  X,
  Copy,
  MessageSquareReply,
  Monitor,
  Moon,
  PanelBottom,
  Play,
  Plus,
  Settings,
  SquareArrowOutUpRight,
  CircleStop,
  Sun,
  PenLine,
  GitPullRequest,
} from 'lucide-react'
import { useEditeurs } from './lib/editeurs'
import { ticketOuvert, type ActionTicket, type ContexteTicket } from './lib/actionsTicket'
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
import { TypeTicket } from '@/components/langage/type'

/**
 * La palette de commandes, ⌘K (Linear, VS Code, Raycast) : les actions du
 * ticket ouvert d'abord — lancer, arrêter, répondre, ouvrir dans l'éditeur,
 * copier la branche —, puis aller à un ticket par son identifiant ou son
 * titre, en créer un, changer de thème, ouvrir les réglages. Chaque commande
 * porte un nom clair, sans emoji, et son raccourci quand elle en a un.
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
  const editeurs = useEditeurs()
  // Un sous-niveau : « Ouvrir dans un autre éditeur… » remplace la liste par
  // les éditeurs, comme les pages de cmdk. Retour arrière sur un champ vide
  // remonte.
  const [niveau, setNiveau] = useState<'racine' | 'editeurs'>('racine')
  const [recherche, setRecherche] = useState('')
  const [ticket, setTicket] = useState<ContexteTicket | null>(null)
  const { persist } = useTheme()

  // Relus à chaque ouverture : la palette doit trouver le ticket créé il y a
  // dix secondes, et les actions du ticket tel qu'il est maintenant.
  useEffect(() => {
    if (!ouverte) return
    setTicket(ticketOuvert())
    setNiveau('racine')
    setRecherche('')
    void window.atelier.localTickets().then(setTickets)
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
        <Command
          className="[&_[cmdk-group-heading]]:text-note [&_[cmdk-item]_svg]:size-3.5"
          onKeyDown={(e) => {
            if (niveau !== 'racine' && e.key === 'Backspace' && recherche === '') {
              e.preventDefault()
              setNiveau('racine')
            }
          }}
        >
      <CommandInput
        value={recherche}
        onValueChange={setRecherche}
        placeholder={niveau === 'editeurs' ? 'Ouvrir dans…' : 'Aller à un ticket, lancer une commande…'}
        className="text-ui"
      />
      <CommandList className="max-h-[360px]">
        <CommandEmpty className="py-6 text-center text-ui text-muted-foreground">
          Aucun résultat
        </CommandEmpty>
        {niveau === 'editeurs' && ticket?.dossier && (
          <CommandGroup heading={`${ticket.ident || 'Ce ticket'} › Ouvrir dans`}>
            {editeurs.autres.map((e) => (
              <CommandItem
                key={e.id}
                value={e.name}
                onSelect={faire(() => window.atelier.openWithEditor(ticket.dossier, e.path))}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight />
                {e.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {niveau === 'racine' && ticket && (ticket.actions.length > 0 || ticket.dossier) && (
          <CommandGroup heading={ticket.ident || 'Ce ticket'}>
            {ticket.actions.map((a) => (
              <CommandItem key={a.id} value={a.nom} onSelect={faire(a.faire)} className="h-8 py-0 text-ui">
                <IconeAction icone={a.icone} />
                {a.nom}
                {a.raccourci && <Raccourci touches={a.raccourci} className="ml-auto text-muted-foreground" />}
              </CommandItem>
            ))}
            {ticket.dossier && editeurs.defaut && (
              <CommandItem
                value={`Ouvrir dans ${editeurs.defaut.name}`}
                onSelect={faire(() => window.atelier.openWithEditor(ticket.dossier, editeurs.defaut!.path))}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight />
                Ouvrir dans {editeurs.defaut.name}
              </CommandItem>
            )}
            {ticket.dossier && editeurs.autres.length > 0 && (
              <CommandItem
                value="Ouvrir dans un autre éditeur"
                onSelect={() => {
                  setNiveau('editeurs')
                  setRecherche('')
                }}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight className="invisible" aria-hidden />
                Ouvrir dans un autre éditeur…
                <ChevronRight className="ml-auto text-muted-foreground" />
              </CommandItem>
            )}
          </CommandGroup>
        )}
        {niveau === 'racine' && tickets.length > 0 && (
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
                  <span className="min-w-0 flex-1 truncate">{t.title.trim() || 'Sans titre'}</span>
                  <TypeTicket type={t.type} />
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}
        {niveau === 'racine' && (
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
        )}
      </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

function IconeAction({ icone }: { icone: ActionTicket['icone'] }): React.JSX.Element {
  switch (icone) {
    case 'lancer':
      return <Play />
    case 'arreter':
      return <CircleStop />
    case 'repondre':
      return <MessageSquareReply />
    case 'copier':
      return <Copy />
    case 'session':
      return <PanelBottom />
    case 'propre':
      return <PenLine />
    case 'vue':
      return <AppWindow />
    case 'fermer':
      return <X />
    case 'scinder':
      return <Columns2 />
    case 'disposition':
      return <RotateCcw />
    case 'pr':
      return <GitPullRequest />
  }
}
