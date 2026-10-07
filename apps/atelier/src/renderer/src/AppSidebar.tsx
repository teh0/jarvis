import { FolderGit2, KanbanSquare, Settings, Sparkles, Unplug } from 'lucide-react'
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

export type Page = 'projects' | 'tickets' | 'decisions' | 'connexions'

const ITEMS: { id: Page; label: string; Icone: typeof FolderGit2 }[] = [
  { id: 'projects', label: 'Les projects', Icone: FolderGit2 },
  { id: 'tickets', label: 'Les tickets', Icone: KanbanSquare },
  { id: 'decisions', label: 'Les décisions', Icone: Sparkles },
  { id: 'connexions', label: 'Les connexions', Icone: Unplug },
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
              {ITEMS.map(({ id, label, Icone }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton isActive={id === page} onClick={() => go(id)}>
                    <Icone />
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
