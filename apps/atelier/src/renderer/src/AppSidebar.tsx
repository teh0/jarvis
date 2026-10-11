import { Cable, ListTodo, Settings } from 'lucide-react'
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

/**
 * « Les décisions » est sortie du rail : la page était vide, un placeholder en
 * attendant les sessions. Une entrée de menu qui mène à rien coûte un clic et
 * de la confiance ; elle reviendra quand elle aura quelque chose à montrer.
 */
export type Page = 'tickets' | 'connexions'

/** Les projets sont de la configuration : ils vivent dans les réglages. Ce rail
 *  ne porte que le travail. Icônes neutres, au trait, une par entrée. */
const ITEMS: { id: Page; label: string; Icon: typeof ListTodo }[] = [
  { id: 'tickets', label: 'Tickets', Icon: ListTodo },
  { id: 'connexions', label: 'Connexions', Icon: Cable },
]

// Des entrées de 28 px en 13 px : la densité d'un outil (Linear, VS Code).
const MENU_BUTTON_CLASS = 'h-7 gap-2 px-2 text-ui [&>svg]:size-3.5 text-sidebar-foreground/90'

export default function AppSidebar({
  page,
  go,
  badges,
  onSettings,
  ticketOpen: ticketOpen,
}: {
  page: Page
  go: (p: Page) => void
  badges: Partial<Record<Page, number>>
  onSettings: () => void
  /** un ticket est ouvert : cliquer sa page le ferme */
  ticketOpen: boolean
}): React.JSX.Element {
  return (
    /* « icon » et pas « offcanvas » : replié, le rail garde ses icônes. Faire
       disparaître la navigation entière pour gagner de la place fait perdre de
       vue où l'on est — et il faut la rouvrir pour se déplacer. */
    <Sidebar collapsible="icon" className="border-r">
      <SidebarContent>
        <SidebarGroup className="px-2 py-2">
          <SidebarGroupContent>
            <SidebarMenu className="gap-px">
              {ITEMS.map(({ id, label, Icon }) => (
                <SidebarMenuItem key={id}>
                  {/* La page courante a le fond actif, ticket ouvert ou non :
                      la navigation de référence ne change jamais d'aspect. Les
                      vues du ticket sont dans son dock, pas ici. */}
                  <SidebarMenuButton
                    isActive={id === page}
                    onClick={() => go(id)}
                    tooltip={ticketOpen && id === page ? `${label} — fermer le ticket` : label}
                    className={MENU_BUTTON_CLASS}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {badges[id] ? (
                    <SidebarMenuBadge className="top-1 h-5 font-mono text-note font-normal text-muted-foreground">
                      {badges[id]}
                    </SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="px-2 py-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSettings} tooltip="Réglages" className={MENU_BUTTON_CLASS}>
              <Settings />
              <span>Réglages</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
