import { Box, Brain, Check, ChevronsUpDown, Factory, FolderPlus, Frame, House, KeyRound, ListTodo, MessagesSquare, Palette, Search, Server, Settings, Rocket } from '@/components/design/icons'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { t } from '../../shared/i18n'
import { JarvisMark } from '@/components/design/jarvisMark'
import { Shortcut } from '@/components/design/misc'
import { cn } from 'cn'
import type { BoardSummary } from '../../shared/board'
import { BoardSummaryBadge } from '@/components/design/boardSummary'
import { RailPeek } from './Peek'
import { StillMotion } from '@/components/design/state'
import type { Project } from '../../shared/types'
import { ProjectIcon } from '@/components/design/projectIcon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

/**
 * « Les décisions » left the rail: the page was empty, a placeholder until
 * sessions came. A menu entry leading nowhere costs a click and some trust; it
 * will come back when it has something to show.
 */
export type Page =
  | 'home'
  | 'budget'
  | 'system'
  | 'chat'
  | 'tickets'
  | 'releases'
  | 'factory'
  | 'foundation'
  | 'memory'
  | 'figma'
  | 'secrets'
  | 'mcp'

type Item = { id: Page; label: string; Icon: typeof ListTodo }

/** Jarvis as a whole: the one page that looks across every project. */
const GLOBAL: Item[] = [
  { id: 'home', label: t('appSidebar.home'), Icon: House },
  // The design system, while Jarvis is being built (System.tsx): not in a built app, which reads its
  // files (file:) where the dev window is served (http:).
  ...(window.location.protocol.startsWith('http') ? [{ id: 'system' as const, label: t('appSidebar.system'), Icon: Palette }] : []),
]

/** The chosen project's work, then the project itself. The entries are the same for every
 *  project — only what they show changes: the rail stays the reference navigation. */
const WORK: Item[] = [
  { id: 'chat', label: t('appSidebar.chat'), Icon: MessagesSquare },
  { id: 'tickets', label: t('appSidebar.tickets'), Icon: ListTodo },
  { id: 'releases', label: t('appSidebar.releases'), Icon: Rocket },
  { id: 'factory', label: t('appSidebar.factory'), Icon: Factory },
]
const PROJECT: Item[] = [
  { id: 'foundation', label: t('appSidebar.foundation'), Icon: Box },
  { id: 'memory', label: t('appSidebar.memory'), Icon: Brain },
  { id: 'figma', label: t('appSidebar.figma'), Icon: Frame },
  { id: 'secrets', label: t('appSidebar.secrets'), Icon: KeyRound },
  { id: 'mcp', label: t('appSidebar.mcp'), Icon: Server },
]

// 36 px entries in 14 px type (Theo, 2026-10-16: 28 px was too small to aim at, all day long).
const MENU_BUTTON_CLASS = 'h-9 gap-2.5 px-2.5 text-[14px] [&>svg]:size-4 text-sidebar-foreground/90'

