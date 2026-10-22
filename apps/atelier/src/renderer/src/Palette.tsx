import { useEffect, useState } from 'react'
import { Monitor, Moon, FolderPlus, Settings, Sun } from '@/components/design/icons'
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
import { Shortcut } from '@/components/design/misc'

/**
 * The command palette, ⌘K (Linear, VS Code, Raycast): create a project, open settings, switch theme.
 * Each command has a clear name, no emoji, and its shortcut when it has one.
 */
export default function Palette({
  open,
  onClose,
  onNewProject,
  onSettings,
}: {
  open: boolean
  onClose: () => void
  /** create a project from scratch with the AI */
  onNewProject: () => void
  onSettings: () => void
}): React.JSX.Element {
  const [search, setSearch] = useState('')
  const { persist } = useTheme()

  useEffect(() => {
    if (open) setSearch('')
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
        <Command className="[&_[cmdk-group-heading]]:text-note [&_[cmdk-item]_svg]:size-3.5">
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder={tr('palette.placeholder')}
        className="text-ui"
      />
      <CommandList className="max-h-[360px]">
        <CommandEmpty className="py-6 text-center text-ui text-muted-foreground">
          {tr('palette.noResults')}
        </CommandEmpty>
        <CommandGroup heading={tr('palette.commands')}>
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
      </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
