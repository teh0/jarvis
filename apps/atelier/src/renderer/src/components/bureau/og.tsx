/// <reference types="vite/client" />
import { cn } from 'cn'

/**
 * The bureau's icons (langage.md, « Le bureau », Theo, 2026-10-23: « des icônes OG's »): Fugue Icons by Yusuke
 * Kamiyamane, CC BY 3.0, at 2x (fugue-2x-icons) so they stay sharp on a Retina screen; licence and credit beside them
 * (assets/icons/fugue/LICENSE.md). Only the icons used are copied; a new one comes from the full set, same name.
 */
const FILES = import.meta.glob('../../assets/icons/fugue/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const byName = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').at(-1)!.replace(/\.png$/, ''), url]))

export type OgName =
  | 'ticket' | 'rocket' | 'notebook' | 'terminal' | 'pencil' | 'document--pencil' | 'folder' | 'folder-open' | 'folder--plus'
  | 'globe' | 'mobile-phone' | 'system-monitor' | 'gear' | 'palette' | 'building' | 'brain' | 'layers' | 'key' | 'plug'
  | 'bell' | 'paper-clip' | 'balloon' | 'balloons' | 'balloon--plus' | 'magnifier' | 'cross' | 'tick' | 'exclamation'
  | 'information' | 'clock-history' | 'user' | 'smiley' | 'applications-stack' | 'application-tile-horizontal' | 'desktop'
  | 'image' | 'documents-stack' | 'document-text' | 'lightning' | 'hourglass' | 'mail-send' | 'flag-green'
  | 'traffic-light' | 'chart' | 'dashboard' | 'light-bulb' | 'hammer-screwdriver' | 'arrow-circle-double'
  | 'application-blue' | 'counter' | 'script-text' | 'application-export' | 'home'
  | 'speaker-volume-control' | 'speaker-volume-control-mute' | 'sticky-note' | 'sticky-note--plus'
  | 'wand-magic' | 'tick-circle' | 'bin' | 'bin-full' | 'users' | 'cross-circle' | 'shield--exclamation'
  | 'control' | 'control-pause' | 'control-skip' | 'control-skip-180' | 'control-stop-square' | 'music'

/** Every icon the bureau carries, for the design system's page. */
export const OG_NAMES = Object.keys(byName).sort() as OgName[]

export function Og({ name, size = 16, className, title }: { name: OgName; size?: number; className?: string; title?: string }): React.JSX.Element {
  // Its size held by style: in a row that grows (a note on two lines), a flex parent would stretch it otherwise.
  return <img src={byName[name]} width={size} height={size} style={{ width: size, height: size }} alt={title ?? ''} title={title} draggable={false} className={cn('inline-block shrink-0 object-contain select-none', className)} />
}
