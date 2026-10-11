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
import { useEditors } from './lib/editeurs'
import { currentTicket, type TicketAction, type TicketContext } from './lib/actionsTicket'
import type { Project } from '../../shared/types'
import type { TicketRow } from '../../shared/entities'
import { shortId } from '../../shared/format'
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
import { Ident, Shortcut } from '@/components/langage/divers'
import { TicketTypeLabel } from '@/components/langage/type'

/**
 * La palette de commandes, ⌘K (Linear, VS Code, Raycast) : les actions du
 * ticket ouvert d'abord — lancer, arrêter, répondre, ouvrir dans l'éditeur,
 * copier la branche —, puis aller à un ticket par son identifiant ou son
 * titre, en créer un, changer de thème, ouvrir les réglages. Chaque commande
 * porte un nom clair, sans emoji, et son raccourci quand elle en a un.
 */
export default function Palette({
  open: open,
  onClose: fermer,
  projects,
  onOpenTicket: onOpenTicket,
  onNewTicket: onNewTicket,
  onSettings: onSettings,
}: {
  open: boolean
  onClose: () => void
  projects: Project[]
  onOpenTicket: (t: TicketRow) => void
  onNewTicket: () => void
  onSettings: () => void
}): React.JSX.Element {
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const editors = useEditors()
  // Un sous-niveau : « Ouvrir dans un autre éditeur… » remplace la liste par
  // les éditeurs, comme les pages de cmdk. Retour arrière sur un champ vide
  // remonte.
  const [level, setLevel] = useState<'racine' | 'editeurs'>('racine')
  const [search, setSearch] = useState('')
  const [ticket, setTicket] = useState<TicketContext | null>(null)
  const { persist } = useTheme()

  // Relus à chaque ouverture : la palette doit trouver le ticket créé il y a
  // dix secondes, et les actions du ticket tel qu'il est maintenant.
  useEffect(() => {
    if (!open) return
    setTicket(currentTicket())
    setLevel('racine')
    setSearch('')
    void window.atelier.localTickets().then(setTickets)
  }, [open])

  const run = (f: () => void) => (): void => {
    fermer()
    f()
  }

  return (
    // Dialog + Command plutôt que CommandDialog : celui-ci impose des lignes
    // de 48 px par des sélecteurs descendants, qu'aucune classe ne défait.
    <Dialog open={open} onOpenChange={(o) => !o && fermer()}>
      <DialogContent
        showCloseButton={false}
        className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[560px]"
      >
        <DialogTitle className="sr-only">Palette de commandes</DialogTitle>
        <DialogDescription className="sr-only">Aller à un ticket ou lancer une commande</DialogDescription>
        <Command
          className="[&_[cmdk-group-heading]]:text-note [&_[cmdk-item]_svg]:size-3.5"
          onKeyDown={(e) => {
            if (level !== 'racine' && e.key === 'Backspace' && search === '') {
              e.preventDefault()
              setLevel('racine')
            }
          }}
        >
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder={level === 'editeurs' ? 'Ouvrir dans…' : 'Aller à un ticket, lancer une commande…'}
        className="text-ui"
      />
      <CommandList className="max-h-[360px]">
        <CommandEmpty className="py-6 text-center text-ui text-muted-foreground">
          Aucun résultat
        </CommandEmpty>
        {level === 'editeurs' && ticket?.worktree && (
          <CommandGroup heading={`${ticket.ident || 'Ce ticket'} › Ouvrir dans`}>
            {editors.others.map((e) => (
              <CommandItem
                key={e.id}
                value={e.name}
                onSelect={run(() => window.atelier.openWithEditor(ticket.worktree, e.path))}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight />
                {e.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {level === 'racine' && ticket && (ticket.actions.length > 0 || ticket.worktree) && (
          <CommandGroup heading={ticket.ident || 'Ce ticket'}>
            {ticket.actions.map((a) => (
              <CommandItem key={a.id} value={a.name} onSelect={run(a.run)} className="h-8 py-0 text-ui">
                <ActionIcon icon={a.icon} />
                {a.name}
                {a.shortcut && <Shortcut keys={a.shortcut} className="ml-auto text-muted-foreground" />}
              </CommandItem>
            ))}
            {ticket.worktree && editors.defaultEditor && (
              <CommandItem
                value={`Ouvrir dans ${editors.defaultEditor.name}`}
                onSelect={run(() => window.atelier.openWithEditor(ticket.worktree, editors.defaultEditor!.path))}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight />
                Ouvrir dans {editors.defaultEditor.name}
              </CommandItem>
            )}
            {ticket.worktree && editors.others.length > 0 && (
              <CommandItem
                value="Ouvrir dans un autre éditeur"
                onSelect={() => {
                  setLevel('editeurs')
                  setSearch('')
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
        {level === 'racine' && tickets.length > 0 && (
          <CommandGroup heading="Tickets">
            {tickets.map((t) => {
              const p = projects.find((x) => x.path === t.project)
              const id = shortId(p?.name ?? t.slug.split('/').pop() ?? '', t.number)
              return (
                <CommandItem
                  key={t.id}
                  // cmdk filtre sur cette valeur : l'identifiant ET le titre.
                  value={`${id} ${t.title} ${t.id}`}
                  onSelect={run(() => onOpenTicket(t))}
                  className="h-8 gap-2.5 py-0 text-ui"
                >
                  <Ident className="w-14">{id}</Ident>
                  <span className="min-w-0 flex-1 truncate">{t.title.trim() || 'Sans titre'}</span>
                  <TicketTypeLabel type={t.type} />
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}
        {level === 'racine' && (
        <CommandGroup heading="Commandes">
          <CommandItem value="Nouveau ticket" onSelect={run(onNewTicket)} className="h-8 py-0 text-ui">
            <Plus />
            Nouveau ticket
            <Shortcut keys="⌘N" className="ml-auto text-muted-foreground" />
          </CommandItem>
          <CommandItem value="Ouvrir les réglages" onSelect={run(onSettings)} className="h-8 py-0 text-ui">
            <Settings />
            Ouvrir les réglages
            <Shortcut keys="⌘," className="ml-auto text-muted-foreground" />
          </CommandItem>
          <CommandItem value="Thème clair" onSelect={run(() => persist('light'))} className="h-8 py-0 text-ui">
            <Sun />
            Thème : clair
          </CommandItem>
          <CommandItem value="Thème sombre" onSelect={run(() => persist('dark'))} className="h-8 py-0 text-ui">
            <Moon />
            Thème : sombre
          </CommandItem>
          <CommandItem
            value="Thème du système"
            onSelect={run(() => persist('systeme'))}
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

function ActionIcon({ icon: icon }: { icon: TicketAction['icon'] }): React.JSX.Element {
  switch (icon) {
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
