import { AppIcon } from '@/components/shell/appIcon'
import { Chat, Draw, Home, LayoutDashboard, Rocket, type LucideIcon } from '@/components/ui/icons'
import type { Place } from '@/components/shell/place'

/**
 * Each page of a project by its icon, one mapping for every place that shows it — its entry in the sidebar, its page's
 * head, its tab in the bar (Theo, 2026-11-12: « beaucoup de mal à savoir rapidement le type d'onglet ») —: the overview
 * its dashboard, the missions and a mission the rocket, the discussions and a discussion the bubble, the design the pen.
 */
export const PAGE_ICON = {
  overview: LayoutDashboard,
  missions: Rocket,
  discussions: Chat,
  design: Draw,
} as const satisfies Record<string, LucideIcon>

/** A place's icon: its page's, a tool's or a screen's of Jarvis; a conversation's by what it is, a mission or a discussion. */
export function PlaceIcon({ place, mission, className }: { place: Place; /** the conversation on screen is a mission's */ mission: boolean; className?: string }): React.JSX.Element {
  if (place.kind === 'tool') return <AppIcon app={place.tool} className={className} />
  if (place.kind === 'app') return <AppIcon app={place.app} className={className} />
  const Icon: LucideIcon =
    place.kind === 'home'
      ? Home
      : place.kind === 'overview'
        ? PAGE_ICON.overview
        : place.kind === 'design'
          ? PAGE_ICON.design
          : (place.kind === 'list' && place.of === 'missions') || place.kind === 'sample' || (place.kind === 'channel' && mission)
            ? PAGE_ICON.missions
            : PAGE_ICON.discussions
  return <Icon className={className} aria-hidden />
}
