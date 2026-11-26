// The bar at the window's foot: you, one tab per thing opened, the tray — as an OS's taskbar.
import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { Pin, X } from '@/components/ui/icons'
import { PlaceIcon } from '@/components/shell/placeIcon'
import { Player } from '@/components/shell/player'
import { Twin } from '@/components/shell/rows'
import { ProjectSquare } from '@/components/project/projectSquare'
import { placeParts, placeTitle, samePlace, type Views } from '@/components/shell/placeView'
import { Pressable } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import type { Place } from '@/components/shell/place'
import { ordered, swept, type Sweep, type Tab } from '@/components/shell/tabs'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { StateDot } from '@/components/ui/state-dot'
import { AiGauge } from '@/components/shell/aiGauge'
import { SelectionPlate } from '@/components/ui/selection-plate'
import { planName, usePlan, type PlanReading } from '../../lib/plan'
import { SignMark, missionCount, placeSign } from '@/components/shell/signMark'
import { signWords } from '@/components/shell/sign'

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

/** You, at the bar's left as Discord, Linear or Slack put you: your face and its green dot; your name and your Claude plan in its title; a click opens the settings. */
function Me({ account, reading, onSettings }: { account: string | null; reading: PlanReading | null; onSettings: () => void }): React.JSX.Element {
  const name = account ?? t('shell.you')
  const plan = planName(reading?.plan ?? '')
  return (
    <Pressable onClick={onSettings} title={`${name} · ${plan ? t('shell.plan', { plan }) : t('shell.online')} · ${t('shell.settings')}  (⌘,)`} aria-label={t('shell.settings')} className="relative grid h-9 w-12 shrink-0 place-items-center rounded-control transition-colors duration-120 hover:bg-hover">
      <Avatar name={name} src={githubPicture(account)} size={26} />
      <StateDot state="success" size="md" className="absolute right-2.5 bottom-1 ring-2 ring-bg-column" />
    </Pressable>
  )
}

/**
 * The bar at the window's foot, as an OS's taskbar (Theo, 2026-11-06: « un système d'onglets comme sur les OS en bas »,
 * then « plus l'air d'une tab bar d'OS, comme Windows »): across the whole window; at its left you, the settings a click
 * away; then the tabs of the things opened (tabs.ts) — the pinned first, their icon alone; a click shows one, its × closes
 * it, a double click keeps the preview one (its name in italics), a right click pins it or closes the others, those to its right, all — the pinned stay —; the one on screen lit and
 * underlined — one ground and one line, sliding to the tab shown —, its conversation's sign in its icon's place (signMark.tsx) —; at its right, as a tray:
 * what plays, the AI's consumption, the time.
 */