export default function AppSidebar({
  page,
  go,
  badges,
  summaries = {},
  onSettings,
  onSearch,
  ticketOpen,
  underBar = false,
  update,
  projects,
  project,
  onProject,
  onNewProject,
  boards = {},
  children,
}: {
  /** each project's board at a glance, by path: what there is to see in the others */
  boards?: Record<string, BoardSummary>
  projects: Project[]
  /** the project the rail is about */
  project: Project | null
  onProject: (path: string) => void
  /** create or import one: the project tunnel */
  onNewProject: () => void
  /** a newer Jarvis to install (« v1.1.0 disponible »), beside Réglages */
  update?: string
  /** under the pages: the discussions' history */
  children?: React.ReactNode
  page: Page
  go: (p: Page) => void
  badges: Partial<Record<Page, number>>
  /** beside an entry, in place of its count: the board at a glance (« Tickets ») */
  summaries?: Partial<Record<Page, React.ReactNode>>
  onSettings: () => void
  /** opens the palette (⌘K) */
  onSearch: () => void
  /** a ticket is open: clicking its page closes it */
  ticketOpen: boolean
  /** the window's bar lies over the rail's top (the rail runs up to the window's top) */
  underBar?: boolean
}): React.JSX.Element {
  // Another project waits on you: a square of amber on the closed switcher, the one state that calls you.
  const elsewhere = projects.some((p) => p.path !== project?.path && (boards[p.path]?.waitingOnYou ?? 0) > 0)
  const entry = ({ id, label, Icon }: Item): React.JSX.Element => (
    <SidebarMenuItem key={id}>
      {/* The current page has the active background, ticket open
          or not: the reference navigation never changes look. The
          ticket's views are in its dock, not here. */}
      {(() => {
        const button = (
          <SidebarMenuButton
            isActive={id === page}
            onClick={() => go(id)}
            tooltip={ticketOpen && id === page ? t('appSidebar.closeTicket', { page: label }) : label}
            className={MENU_BUTTON_CLASS}
          >
            <Icon />
            <span>{label}</span>
          </SidebarMenuButton>
        )
        // The board and the release under way, seen on hover without going there (Theo, 2026-10-21).
        const what = id === 'tickets' ? 'board' : id === 'releases' ? 'release' : null
        return what && project ? (
          <RailPeek what={what} project={project.path}>
            <div>{button}</div>
          </RailPeek>
        ) : (
          button
        )
      })()}
      {summaries[id] ? (
        <SidebarMenuBadge className="top-1 h-5 gap-2 group-data-[collapsible=icon]:hidden">
          <StillMotion.Provider value>{summaries[id]}</StillMotion.Provider>
        </SidebarMenuBadge>
      ) : badges[id] ? (
        <SidebarMenuBadge className="top-1 h-5 font-mono text-note font-normal text-muted-foreground">
          {badges[id]}
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  )
  return (
    /* "icon", not "offcanvas": collapsed, the rail keeps its icons. Hiding the
       whole navigation to save space makes you lose track of where you are —
       and you have to reopen it to move around. */
    <Sidebar collapsible="icon" className="border-r">
      {underBar && <div aria-hidden className="h-10 shrink-0" />}
      <SidebarContent>
        {/* Jarvis first, then the search, as entries of the rail (Theo, 2026-10-16, after Conductor). */}
        <SidebarGroup className="px-2 pt-1 pb-0">
          <SidebarMenu className="gap-px">
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => go('home')} tooltip={t('app.appName')} className={cn(MENU_BUTTON_CLASS, 'font-semibold text-sidebar-foreground')}>
                {/* Its weight sits low (two cells at the bottom): raised a pixel to look level with the word. */}
                <JarvisMark size={16} className="-translate-y-px" />
                <span>{t('app.appName')}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={onSearch} tooltip={t('app.searchHint')} className={MENU_BUTTON_CLASS}>
                <Search />
                <span>{t('appSidebar.search')}</span>
                <Shortcut keys="⌘K" className="ml-auto group-data-[collapsible=icon]:hidden" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        <SidebarGroup className="px-2 pt-px pb-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-px">{GLOBAL.map(entry)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {/* The project switcher heads everything that belongs to a project (Linear's workspace,
            Vercel's team): a menu with the icons, never a native select. */}
        <SidebarGroup className="border-t border-sidebar-border/60 px-2 pt-2 pb-0 mt-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton tooltip={project?.name ?? t('appSidebar.pickProject')} className={cn(MENU_BUTTON_CLASS, 'font-semibold text-sidebar-foreground')}>
                    {project ? <ProjectIcon project={project.path} name={project.name} size={16} /> : <FolderPlus />}
                    <span className="truncate">{project?.name ?? t('appSidebar.pickProject')}</span>
                    {elsewhere && <span className="ml-auto size-1.5 shrink-0 bg-etat-attention" aria-label={t('appSidebar.elsewhere')} title={t('appSidebar.elsewhere')} />}
                    <ChevronsUpDown className={cn('!size-3.5 text-muted-foreground', !elsewhere && 'ml-auto')} />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-[220px]">
                  {projects.map((p) => (
                    <DropdownMenuItem key={p.path} onSelect={() => onProject(p.path)} className="gap-2 text-ui">
                      <ProjectIcon project={p.path} name={p.name} size={16} />
                      <span className="flex-1 truncate">{p.name}</span>
                      <span className="flex items-center gap-2">
                        <BoardSummaryBadge s={boards[p.path] ?? null} small />
                      </span>
                      <Check className={cn('size-3.5', project?.path !== p.path && 'invisible')} />
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={onNewProject} className="gap-2 text-ui">
                    <FolderPlus className="size-4" />
                    {t('appSidebar.newProject')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        {project && (
          <>
            <SidebarGroup className="px-2 pt-1 pb-0">
              <SidebarGroupContent>
                <SidebarMenu className="gap-px">{WORK.map(entry)}</SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup className="px-2 pt-1 pb-0">
              <SidebarGroupLabel className="h-7 px-2 text-note">{t('appSidebar.projectGroup')}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-px">{PROJECT.map(entry)}</SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
        {children}
      </SidebarContent>

      <SidebarFooter className="px-2 py-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSettings} tooltip={t('appSidebar.settings')} className={MENU_BUTTON_CLASS}>
              <Settings />
              <span>{t('appSidebar.settings')}</span>
              {update && <span className="ml-auto truncate text-note text-muted-foreground">{update}</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
