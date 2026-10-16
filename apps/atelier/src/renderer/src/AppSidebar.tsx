import { FolderGit2, House, ListTodo, MessagesSquare, Palette, Search, Settings, Wallet, Rocket } from '@/components/design/icons'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { t } from '../../shared/i18n'
import { JarvisMark } from '@/components/design/jarvisMark'
import { Shortcut } from '@/components/design/misc'
import { cn } from 'cn'

/**
 * « Les décisions » left the rail: the page was empty, a placeholder until
 * sessions came. A menu entry leading nowhere costs a click and some trust; it
 * will come back when it has something to show.
 */
export type Page = 'home' | 'chat' | 'tickets' | 'releases' | 'projects' | 'budget' | 'system'

/** Projects are configuration: they live in settings. This rail carries only
 *  the work. Neutral line icons, one per entry. */
const ITEMS: { id: Page; label: string; Icon: typeof ListTodo }[] = [
  { id: 'home', label: t('appSidebar.home'), Icon: House },
  { id: 'chat', label: t('appSidebar.chat'), Icon: MessagesSquare },
  { id: 'tickets', label: t('appSidebar.tickets'), Icon: ListTodo },
  { id: 'releases', label: t('appSidebar.releases'), Icon: Rocket },
  { id: 'projects', label: t('appSidebar.projects'), Icon: FolderGit2 },
  { id: 'budget', label: t('appSidebar.budget'), Icon: Wallet },
  // The design system, while Jarvis is being built (System.tsx): not in a built app, which reads its
  // files (file:) where the dev window is served (http:).
  ...(window.location.protocol.startsWith('http') ? [{ id: 'system' as const, label: t('appSidebar.system'), Icon: Palette }] : []),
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
  foot,
  update,
  children,
}: {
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
  /** at the rail's foot, above Réglages: the player, when the bar has no room for it */
  foot?: React.ReactNode
}): React.JSX.Element {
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
        <SidebarGroup className="px-2 py-2">
          <SidebarGroupContent>
            <SidebarMenu className="gap-px">
              {ITEMS.map(({ id, label, Icon }) => (
                <SidebarMenuItem key={id}>
                  {/* The current page has the active background, ticket open
                      or not: the reference navigation never changes look. The
                      ticket's views are in its dock, not here. */}
                  <SidebarMenuButton
                    isActive={id === page}
                    onClick={() => go(id)}
                    tooltip={ticketOpen && id === page ? t('appSidebar.closeTicket', { page: label }) : label}
                    className={MENU_BUTTON_CLASS}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {summaries[id] ? (
                    <SidebarMenuBadge className="top-1 h-5 gap-2 group-data-[collapsible=icon]:hidden">{summaries[id]}</SidebarMenuBadge>
                  ) : badges[id] ? (
                    <SidebarMenuBadge className="top-1 h-5 font-mono text-note font-normal text-muted-foreground">
                      {badges[id]}
                    </SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {children}
      </SidebarContent>

      <SidebarFooter className="px-2 py-2">
        {foot && <div className="px-1 pb-1 group-data-[collapsible=icon]:hidden">{foot}</div>}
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