export function Taskbar({
  tabs,
  place,
  v,
  waiting,
  shown,
  onShow,
  onClose,
  onKeep,
  onPin,
  onSweep,
  account,
  onSettings,
}: {
  tabs: Tab[]
  place: Place
  v: Views
  waiting: (p: Place) => boolean
  /** on screen, the main view or one beside it: it never blinks */
  shown: (p: Place) => boolean
  onShow: (p: Place) => void
  onClose: (p: Place) => void
  /** the preview tab kept */
  onKeep: (p: Place) => void
  onPin: (p: Place, pin: boolean) => void
  onSweep: (p: Place, how: Sweep) => void
  account: string | null
  onSettings: () => void
}): React.JSX.Element | null {
  const reading = usePlan()
  const list = ordered(tabs)
  const sweeps = (p: Place): Record<Sweep, boolean> => ({
    others: swept(tabs, p, 'others').length > 0,
    right: swept(tabs, p, 'right').length > 0,
    all: swept(tabs, p, 'all').length > 0,
  })
  // ⌘⇧← and ⌘⇧→ go to the tab before or after (Theo, 2026-11-06), from the last to the first and back; ⌘⇧[ and ⌘⇧] as
  // well, as a browser's tabs. In a field holding text the arrows keep their own job, selecting to the line's end.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.metaKey || !e.shiftKey || e.altKey || e.ctrlKey || list.length < 2) return
      const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
      const bracket = e.code === 'BracketLeft' || e.code === 'BracketRight'
      if (!arrow && !bracket) return
      const field = e.target as HTMLElement | null
      const typed = field && (field.isContentEditable ? !!field.textContent : 'value' in field && !!(field as HTMLInputElement).value)
      if (arrow && typed) return
      e.preventDefault()
      const step = e.key === 'ArrowLeft' || e.code === 'BracketLeft' ? -1 : 1
      const at = list.findIndex((x) => samePlace(x.place, place))
      onShow(list[at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length].place)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [list, place, onShow])
  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-t border-region bg-column px-1.5 select-none">
      <Me account={account} reading={reading} onSettings={onSettings} />
      <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border-subtle" />
      <nav aria-label={t('shell.tabs.label')} className="relative isolate flex h-full min-w-0 flex-1 items-center gap-px overflow-x-auto [scrollbar-width:none]">
        {/* The lit tab's ground and its underline, as Windows's taskbar marks the window on screen: one, sliding to the tab shown. */}
        <SelectionPlate>
          <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" />
        </SelectionPlate>
        {list.map((tab, i) => (
          <TabButton
            key={JSON.stringify(tab.place)}
            tab={tab}
            v={v}
            on={samePlace(tab.place, place)}
            // A thin rule before each tab but the first, none beside the lit one, as an OS's taskbar parts its buttons.
            rule={i > 0 && !samePlace(tab.place, place) && !samePlace(list[i - 1].place, place)}
            waiting={waiting(tab.place)}
            calls={!shown(tab.place) && waiting(tab.place)}
            unseen={!!tab.unseen && !shown(tab.place)}
            onShow={() => onShow(tab.place)}
            onClose={() => onClose(tab.place)}
            onKeep={() => onKeep(tab.place)}
            onPin={(pin) => onPin(tab.place, pin)}
            sweeps={sweeps(tab.place)}
            onSweep={(how) => onSweep(tab.place, how)}
          />
        ))}
      </nav>
      <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border-subtle" />
      <span className="flex shrink-0 items-center gap-1.5 pr-1.5">
        <Player />
        <AiGauge reading={reading} />
        <Clock />
      </span>
    </div>
  )
}

/**
 * One tab: what it is first — its page's icon, the same as its entry in the sidebar (Theo, 2026-11-12: « beaucoup de mal
 * à savoir rapidement le type d'onglet ») —, then its name, its project's square at its end; pinned, its icon alone.
 * Its conversation's sign takes the icon's place (Theo, 2026-11-23: « du mal à voir les conversations en cours de
 * réflexion ou qui viennent de rendre une réponse pas encore vue »): waiting on you the red dot on the icon, at work a
 * ring turning, a new answer the accent dot and the name in the strong ink, a mission its ring, its pause or its check;
 * a mission's tickets shipped after its name (« 3/5 »), giving way first; the state in words in its tooltip.
 */
