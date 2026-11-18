import { useEffect, useState } from 'react'
import type { HomeData } from '../../../../shared/home'
import type { Project } from '../../../../shared/types'
import { t as tr } from '../../../../shared/i18n'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Shortcut } from '@/components/ui/kbd'
import { EmptyState } from '@/components/ui/empty-state'
import { Chat } from '@/components/ui/icons'
import { navigation, type AppId } from '@/lib/navigation'
import { AppIcon, type AppIconId } from '@/components/shell/appIcon'
import { ProjectSquare } from '@/components/project/projectSquare'
import { StateDot } from '@/components/ui/state-dot'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { SelectionPlate } from '@/components/ui/selection-plate'
import './commandPalette.css'

/**
 * The search, ⌘K (langage.md, 'Shortcuts'; menu.tsx for the look): a 560 px panel, a 44 px search field at its head
 * with the Search glyph and 'Type to search…', under it what matches in rows of 36 px — the projects with their
 * square, the missions under way with their dot, the applications with their Carbon icon, the commands —, each with
 * its kind in grey at the right; the row that is lit sits on a plate that slides from row to row with the arrows and the
 * pointer, Enter opens it. At the foot, a bar of key hints: ↩ open · ↑↓ navigate · ⌘K close. It comes in a short
 * scale and fade from its top, nothing more: it is opened a hundred times a day.
 */

/** A result's kind, a word in grey at the end of its row. */
function Kind({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="ml-auto shrink-0 pl-4 text-xs font-normal text-faint">{children}</span>
}

export default function CommandPalette({
  open,
  onClose,
  onNewProject,
  onWelcome,
  projects,
}: {
  open: boolean
  onClose: () => void
  /** create a project from scratch with the AI */
  onNewProject: () => void
  /** the welcome of the first launch, again */
  onWelcome: () => void
  projects: Project[]
}): React.JSX.Element {
  const [search, setSearch] = useState('')
  const [home, setHome] = useState<HomeData | null>(null)
  useEffect(() => {
    if (!open) return
    setSearch('')
    void window.atelier.home().then(setHome).catch(() => undefined)
  }, [open])

  const run = (f: () => void) => (): void => {
    onClose()
    f()
  }
  const desk = navigation.current
  const app = (a: AppId): void => desk?.openApp(a)
  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const apps: [AppIconId, AppId | 'browser', string][] = [
    ['browser', 'browser', tr('desktop.app.browser')],
    ['device', 'device', tr('desktop.app.device')],
    ['tasks', 'tasks', tr('desktop.app.tasks')],
    ['settings', 'settings', tr('desktop.app.settings')],
  ]
  return (
    // Dialog + Command rather than CommandDialog: the latter forces 48 px rows
    // through descendant selectors that no class can undo.
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="palette top-[14%] translate-y-0 gap-0 overflow-hidden rounded-lg p-0 sm:max-w-dialog-lg">
        <DialogTitle className="sr-only">{tr('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{tr('palette.description')}</DialogDescription>
        <Command className="bg-surface-high">
          <CommandInput value={search} onValueChange={setSearch} placeholder={tr('palette.placeholder')} autoFocus />
          <CommandList className="max-h-100 p-2 [&_[cmdk-list-sizer]]:relative [&_[cmdk-list-sizer]]:isolate">
            <SelectionPlate selector="[cmdk-item][data-selected='true']" ground="active" />
            <CommandEmpty className="py-0">
              <EmptyState art="search" small>{tr('palette.noResults')}</EmptyState>
            </CommandEmpty>
            {projects.length > 0 && (
              <CommandGroup heading={tr('desktop.projects')}>
                {projects.map((p) => (
                  <CommandItem key={p.path} value={`projet ${p.name}`} onSelect={run(() => desk?.openProject(p.path))}>
                    <ProjectSquare project={p.path} name={p.name} size={20} />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <Kind>{tr('palette.kind.project')}</Kind>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {missions.length > 0 && (
              <CommandGroup heading={tr('desktop.gadget')}>
                {missions.map((m) => (
                  <CommandItem key={m.id} value={`mission ${m.title} ${m.projectName}`} onSelect={run(() => desk?.openMission(m.project, m.session))}>
                    <StateDot state={m.state === 'asks' ? 'attention' : m.state === 'working' || m.status === 'running' ? 'active' : 'neutral'} className="mx-1.25" />
                    <span className="min-w-0 flex-1 truncate">{m.title || tr('desktop.discussion')}</span>
                    <Kind>{m.projectName}</Kind>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading={tr('palette.apps')}>
              {apps.map(([icon, a, name]) => (
                <CommandItem key={a} value={`app ${name}`} onSelect={run(() => (a === 'browser' ? desk?.openUrl('') : app(a)))}>
                  <AppIcon app={icon} />
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  {a === 'tasks' ? <Shortcut keys="⌘⇧⎋" className="ml-auto pl-4" /> : <Kind>{tr('palette.kind.app')}</Kind>}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading={tr('palette.commands')}>
              {projects.map((p) => (
                <CommandItem key={p.path} value={`nouvelle discussion ${p.name}`} onSelect={run(() => desk?.startDiscussion(p.path))}>
                  <Chat />
                  <span className="min-w-0 flex-1 truncate">{tr('desktop.newDiscussionIn', { name: p.name })}</span>
                  <Kind>{tr('palette.kind.command')}</Kind>
                </CommandItem>
              ))}
              <CommandItem value={tr('creation.open')} onSelect={run(onNewProject)}>
                <AppIcon app="setup" />
                <span className="min-w-0 flex-1 truncate">{tr('creation.open')}</span>
                <Kind>{tr('palette.kind.command')}</Kind>
              </CommandItem>
              <CommandItem value={tr('onboarding.again')} onSelect={run(onWelcome)}>
                <JarvisMark size={16} />
                <span className="min-w-0 flex-1 truncate">{tr('onboarding.again')}</span>
                <Kind>{tr('palette.kind.command')}</Kind>
              </CommandItem>
              {import.meta.env.DEV && (
                <CommandItem value={`kit ${tr('desktop.app.kit')}`} onSelect={run(() => app('kit'))}>
                  <AppIcon app="kit" />
                  <span className="min-w-0 flex-1 truncate">{tr('desktop.app.kit')}</span>
                  <Kind>{tr('palette.kind.app')}</Kind>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
          {/* The foot: what the keyboard does here, on caps. */}
          <div className="flex h-9 shrink-0 items-center gap-4 border-t border-subtle bg-base-lowest px-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <Shortcut keys="↩" />
              {tr('palette.open')}
            </span>
            <span className="flex items-center gap-1.5">
              <Shortcut keys="↑ ↓" />
              {tr('palette.move')}
            </span>
            <span className="ml-auto flex items-center gap-1.5">
              <Shortcut keys="⌘K" />
              {tr('palette.close')}
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
