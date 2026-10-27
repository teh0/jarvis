import { useEffect, useState } from 'react'
import type { HomeData } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t as tr } from '../../shared/i18n'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Shortcut } from '@/components/ui/kbd'
import { Rocket } from '@/components/design/icons'
import { navigation, type AppId } from '@/lib/navigation'
import { AppIcon, type AppIconId } from '@/components/bureau/appIcon'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { toastSkin } from '@/components/bureau/toast'
import { useSkin } from '@/components/theme'
import { StateDot } from '@/components/ui/state-dot'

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

/** A result's kind, a word in grey at the end of its row. */
function Kind({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="ml-auto shrink-0 pl-4 text-small font-normal text-faint">{children}</span>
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
  const desk = navigation.current
  const app = (a: AppId): void => desk?.openApp(a)
  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const apps: [AppIconId, AppId | 'browser', string][] = [
    ['browser', 'browser', tr('bureau.app.browser')],
    ['device', 'device', tr('bureau.app.device')],
    ['tasks', 'tasks', tr('bureau.app.tasks')],
    ['settings', 'settings', tr('bureau.app.settings')],
  ]
  return (
    // Dialog + Command rather than CommandDialog: the latter forces 48 px rows
    // through descendant selectors that no class can undo.
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="top-[14%] translate-y-0 gap-0 overflow-hidden rounded-lg p-0 sm:max-w-[560px]">
        <DialogTitle className="sr-only">{tr('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{tr('palette.description')}</DialogDescription>
        <Command className="bg-surface-high">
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
                    <StateDot state={m.state === 'asks' ? 'attention' : m.state === 'working' || m.status === 'running' ? 'active' : 'neutral'} className="mx-[5px]" />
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
              {import.meta.env.DEV && (
                <CommandItem value={`kit ${tr('bureau.app.kit')}`} onSelect={run(() => app('kit'))}>
                  <AppIcon app="kit" />
                  <span className="min-w-0 flex-1 truncate">{tr('bureau.app.kit')}</span>
                  <Kind>{tr('palette.kind.app')}</Kind>
                </CommandItem>
              )}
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
          <div className="flex h-9 shrink-0 items-center gap-4 border-t border-subtle bg-base-lowest px-4 text-small text-muted">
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
