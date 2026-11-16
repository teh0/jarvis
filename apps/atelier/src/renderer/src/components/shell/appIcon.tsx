import { Activity, Brain, Catalog, ChartBar, Code, FileText, GitBranch, Globe, Grid, ImageIcon, KeyRound, Palette, Plus, RotateCw, Server, Settings, Smartphone, Tag, type LucideIcon } from '@/components/ui/icons'
import type { AppId } from '@/lib/navigation'

/** What a screen shows before its name when it belongs to no project: a Carbon icon per screen of Jarvis, a globe for a web page, a tag for a ticket, a palette for the skin. */
export type AppIconId = AppId | 'browser' | 'ticket' | 'system' | 'source'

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
  consumption: ChartBar,
  kit: Grid,
  git: GitBranch,
  catalogue: Catalog,
  browser: Globe,
  ticket: Tag,
  source: Code,
}

/** The same icon in the bar's tab, in the 'Jarvis' menu, in a window's title: one per screen (langage.md, 'Make it uniform'). */
export function AppIcon({ app, className }: { app: AppIconId; className?: string }): React.JSX.Element {
  const Icon = ICONS[app]
  return <Icon className={className} aria-hidden />
}
