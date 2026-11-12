// The bar at the window's foot: Jarvis's mark, one tab per view opened, the tray — as an OS's taskbar.
import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { X } from '@/components/ui/icons'
import { PlaceIcon } from '@/components/shell/placeIcon'
import { Player } from '@/components/shell/player'
import { Twin } from '@/components/shell/rows'
import { ProjectSquare } from '@/components/project/projectSquare'
import { placeParts, placeTitle, samePlace, type Views } from '@/components/shell/placeView'
import { Pressable } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import { TABS, keep, read, settled, type Place } from '@/components/shell/place'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { StateDot } from '@/components/ui/state-dot'
import { AiGauge } from '@/components/shell/aiGauge'
import { planName, usePlan } from '../../lib/plan'

/**
 * The views opened, remembered across launches; Home has none. A fresh discussion's tab becomes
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
      if (p.kind === 'home') return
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

/** Whether a conversation is a mission's: its project's missions when read, else Home's, every project's. */
const isMission = (p: Place, v: Views): boolean =>
  p.kind === 'channel' && ((v.missionsOf(p.project) ?? []).some((m) => m.session === p.session) || !!v.home?.missions.some((m) => m.session === p.session))

/** The time, as an OS's tray says it: hours and minutes, read again each half minute. */
function Clock(): React.JSX.Element {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return <time className="px-1.5 text-xs text-default tabular-nums">{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
}

/** You, at the tray's end: your face, its green dot; your name and your Claude plan in its title; a click opens the settings. */
function Me({ account, onSettings }: { account: string | null; onSettings: () => void }): React.JSX.Element {
  const reading = usePlan()
  const name = account ?? t('shell.you')
  const plan = planName(reading?.plan ?? '')
  return (
    <>
      <AiGauge reading={reading} />
      <Clock />
      <Pressable onClick={onSettings} title={`${name} · ${plan ? t('shell.plan', { plan }) : t('shell.online')} · ${t('shell.settings')}  (⌘,)`} aria-label={t('shell.settings')} className="relative grid size-9 place-items-center rounded-control transition-colors duration-120 hover:bg-hover">
        <Avatar name={name} src={githubPicture(account)} size={22} />
        <StateDot state="success" size="md" className="absolute right-1.5 bottom-1.5 ring-2 ring-bg-column" />
      </Pressable>
    </>
  )
}

/**
 * The bar at the window's foot, as an OS's taskbar (Theo, 2026-11-06: « un système d'onglets comme sur les OS en bas »,
 * then « plus l'air d'une tab bar d'OS, comme Windows »): across the whole window; at its left Jarvis's mark, as a start
 * button, Home; then one tab per view opened — a click shows it, its × closes it, the one on screen lit and underlined, a red
 * dot when its conversation waits on you, blinking while you are elsewhere —; at its right, as a tray: what plays, the AI's consumption, the time, you.
 */
export function Taskbar({
  tabs,
  place,
  v,
  waiting,
  shown,
  onShow,
  onClose,
  account,
  onSettings,
}: {
  tabs: Place[]
  place: Place
  v: Views
  waiting: (p: Place) => boolean
  /** on screen, the main view or one beside it: it never blinks */
  shown: (p: Place) => boolean
  onShow: (p: Place) => void
  onClose: (p: Place) => void
  account: string | null
  onSettings: () => void
}): React.JSX.Element | null {
  // ⌘⇧← and ⌘⇧→ go to the tab before or after (Theo, 2026-11-06), from the last to the first and back; ⌘⇧[ and ⌘⇧] as
  // well, as a browser's tabs. In a field holding text the arrows keep their own job, selecting to the line's end.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.metaKey || !e.shiftKey || e.altKey || e.ctrlKey || tabs.length < 2) return
      const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
      const bracket = e.code === 'BracketLeft' || e.code === 'BracketRight'
      if (!arrow && !bracket) return
      const field = e.target as HTMLElement | null
      const typed = field && (field.isContentEditable ? !!field.textContent : 'value' in field && !!(field as HTMLInputElement).value)
      if (arrow && typed) return
      e.preventDefault()
      const step = e.key === 'ArrowLeft' || e.code === 'BracketLeft' ? -1 : 1
      const at = tabs.findIndex((x) => samePlace(x, place))
      onShow(tabs[at < 0 ? (step > 0 ? 0 : tabs.length - 1) : (at + step + tabs.length) % tabs.length])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tabs, place, onShow])
  const home = place.kind === 'home'
  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-t border-region bg-column px-1.5 select-none">
      <Pressable
        onClick={() => onShow({ kind: 'home' })}
        title={t('shell.home')}
        aria-label={t('shell.home')}
        aria-current={home ? 'page' : undefined}
        className={cn('grid h-9 w-12 shrink-0 place-items-center rounded-control transition-colors duration-120', home ? 'bg-selected' : 'hover:bg-hover')}
      >
        <JarvisMark size={28} />
      </Pressable>
      <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border-subtle" />
      <nav aria-label={t('shell.tabs.label')} className="flex h-full min-w-0 flex-1 items-center gap-px overflow-x-auto [scrollbar-width:none]">
        {tabs.map((p, i) => {
          const on = samePlace(p, place)
          // A thin rule before each tab but the first, none beside the lit one, as an OS's taskbar parts its buttons.
          const rule = i > 0 && !on && !samePlace(tabs[i - 1], place)
          // What it shows: a project's page by the page and its project, a conversation by its title.
          const parts = placeParts(p, v)
          const label = placeTitle(p, v)
          const twin = p.kind === 'channel' ? v.talks.find((d) => d.session === p.session)?.twin : ''
          const square = 'project' in p ? v.projects.find((x) => x.path === p.project) : undefined
          const title = [label, twin, p.kind === 'channel' && square?.name].filter(Boolean).join(' · ')
          return (
            <div key={JSON.stringify(p)} className="group/tab relative flex h-9 min-w-20 max-w-48 flex-1 basis-0">
              {rule && <span aria-hidden className="pointer-events-none absolute top-1/2 -left-px h-5 w-px -translate-y-1/2 bg-border-normal" />}
              <Pressable
                onClick={() => onShow(p)}
                title={title}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'flex h-full w-full min-w-0 items-center gap-2 rounded-control pr-2 pl-2.5 text-left text-sm transition-colors duration-120',
                  on ? 'bg-selected text-strong' : 'text-subtle hover:bg-hover hover:text-default',
                  // Waiting on you while you are elsewhere: it blinks (Theo, 2026-11-09: « fais clignoter l'onglet »).
                  !shown(p) && waiting(p) && 'anim-tab-calls text-default',
                )}
              >
                {/* What it is first, at the tab's head (Theo, 2026-11-12: « beaucoup de mal à savoir rapidement le type
                    d'onglet »): its page's icon, the same as its entry in the sidebar; its project's square after its name. */}
                <span className={cn('relative shrink-0', on ? 'text-default' : 'text-muted')}>
                  <PlaceIcon place={p} mission={isMission(p, v)} className="size-4" />
                  {waiting(p) && <span className="absolute -top-1 -left-1 size-2 rounded-full bg-danger ring-2 ring-bg-column" aria-label={t('shell.tabs.waiting')} />}
                </span>
                {/* The page or the conversation first, in the tab's ink; a page's project after it in the soft ink, the first
                    to give way when the bar is full — its square says it all the same. */}
                <span className="flex h-5 min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 overflow-hidden">
                  <span className="min-w-0 truncate">
                    {parts.what}
                    <Twin of={twin} />
                  </span>
                  {/* Its basis nothing: it only takes the room the page's name leaves, and goes to the hidden second line
                      when that room is too small for a few letters. */}
                  {parts.project && <span className="min-w-12 flex-1 basis-0 truncate text-xs text-muted">{parts.project}</span>}
                </span>
                {/* Under the pointer its × takes the square's place: the tab keeps its width for its name. */}
                {square ? (
                  <span className="grid size-5 shrink-0 place-items-center group-hover/tab:invisible group-has-focus-visible/tab:invisible">
                    <ProjectSquare project={square.path} name={square.name} size={14} radius="3px" />
                  </span>
                ) : (
                  <span className="size-5 shrink-0" />
                )}
              </Pressable>
              {/* The window on screen underlined, as Windows's taskbar marks it. */}
              {on && <span aria-hidden className="pointer-events-none absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" />}
              <Button
                variant="quiet"
                size="icon-xs"
                onClick={() => onClose(p)}
                title={t('shell.tabs.close')}
                aria-label={t('shell.tabs.close')}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 opacity-0 group-hover/tab:opacity-100 focus-visible:opacity-100"
              >
                <X />
              </Button>
            </div>
          )
        })}
      </nav>
      <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border-subtle" />
      <span className="flex shrink-0 items-center gap-1.5">
        <Player />
        <Me account={account} onSettings={onSettings} />
      </span>
    </div>
  )
}
