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
const BOUTON = 'h-7 gap-2 px-2 text-ui [&>svg]:size-3.5 text-sidebar-foreground/90'

export default function AppSidebar({
  page,
  go,
  badges,
  onSettings,
  ticketOuvert,
  emplacementTicket,
}: {
  page: Page
  go: (p: Page) => void
  badges: Partial<Record<Page, number>>
  onSettings: () => void
  /** un ticket est ouvert : ses vues prennent la mise en avant */
  ticketOuvert: boolean
  /** l'emplacement où l'écran du ticket pose ses vues (portail) */
  emplacementTicket: (el: HTMLDivElement | null) => void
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
                  {/* La page courante a le fond actif. Un ticket ouvert prend
                      ce fond pour sa vue ; la page dont il vient garde alors un fond
                      à moitié et le gras, pour qu'on voie où l'on revient. */}
                  <SidebarMenuButton
                    isActive={!ticketOuvert && id === page}
                    onClick={() => go(id)}
                    tooltip={ticketOuvert && id === page ? `${label} — fermer le ticket` : label}
                    className={`${BOUTON} ${ticketOuvert && id === page ? 'bg-sidebar-accent/50 font-medium text-sidebar-foreground' : ''}`}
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

        {/* Une seule barre, contextuelle (VS Code) : quand un ticket est
            ouvert, ses vues et ses outils viennent ici, sous la navigation.
            Sans ticket, l'emplacement est vide et ne prend aucune place. */}
        <div ref={emplacementTicket} className="flex flex-col" />
      </SidebarContent>

      <SidebarFooter className="px-2 py-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSettings} tooltip="Réglages" className={BOUTON}>
              <Settings />
              <span>Réglages</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
