import { useEffect, useState } from 'react'
import type { HomeData } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t as tr } from '../../shared/i18n'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Shortcut } from '@/components/design/misc'
import { Search } from '@/components/design/icons'
import { desktopSurface, type AppId } from '@/components/bureau/windows'
import { AppIcon, type AppIconId } from '@/components/bureau/appIcon'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { TitleBar } from '@/components/bureau/window'
import { toastSkin } from '@/components/bureau/toast'
import { useSkin } from '@/components/theme'
import { Dot } from './ChatThread'

/**
 * The search, ⌘K (langage.md, « Raccourcis »): a small window with its title bar, one well, and under it what matches
 * in `.bureau-rang`-like rows of 28 px — the projects with their square, the missions under way with their dot, the
 * applications with their Carbon icon, the commands —; Enter opens the one lit, on the lifted surface.
 *
 * The XP easter egg lives here and nowhere else (029, « Ce qui reste »): typing « xp », « 2001 » or « messenger »
 * reveals one command — « Peau Windows XP (easter egg) », or « Revenir au bureau de Jarvis » once XP is on —; it is
 * not in the list otherwise, and the settings only show XP while it is on.
 */
const SECRET = /xp|2001|messenger/i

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
  const { skin, persist } = useSkin()
  const otherSkin = skin === 'xp' ? 'jarvis' : 'xp'
  const switchSkin = (): void => {
    persist(otherSkin)
    toastSkin(otherSkin)
  }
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
  const apps: [AppIconId, AppId | 'browser', string][] = [
    ['browser', 'browser', tr('bureau.app.browser')],
    ['device', 'device', tr('bureau.app.device')],
    ['tasks', 'tasks', tr('bureau.app.tasks')],
    ['system', 'system', tr('bureau.app.system')],
    ['settings', 'settings', tr('bureau.app.settings')],
  ]
  return (
    // Dialog + Command rather than CommandDialog: the latter forces 48 px rows
    // through descendant selectors that no class can undo.
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="sans-tete top-[16%] translate-y-0 gap-0 overflow-hidden p-0 font-[family-name:var(--bureau-ui)] sm:max-w-[560px]">
        <DialogTitle className="sr-only">{tr('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{tr('palette.description')}</DialogDescription>
        <TitleBar title={tr('palette.title')} />
        <Command className="bg-[var(--bureau-fenetre)]">
          <div className="px-2 pt-2 pb-1">
            <div className="flex h-8 items-center gap-2 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] px-2 transition-colors duration-120 focus-within:border-[var(--bureau-filet-focus)] [&_[data-slot=command-input-wrapper]]:h-full [&_[data-slot=command-input-wrapper]]:flex-1 [&_[data-slot=command-input-wrapper]]:border-0 [&_[data-slot=command-input-wrapper]]:px-0 [&_[data-slot=command-input-wrapper]_svg]:hidden">
              <Search className="size-3.5 shrink-0 text-[var(--bureau-encre-pale)]" aria-hidden />
              <CommandInput value={search} onValueChange={setSearch} placeholder={tr('palette.placeholder')} className="h-full text-ui" />
            </div>
          </div>
          <CommandList className="max-h-[380px] px-1 pb-1">
            <CommandEmpty>{tr('palette.noResults')}</CommandEmpty>
            {projects.length > 0 && (
              <CommandGroup heading={tr('bureau.projects')}>
                {projects.map((p) => (
                  <CommandItem key={p.path} value={`projet ${p.name}`} onSelect={run(() => desk?.openProject(p.path))} className="gap-2.5">
                    <ProjectSquare project={p.path} name={p.name} size={16} />
                    {p.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {missions.length > 0 && (
              <CommandGroup heading={tr('bureau.gadget')}>
                {missions.map((m) => (
                  <CommandItem key={m.id} value={`mission ${m.title} ${m.projectName}`} onSelect={run(() => desk?.openMission(m.project, m.session))} className="gap-2.5">
                    <Dot state={m.state === 'asks' ? 'attention' : m.state === 'working' || m.status === 'running' ? 'active' : 'neutral'} className="mx-[5px]" />
                    <span className="min-w-0 flex-1 truncate">{m.title || tr('bureau.discussion')}</span>
                    <span className="shrink-0 font-mono text-note text-[var(--bureau-encre-douce)]">{m.projectName}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading={tr('palette.apps')}>
              {apps.map(([icon, a, name]) => (
                <CommandItem key={a} value={`app ${name}`} onSelect={run(() => (a === 'browser' ? desk?.openUrl('') : app(a)))} className="gap-2.5">
                  <AppIcon app={icon} className="size-4 text-[var(--bureau-encre-douce)]" />
                  {name}
                  {a === 'tasks' && <Shortcut keys="⌘⇧⎋" className="ml-auto opacity-70" />}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading={tr('palette.commands')}>
              {projects.map((p) => (
                <CommandItem key={p.path} value={`nouvelle mission ${p.name}`} onSelect={run(() => desk?.startMission(p.path))} className="gap-2.5">
                  <ProjectSquare project={p.path} name={p.name} size={16} />
                  {tr('bureau.newMissionIn', { name: p.name })}
                </CommandItem>
              ))}
              <CommandItem value={tr('creation.open')} onSelect={run(onNewProject)} className="gap-2.5">
                <AppIcon app="setup" className="size-4 text-[var(--bureau-encre-douce)]" />
                {tr('creation.open')}
              </CommandItem>
              {SECRET.test(search) && (
                <CommandItem value="xp 2001 messenger windows easter egg" onSelect={run(switchSkin)} className="gap-2.5">
                  <AppIcon app="system" className="size-4 text-[var(--bureau-encre-douce)]" />
                  {skin === 'xp' ? tr('bureau.skin.back') : tr('bureau.skin.xp')}
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
