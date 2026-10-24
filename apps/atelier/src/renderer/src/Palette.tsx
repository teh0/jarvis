import { useEffect, useState } from 'react'
import type { HomeData } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t as tr } from '../../shared/i18n'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Shortcut } from '@/components/design/misc'
import { desktopSurface, type AppId } from '@/components/bureau/windows'
import { Og, type OgName } from '@/components/bureau/og'
import { TitleMark } from '@/components/bureau/window'

/**
 * The search, ⌘K, as the start menu's search of Windows 7 (langage.md, « Le bureau »): one box, and under it what
 * matches — the projects, the missions under way, the applications, the commands —; Enter opens it in its window.
 */
export default function Palette({
  open,
  onClose,
  onNewProject,
  projects,
}: {
  open: boolean
  onClose: () => void
  /** create a project from scratch with the AI */
  onNewProject: () => void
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
  const desk = desktopSurface.current
  const app = (a: AppId): void => desk?.openApp(a)
  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const item = 'h-8 gap-2.5 rounded-[var(--bureau-r-item)] py-0 text-[12.5px] data-[selected=true]:bg-[var(--bureau-highlight)] data-[selected=true]:text-[var(--bureau-sur-couleur)]'
  const heading = '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[11.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--bureau-encre-section)]'
  const apps: [OgName, AppId | 'browser', string][] = [
    ['globe', 'browser', tr('bureau.app.browser')],
    ['mobile-phone', 'device', tr('bureau.app.device')],
    ['system-monitor', 'tasks', tr('bureau.app.tasks')],
    ['palette', 'system', tr('bureau.app.system')],
    ['gear', 'settings', tr('bureau.app.settings')],
  ]
  return (
    // Dialog + Command rather than CommandDialog: the latter forces 48 px rows
    // through descendant selectors that no class can undo.
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="sans-tete top-[16%] translate-y-0 gap-0 overflow-hidden rounded-[var(--bureau-r-grand)] p-0 font-[family-name:var(--bureau-ui)] sm:max-w-[560px]">
        <DialogTitle className="sr-only">{tr('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{tr('palette.description')}</DialogDescription>
        <div className="bureau-titre flex h-7 items-center gap-2 px-2.5 text-[12px] font-semibold">
          <TitleMark />
          {tr('palette.title')}
        </div>
        <Command className={`bg-[var(--bureau-fenetre)] ${heading}`}>
          <div className="bureau-outils px-2 py-2">
            <div className="bureau-saisie flex h-8 items-center gap-2 px-2 [&_[data-slot=command-input-wrapper]]:h-full [&_[data-slot=command-input-wrapper]]:flex-1 [&_[data-slot=command-input-wrapper]]:border-0 [&_[data-slot=command-input-wrapper]]:px-0 [&_[data-slot=command-input-wrapper]_svg]:hidden">
              <Og name="magnifier" size={16} />
              <CommandInput value={search} onValueChange={setSearch} placeholder={tr('palette.placeholder')} className="h-full text-[13px]" />
            </div>
          </div>
          <CommandList className="max-h-[380px] px-1 pb-1">
            <CommandEmpty className="py-6 text-center text-[12.5px] text-[var(--bureau-encre-douce)]">{tr('palette.noResults')}</CommandEmpty>
            {projects.length > 0 && (
              <CommandGroup heading={tr('bureau.projects')}>
                {projects.map((p) => (
                  <CommandItem key={p.path} value={`projet ${p.name}`} onSelect={run(() => desk?.openProject(p.path))} className={item}>
                    <Og name="folder" />
                    {p.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {missions.length > 0 && (
              <CommandGroup heading={tr('bureau.gadget')}>
                {missions.map((m) => (
                  <CommandItem key={m.id} value={`mission ${m.title} ${m.projectName}`} onSelect={run(() => desk?.openMission(m.project, m.session))} className={item}>
                    <Og name="balloons" />
                    <span className="min-w-0 flex-1 truncate">{m.title || tr('bureau.discussion')}</span>
                    <span className="shrink-0 text-[11px] opacity-70">{m.projectName}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading={tr('palette.apps')}>
              {apps.map(([icon, a, name]) => (
                <CommandItem key={a} value={`app ${name}`} onSelect={run(() => (a === 'browser' ? desk?.openUrl('') : app(a)))} className={item}>
                  <Og name={icon} />
                  {name}
                  {a === 'tasks' && <Shortcut keys="⌘⇧⎋" className="ml-auto opacity-70" />}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading={tr('palette.commands')}>
              {projects.map((p) => (
                <CommandItem key={p.path} value={`nouvelle mission ${p.name}`} onSelect={run(() => desk?.startMission(p.path))} className={item}>
                  <Og name="balloon--plus" />
                  {tr('bureau.newMissionIn', { name: p.name })}
                </CommandItem>
              ))}
              <CommandItem value={tr('creation.open')} onSelect={run(onNewProject)} className={item}>
                <Og name="folder--plus" />
                {tr('creation.open')}
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
