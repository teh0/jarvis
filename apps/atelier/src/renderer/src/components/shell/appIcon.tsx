import { Activity, Brain, ChartBar, FileText, Globe, Grid, ImageIcon, KeyRound, Palette, Plus, RotateCw, Server, Settings, Smartphone, Tag, Trash2, type LucideIcon } from '@/components/design/icons'
import type { AppId } from '@/lib/navigation'

/** What a screen shows before its name when it belongs to no project: a Carbon icon per screen of Jarvis, a globe for a web page, a tag for a ticket, a palette for the skin. */
export type AppIconId = AppId | 'browser' | 'ticket' | 'system'

const ICONS: Record<AppIconId, LucideIcon> = {
  settings: Settings,
  system: Palette,
  tasks: Activity,
  foundation: FileText,
  memory: Brain,
  figma: ImageIcon,
  secrets: KeyRound,
  mcp: Server,
  device: Smartphone,
  setup: Plus,
  revise: RotateCw,
  trash: Trash2,
  consumption: ChartBar,
  kit: Grid,
  browser: Globe,
  ticket: Tag,
}

/** The same icon in the bar's tab, in the « Jarvis » menu, in a window's title: one per screen (langage.md, « Uniformiser »). */
export function AppIcon({ app, className }: { app: AppIconId; className?: string }): React.JSX.Element {
  const Icon = ICONS[app]
  return <Icon className={className} aria-hidden />
}
