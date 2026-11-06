// The bar at the bottom of the main area: one tab per view opened, as an OS's taskbar.
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { Chat, Draw, LayoutDashboard, Rocket, X, type LucideIcon } from '@/components/ui/icons'
import { AppIcon } from '@/components/shell/appIcon'
import { SidebarPlayer } from '@/components/shell/player'
import { placeTitle, samePlace, type Views } from '@/components/shell/placeView'
import { Pressable } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import { TABS, keep, read, settled, type Place } from '@/components/shell/place'

/**
 * The views opened, remembered across launches; Home and Jarvis's own screens have none. A fresh discussion's tab becomes
 * its conversation's once it starts.
 */
export function useTabs(): { list: Place[]; opened: (was: Place, p: Place) => void; close: (p: Place) => Place } {
  const [list, setList] = useState<Place[]>(() => read<Place[]>(TABS, []).map(settled))
  const save = (f: (l: Place[]) => Place[]): void =>
    setList((l) => {
      const next = f(l)
      if (next !== l) keep(TABS, next.map(settled))
      return next
    })
  return {
    list,
    opened: (was, p) => {
      if (p.kind === 'home' || p.kind === 'app') return
      save((l) => {
        if (l.some((x) => samePlace(x, p))) return l
        const i = was.kind === 'new' && p.kind === 'channel' ? l.findIndex((x) => samePlace(x, was)) : -1
        return i >= 0 ? l.map((x, j) => (j === i ? p : x)) : [...l, p]
      })
    },
    // Closed: what shows instead if it was on screen — its neighbour, Home after the last.
    close: (p) => {
      const i = list.findIndex((x) => samePlace(x, p))
      const next = list.filter((_, j) => j !== i)
      save(() => next)
      return next[Math.min(i, next.length - 1)] ?? { kind: 'home' }
    },
  }
}

/** A view's icon on its tab: the page it is, a conversation's bubble, a mission's rocket. */
function TabIcon({ place, v }: { place: Place; v: Views }): React.JSX.Element {
  if (place.kind === 'tool') return <AppIcon app={place.tool} className="size-4 shrink-0" />
  const mission = place.kind === 'channel' && (v.missionsOf(place.project) ?? []).some((m) => m.session === place.session)
  const Icon: LucideIcon =
    place.kind === 'overview' ? LayoutDashboard : place.kind === 'design' ? Draw : (place.kind === 'list' && place.of === 'missions') || mission ? Rocket : Chat
  return <Icon className="size-4 shrink-0" />
}

/**
 * The views opened, one tab each, at the bottom of the main area (Theo, 2026-11-06: « un système d'onglets comme sur
 * les OS en bas […] on garde toujours un seul écran affiché mais on peut facilement changer de fenêtre »): a click
 * shows it, its × closes it; the one on screen lit; a red dot when its conversation waits on you. What plays at its right.
 */
export function Taskbar({
  tabs,
  place,
  v,
  waiting,
  onShow,
  onClose,
}: {
  tabs: Place[]
  place: Place
  v: Views
  waiting: (p: Place) => boolean
  onShow: (p: Place) => void
  onClose: (p: Place) => void
}): React.JSX.Element | null {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 pr-2 pb-2">
    <nav aria-label={t('shell.tabs.label')} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1">
      {tabs.map((p) => {
        const on = samePlace(p, place)
        const title = placeTitle(p, v)
        // A conversation by its name; a project's page by its project, its icon saying which page.
        const [name, project] = title.split(' · ')
        const label = p.kind === 'channel' || p.kind === 'new' || !project ? name : project
        return (
          <div key={JSON.stringify(p)} className="group/tab relative flex min-w-24 max-w-60 flex-1 basis-0">
            <Pressable
              onClick={() => onShow(p)}
              title={title}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'flex h-8 w-full min-w-0 items-center gap-2 rounded-control border pr-7 pl-2.5 text-left text-sm transition-colors duration-120',
                on ? 'border-region bg-pane text-strong' : 'border-transparent text-subtle hover:bg-hover/60 hover:text-default',
              )}
            >
              <span className={cn('relative', on ? 'text-default' : 'text-muted')}>
                <TabIcon place={p} v={v} />
                {waiting(p) && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-danger ring-2 ring-bg-column" aria-label={t('shell.tabs.waiting')} />}
              </span>
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </Pressable>
            <Button
              variant="quiet"
              size="icon-xs"
              onClick={() => onClose(p)}
              title={t('shell.tabs.close')}
              aria-label={t('shell.tabs.close')}
              className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-hover/tab:opacity-100 focus-visible:opacity-100"
            >
              <X />
            </Button>
          </div>
        )
      })}
    </nav>
    {/* What plays, at the bar's right end (Theo, 2026-11-06: « caler l'extension Spotify tout à droite du footer »). */}
    <SidebarPlayer className="w-72 shrink-0" />
    </div>
  )
}
