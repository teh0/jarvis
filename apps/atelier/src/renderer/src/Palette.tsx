import { useEffect, useState } from 'react'
import type { HomeData } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t as tr } from '../../shared/i18n'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Shortcut } from '@/components/design/misc'
import { Rocket } from '@/components/design/icons'
import { desktopSurface, type AppId } from '@/components/bureau/windows'
import { AppIcon, type AppIconId } from '@/components/bureau/appIcon'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { toastSkin } from '@/components/bureau/toast'
import { useSkin } from '@/components/theme'
import { Dot } from './ChatThread'

/**
 * The search, ⌘K (langage.md, « Raccourcis »; menu.tsx for the look): a 560 px panel, a 44 px search field at its head
 * with the Search glyph and « Tape pour chercher… », under it what matches in rows of 36 px — the projects with their
 * square, the missions under way with their dot, the applications with their Carbon icon, the commands —, each with
 * its kind in mono grey at the right; the row that is lit sits on the lifted surface, Enter opens it. At the foot, a
 * bar of key hints: ↩ ouvrir · ↑↓ naviguer · ⌘K fermer.
 *
 * The XP easter egg lives here and nowhere else (029, « Ce qui reste »): typing « xp », « 2001 » or « messenger »
 * reveals one command — « Peau Windows XP (easter egg) », or « Revenir au bureau de Jarvis » once XP is on —; it is
 * not in the list otherwise, and the settings only show XP while it is on.
 */
const SECRET = /xp|2001|messenger/i

/** A result's kind, in mono grey at the end of its row. */
function Kind({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="ml-auto shrink-0 pl-4 font-mono text-note font-normal text-[var(--bureau-encre-pale)]">{children}</span>
}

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
      <DialogContent showCloseButton={false} className="sans-tete top-[14%] translate-y-0 gap-0 overflow-hidden rounded-[var(--bureau-r-menu)] p-0 font-[family-name:var(--bureau-ui)] sm:max-w-[560px]">
        <DialogTitle className="sr-only">{tr('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{tr('palette.description')}</DialogDescription>
        <Command className="bg-[var(--bureau-fenetre)]">
          <CommandInput value={search} onValueChange={setSearch} placeholder={tr('palette.placeholder')} autoFocus />
          <CommandList className="max-h-[400px] p-2">
            <CommandEmpty>{tr('palette.noResults')}</CommandEmpty>
            {projects.length > 0 && (
              <CommandGroup heading={tr('bureau.projects')}>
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
              <CommandGroup heading={tr('bureau.gadget')}>
                {missions.map((m) => (
                  <CommandItem key={m.id} value={`mission ${m.title} ${m.projectName}`} onSelect={run(() => desk?.openMission(m.project, m.session))}>
                    <Dot state={m.state === 'asks' ? 'attention' : m.state === 'working' || m.status === 'running' ? 'active' : 'neutral'} className="mx-[5px]" />
                    <span className="min-w-0 flex-1 truncate">{m.title || tr('bureau.discussion')}</span>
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
                <CommandItem key={p.path} value={`nouvelle mission ${p.name}`} onSelect={run(() => desk?.startMission(p.path))}>
                  <Rocket />
                  <span className="min-w-0 flex-1 truncate">{tr('bureau.newMissionIn', { name: p.name })}</span>
                  <Kind>{tr('palette.kind.command')}</Kind>
                </CommandItem>
              ))}
              <CommandItem value={tr('creation.open')} onSelect={run(onNewProject)}>
                <AppIcon app="setup" />
                <span className="min-w-0 flex-1 truncate">{tr('creation.open')}</span>
                <Kind>{tr('palette.kind.command')}</Kind>
              </CommandItem>
              {SECRET.test(search) && (
                <CommandItem value="xp 2001 messenger windows easter egg" onSelect={run(switchSkin)}>
                  <AppIcon app="system" />
                  <span className="min-w-0 flex-1 truncate">{skin === 'xp' ? tr('bureau.skin.back') : tr('bureau.skin.xp')}</span>
                  <Kind>{tr('palette.kind.command')}</Kind>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
          {/* The foot: what the keyboard does here, on caps. */}
          <div className="flex h-9 shrink-0 items-center gap-4 border-t border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 text-note text-[var(--bureau-encre-douce)]">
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
