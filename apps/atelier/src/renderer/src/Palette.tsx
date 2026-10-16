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
  FolderPlus,
  Settings,
  SquareArrowOutUpRight,
  CircleStop,
  Sun,
  PenLine,
  GitPullRequest,
} from '@/components/design/icons'
import { useEditors } from './lib/editors'
import { currentTicket, type TicketAction, type TicketContext } from './lib/ticketActions'
import type { Project } from '../../shared/types'
import type { TicketRow } from '../../shared/entities'
import { shortId } from '../../shared/format'
import { t as tr } from '../../shared/i18n'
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
import { Ident, Shortcut } from '@/components/design/misc'
import { TicketTypeLabel } from '@/components/design/type'

/**
 * The command palette, ⌘K (Linear, VS Code, Raycast): the open ticket's
 * actions first — launch, stop, answer, open in the editor, copy the
 * branch —, then go to a ticket by its id or title, create one, switch theme,
 * open settings. Each command has a clear name, no emoji, and its shortcut
 * when it has one.
 */
export default function Palette({
  open,
  onClose,
  projects,
  onOpenTicket,
  onNewTicket,
  onNewProject,
  onSettings,
}: {
  open: boolean
  onClose: () => void
  projects: Project[]
  onOpenTicket: (t: TicketRow) => void
  onNewTicket: () => void
  /** create a project from scratch with the AI */
  onNewProject: () => void
  onSettings: () => void
}): React.JSX.Element {
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const editors = useEditors()
  // A sub-level: "Ouvrir dans un autre éditeur…" replaces the list with the
  // editors, like cmdk pages. Backspace on an empty field goes back up.
  const [level, setLevel] = useState<'root' | 'editors'>('root')
  const [search, setSearch] = useState('')
  const [ticket, setTicket] = useState<TicketContext | null>(null)
  const { persist } = useTheme()

  // Re-read on every open: the palette must find the ticket created ten
  // seconds ago, and the actions of the ticket as it is now.
  useEffect(() => {
    if (!open) return
    setTicket(currentTicket())
    setLevel('root')
    setSearch('')
    void window.atelier.localTickets().then(setTickets)
  }, [open])

  const run = (f: () => void) => (): void => {
    onClose()
    f()
  }

  return (
    // Dialog + Command rather than CommandDialog: the latter forces 48 px rows
    // through descendant selectors that no class can undo.
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[560px]"
      >
        <DialogTitle className="sr-only">{tr('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{tr('palette.description')}</DialogDescription>
        <Command
          className="[&_[cmdk-group-heading]]:text-note [&_[cmdk-item]_svg]:size-3.5"
          onKeyDown={(e) => {
            if (level !== 'root' && e.key === 'Backspace' && search === '') {
              e.preventDefault()
              setLevel('root')
            }
          }}
        >
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder={level === 'editors' ? tr('palette.openInPlaceholder') : tr('palette.placeholder')}
        className="text-ui"
      />
      <CommandList className="max-h-[360px]">
        <CommandEmpty className="py-6 text-center text-ui text-muted-foreground">
          {tr('palette.noResults')}
        </CommandEmpty>
        {level === 'editors' && ticket?.worktree && (
          <CommandGroup heading={tr('palette.openInHeading', { ticket: ticket.ident || tr('palette.thisTicket') })}>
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
        {level === 'root' && ticket && (ticket.actions.length > 0 || ticket.worktree) && (
          <CommandGroup heading={ticket.ident || tr('palette.thisTicket')}>
            {ticket.actions.map((a) => (
              <CommandItem key={a.id} value={a.name} onSelect={run(a.run)} className="h-8 py-0 text-ui">
                <ActionIcon icon={a.icon} />
                {a.name}
                {a.shortcut && <Shortcut keys={a.shortcut} className="ml-auto text-muted-foreground" />}
              </CommandItem>
            ))}
            {ticket.worktree && editors.defaultEditor && (
              <CommandItem
                value={tr('design.openWith.openIn', { editor: editors.defaultEditor.name })}
                onSelect={run(() => window.atelier.openWithEditor(ticket.worktree, editors.defaultEditor!.path))}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight />
                {tr('design.openWith.openIn', { editor: editors.defaultEditor.name })}
              </CommandItem>
            )}
            {ticket.worktree && editors.others.length > 0 && (
              <CommandItem
                value={tr('design.openWith.openInOther')}
                onSelect={() => {
                  setLevel('editors')
                  setSearch('')
                }}
                className="h-8 py-0 text-ui"
              >
                <SquareArrowOutUpRight className="invisible" aria-hidden />
                {tr('design.openWith.openInOther')}
                <ChevronRight className="ml-auto text-muted-foreground" />
              </CommandItem>
            )}
          </CommandGroup>
        )}
        {level === 'root' && tickets.length > 0 && (
          <CommandGroup heading={tr('appSidebar.tickets')}>
            {tickets.map((t) => {
              const p = projects.find((x) => x.path === t.project)
              const id = shortId(p?.name ?? t.slug.split('/').pop() ?? '', t.number)
              return (
                <CommandItem
                  key={t.id}
                  // cmdk filters on this value: the id AND the title.
                  value={`${id} ${t.title} ${t.id}`}
                  onSelect={run(() => onOpenTicket(t))}
                  className="h-8 gap-2.5 py-0 text-ui"
                >
                  <Ident className="w-14">{id}</Ident>
                  <span className="min-w-0 flex-1 truncate">{t.title.trim() || tr('palette.untitled')}</span>
                  <TicketTypeLabel type={t.type} />
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}
        {level === 'root' && (
        <CommandGroup heading={tr('palette.commands')}>
          <CommandItem value={tr('palette.newTicket')} onSelect={run(onNewTicket)} className="h-8 py-0 text-ui">
            <Plus />
            {tr('palette.newTicket')}
            <Shortcut keys="⌘N" className="ml-auto text-muted-foreground" />
          </CommandItem>
          <CommandItem value={tr('creation.open')} onSelect={run(onNewProject)} className="h-8 py-0 text-ui">
            <FolderPlus />
            {tr('creation.open')}
          </CommandItem>
          <CommandItem value={tr('palette.openSettings')} onSelect={run(onSettings)} className="h-8 py-0 text-ui">
            <Settings />
            {tr('palette.openSettings')}
            <Shortcut keys="⌘," className="ml-auto text-muted-foreground" />
          </CommandItem>
          <CommandItem value={tr('palette.themeLight')} onSelect={run(() => persist('light'))} className="h-8 py-0 text-ui">
            <Sun />
            {tr('palette.themeLight')}
          </CommandItem>
          <CommandItem value={tr('palette.themeDark')} onSelect={run(() => persist('dark'))} className="h-8 py-0 text-ui">
            <Moon />
            {tr('palette.themeDark')}
          </CommandItem>
          <CommandItem
            value={tr('palette.themeSystem')}
            onSelect={run(() => persist('system'))}
            className="h-8 py-0 text-ui"
          >
            <Monitor />
            {tr('palette.themeSystem')}
          </CommandItem>
        </CommandGroup>
        )}
      </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

function ActionIcon({ icon }: { icon: TicketAction['icon'] }): React.JSX.Element {
  switch (icon) {
    case 'launch':
      return <Play />
    case 'stop':
      return <CircleStop />
    case 'answer':
      return <MessageSquareReply />
    case 'copy':
      return <Copy />
    case 'session':
      return <PanelBottom />
    case 'cleanup':
      return <PenLine />
    case 'view':
      return <AppWindow />
    case 'close':
      return <X />
    case 'split':
      return <Columns2 />
    case 'layout':
      return <RotateCcw />
    case 'pr':
      return <GitPullRequest />
  }
}
