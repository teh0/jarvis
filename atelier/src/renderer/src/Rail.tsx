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

export type Page = 'projets' | 'tickets' | 'decisions' | 'connexions'

const ENTREES: { id: Page; libelle: string; Icone: typeof FolderGit2 }[] = [
  { id: 'projets', libelle: 'Les projets', Icone: FolderGit2 },
  { id: 'tickets', libelle: 'Les tickets', Icone: KanbanSquare },
  { id: 'decisions', libelle: 'Les décisions', Icone: Sparkles },
  { id: 'connexions', libelle: 'Les connexions', Icone: Unplug },
]

export default function Rail({
  page,
  aller,
  alertes,
  ouvrirReglages,
}: {
  page: Page
  aller: (p: Page) => void
  alertes: Partial<Record<Page, number>>
  ouvrirReglages: () => void
}): React.JSX.Element {
  return (
    <Sidebar collapsible="none" className="border-r">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {ENTREES.map(({ id, libelle, Icone }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton isActive={id === page} onClick={() => aller(id)}>
                    <Icone />
                    <span>{libelle}</span>
                  </SidebarMenuButton>
                  {alertes[id] ? <SidebarMenuBadge>{alertes[id]}</SidebarMenuBadge> : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={ouvrirReglages}>
              <Settings />
              <span>Réglages</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
