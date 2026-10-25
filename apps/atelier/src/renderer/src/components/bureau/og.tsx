import { cn } from 'cn'
import {
  Application, Apps, Attachment, Building, Catalog, ChartLine, Chat, Checkmark, CheckmarkOutline, Close, CloseOutline,
  ColorPalette, Dashboard, Document, Earth, Edit, FaceSatisfied, Flag, Folder, FolderAdd, FolderOpen, Home, Hourglass,
  Idea, Image, Information, Launch, Layers, Lightning, MachineLearningModel, MagicWand, Mobile, Music, Notebook,
  Notification, Password, Pause, Play, Plug, Renew, Rocket, Screen, Script, Search, Security, Send, Settings, SkipBack,
  SkipForward, StopFilledAlt, Terminal, Ticket, Time, Tools, TrashCan, User, UserMultiple, VolumeMute, VolumeUp,
  WarningAlt, Workspace,
} from '@carbon/icons-react'
import type { ComponentType } from 'react'

/**
 * The desktop's icons, by the names its screens learnt during the XP desktop (2026-10-23 → 25): one set for the whole
 * app, IBM's Carbon, as everywhere else (components/design/icons.tsx) — monochrome, in the text's colour, straight
 * technical shapes (Theo, 2026-10-25: « l'unicité des composants… un mélange foireux »). The Fugue bitmaps of the XP
 * desktop are gone. A screen written now imports from design/icons; this stays for the names already in use.
 */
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ICONS: Record<OgName, ComponentType<any>> = {
  ticket: Ticket, rocket: Rocket, notebook: Notebook, terminal: Terminal, pencil: Edit, 'document--pencil': Edit,
  folder: Folder, 'folder-open': FolderOpen, 'folder--plus': FolderAdd, globe: Earth, 'mobile-phone': Mobile,
  'system-monitor': Screen, gear: Settings, palette: ColorPalette, building: Building, brain: MachineLearningModel,
  layers: Layers, key: Password, plug: Plug, bell: Notification, 'paper-clip': Attachment, balloon: Chat, balloons: Chat,
  'balloon--plus': Chat, magnifier: Search, cross: Close, tick: Checkmark, exclamation: WarningAlt, information: Information,
  'clock-history': Time, user: User, smiley: FaceSatisfied, 'applications-stack': Apps, 'application-tile-horizontal': Workspace,
  desktop: Screen, image: Image, 'documents-stack': Catalog, 'document-text': Document, lightning: Lightning,
  hourglass: Hourglass, 'mail-send': Send, 'flag-green': Flag, 'traffic-light': Play, chart: ChartLine, dashboard: Dashboard,
  'light-bulb': Idea, 'hammer-screwdriver': Tools, 'arrow-circle-double': Renew, 'application-blue': Application,
  counter: Dashboard, 'script-text': Script, 'application-export': Launch, home: Home, 'speaker-volume-control': VolumeUp,
  'speaker-volume-control-mute': VolumeMute, 'sticky-note': Notebook, 'sticky-note--plus': Notebook, 'wand-magic': MagicWand,
  'tick-circle': CheckmarkOutline, bin: TrashCan, 'bin-full': TrashCan, users: UserMultiple, 'cross-circle': CloseOutline,
  'shield--exclamation': Security, control: Play, 'control-pause': Pause, 'control-skip': SkipForward,
  'control-skip-180': SkipBack, 'control-stop-square': StopFilledAlt, music: Music,
}

/** Every name the desktop still uses, for the design system's page. */
export const OG_NAMES = Object.keys(ICONS).sort() as OgName[]

export function Og({ name, size = 16, className, title }: { name: OgName; size?: number; className?: string; title?: string }): React.JSX.Element {
  const Icon = ICONS[name]
  return <Icon size={size} aria-hidden={title ? undefined : true} aria-label={title} className={cn('inline-block shrink-0 select-none', className)} />
}
