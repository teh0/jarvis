import { KanbanSquare, Settings, Sparkles, Unplug } from 'lucide-react'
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

export type Page = 'tickets' | 'decisions' | 'connexions'

/** Les projets sont de la configuration : ils vivent dans les réglages. Ce rail
 *  ne porte que le travail. */
const ITEMS: { id: Page; label: string; Icon: typeof KanbanSquare }[] = [
  { id: 'tickets', label: 'Les tickets', Icon: KanbanSquare },
  { id: 'decisions', label: 'Les décisions', Icon: Sparkles },
  { id: 'connexions', label: 'Les connexions', Icon: Unplug },
]

export default function AppSidebar({
  page,
  go,
  badges,
  onSettings,
}: {
  page: Page
  go: (p: Page) => void
  badges: Partial<Record<Page, number>>
  onSettings: () => void
}): React.JSX.Element {
  return (
    <Sidebar collapsible="none" className="border-r">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {ITEMS.map(({ id, label, Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton isActive={id === page} onClick={() => go(id)}>
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {badges[id] ? <SidebarMenuBadge>{badges[id]}</SidebarMenuBadge> : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSettings}>
              <Settings />
              <span>Réglages</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