function TabButton({
  tab: { place: p, kept, pinned },
  v,
  on,
  rule,
  waiting,
  calls,
  unseen,
  onShow,
  onClose,
  onKeep,
  onPin,
  sweeps,
  onSweep,
}: {
  tab: Tab
  v: Views
  on: boolean
  rule: boolean
  waiting: boolean
  /** waiting on you while you are elsewhere: it blinks (Theo, 2026-11-09: « fais clignoter l'onglet ») */
  calls: boolean
  /** its conversation answered while you were elsewhere (tabs.ts, `marked`) */
  unseen: boolean
  onShow: () => void
  onClose: () => void
  onKeep: () => void
  onPin: (pin: boolean) => void
  /** which sweeps would close something: the others are greyed out */
  sweeps: Record<Sweep, boolean>
  onSweep: (how: Sweep) => void
}): React.JSX.Element {
  // What it shows: a project's page by the page and its project, a conversation by its title.
  const parts = placeParts(p, v)
  const label = placeTitle(p, v)
  const twin = p.kind === 'channel' ? v.talks.find((d) => d.session === p.session)?.twin : ''
  const square = 'project' in p ? v.projects.find((x) => x.path === p.project) : undefined
  const { sign, mission } = placeSign(p, v, { waiting, unseen })
  const count = missionCount(mission)
  const title = [label, twin, p.kind === 'channel' && square?.name, signWords(sign), !kept && t('shell.tabs.preview')].filter(Boolean).join(' · ')
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div className={cn('group/tab relative flex h-9', pinned ? 'w-10 shrink-0' : 'min-w-20 max-w-48 flex-1 basis-0')}>
          {rule && <span aria-hidden className="pointer-events-none absolute top-1/2 -left-px h-5 w-px -translate-y-1/2 bg-border-normal" />}
          <Pressable
            onClick={onShow}
            onDoubleClick={onKeep}
            title={title}
            aria-label={pinned ? label : undefined}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'flex h-full w-full min-w-0 items-center gap-2 rounded-control text-left text-sm transition-colors duration-120',
              pinned ? 'justify-center' : 'pr-2 pl-2.5',
              on ? 'bg-selected text-strong' : sign.kind === 'unseen' ? 'text-strong hover:bg-hover' : 'text-subtle hover:bg-hover hover:text-default',
              calls && 'anim-tab-calls text-default',
            )}
          >
            <span className={cn('relative shrink-0', on ? 'text-default' : 'text-muted')}>
              {sign.kind === 'waiting' || sign.kind === 'none' ? <PlaceIcon place={p} mission={isMission(p, v)} className="size-4" /> : <SignMark sign={sign} />}
              {sign.kind === 'waiting' && <span className="absolute -top-1 -left-1 size-2 rounded-full bg-danger ring-2 ring-bg-column" aria-label={t('shell.tabs.waiting')} />}
            </span>
            {!pinned && (
              <>
                {/* The page or the conversation first, in the tab's ink — in italics while it is the preview —; a page's
                    project after it in the soft ink, the first to give way when the bar is full. */}
                <span className={cn('flex h-5 min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 overflow-hidden', !kept && 'italic')}>
                  <span className="min-w-0 truncate">
                    {parts.what}
                    <Twin of={twin} />
                  </span>
                  {/* Its basis nothing: it only takes the room the page's name leaves, and goes to the hidden second line
                      when that room is too small for a few letters. A mission's count the same way. */}
                  {parts.project && <span className="min-w-12 flex-1 basis-0 truncate text-xs text-muted">{parts.project}</span>}
                  {count && <span className="shrink-0 text-xs text-muted tabular-nums">{count}</span>}
                </span>
                {/* Under the pointer its × takes the square's place: the tab keeps its width for its name. */}
                <span className="grid size-5 shrink-0 place-items-center group-hover/tab:invisible group-has-focus-visible/tab:invisible">
                  {square && <ProjectSquare project={square.path} name={square.name} size={14} radius="3px" />}
                </span>
              </>
            )}
          </Pressable>
          {!pinned && (
            <Button
              variant="quiet"
              size="icon-xs"
              onClick={onClose}
              title={t('shell.tabs.close')}
              aria-label={t('shell.tabs.close')}
              className="absolute top-1/2 right-1.5 -translate-y-1/2 opacity-0 group-hover/tab:opacity-100 focus-visible:opacity-100"
            >
              <X />
            </Button>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => onPin(!pinned)}>
          <Pin />
          {pinned ? t('shell.tabs.unpin') : t('shell.tabs.pin')}
        </ContextMenuItem>
        {!kept && <ContextMenuItem onSelect={onKeep}>{t('shell.tabs.keep')}</ContextMenuItem>}
        <ContextMenuItem onSelect={onClose}>
          <X />
          {t('shell.tabs.close')}
        </ContextMenuItem>
        <ContextMenuItem disabled={!sweeps.others} onSelect={() => onSweep('others')}>{t('shell.tabs.closeOthers')}</ContextMenuItem>
        <ContextMenuItem disabled={!sweeps.right} onSelect={() => onSweep('right')}>{t('shell.tabs.closeRight')}</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem disabled={!sweeps.all} onSelect={() => onSweep('all')}>{t('shell.tabs.closeAll')}</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
