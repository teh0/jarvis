import { useLayoutEffect, useRef, useState } from 'react'
import { Check, Columns2, Plus, RotateCcw, Square, X, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { Raccourci } from '@/components/langage/divers'
import type { Groupe, Vue } from '../../shared/disposition'

/**
 * Les onglets d'un ticket et ses vues dans la barre latérale, façon WebStorm / VS Code.
 * L'écran ne décide rien ici : la disposition se calcule dans
 * `shared/disposition.ts`, ces composants la montrent et rendent les gestes.
 * Voir docs/design/langage.md, « Onglets et barre latérale ».
 */

/** Le type de donnée d'une vue qu'on glisse : un onglet, ou une icône de la barre. */
export const TYPE_GLISSE = 'application/x-atelier-vue'

/** Une entrée du menu du clic droit d'une vue. */
export type EntreeMenu = {
  cle: string
  nom: string
  Icone: LucideIcon
  raccourci?: string
  /** grisée : elle fermerait tout, ou il n'y a rien à faire */
  desactive?: boolean
  faire: () => void
}

/**
 * Le menu du clic droit d'un onglet ou d'une icône de vue, façon WebStorm :
 * des groupes séparés par un filet, le raccourci à droite quand il existe.
 * C'est là qu'on trouve « Scinder à droite » sans connaître ⌘\.
 */
export function MenuVue({
  sections,
  children,
}: {
  sections: EntreeMenu[][]
  children: React.ReactElement
}): React.JSX.Element {
  const l = sections.filter((x) => x.length > 0)
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-64">
        {l.map((section, i) => (
          <div key={i}>
            {i > 0 && <ContextMenuSeparator />}
            {section.map((e) => (
              <ContextMenuItem key={e.cle} disabled={e.desactive} onSelect={e.faire}>
                <e.Icone className="size-3.5" />
                <span className="min-w-0 flex-1 truncate">{e.nom}</span>
                {e.raccourci && <Raccourci touches={e.raccourci} className="text-muted-foreground" />}
              </ContextMenuItem>
            ))}
          </div>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** Ce qu'il faut pour montrer une vue dans un onglet ou dans le menu « + ». */
export type DefVue = {
  id: Vue
  nom: string
  Icone: LucideIcon
  /** ⌥2 pour le plan… */
  raccourci?: string
  /** pas encore de contenu : l'onglet est éteint, pas caché */
  eteint?: boolean
  /** l'état de ce que la vue montre (la démo), en icône seule */
  marque?: React.ReactNode
  /** la vue reste montée tant qu'elle est ouverte : une page web garde son historique */
  garde?: boolean
  /** « documents » ou « outils », pour ranger le menu « + » */
  famille: 'document' | 'outil' | 'apercu'
}

// ── La barre d'outils ───────────────────────────────────────────────────────

export type Outil = {
  cle: string
  nom: string
  Icone: LucideIcon
  raccourci?: string
  /** une vue de cet outil est ouverte : un point discret */
  ouverte: boolean
  /** elle est devant, dans la moitié qui a le focus */
  devant: boolean
  ouvrir: () => void
  /** la vue qu'on pose en glissant l'icône sur un bord */
  vue: Vue
  /** le menu du clic droit */
  menu: EntreeMenu[][]
}

/**
 * Les vues du ticket ouvert, DANS la barre latérale de l'atelier : une seule
 * barre, contextuelle, comme la barre d'activité de VS Code. Deux colonnes
 * d'icônes côte à côte faisaient un double rail qu'aucun outil ne montre.
 * L'écran du ticket la rend par un portail dans l'emplacement que la barre lui
 * réserve ; il garde ainsi tout son état (disposition, glisser, raccourcis).
 * Repliée : un filet, l'identifiant en petit mono s'il tient, les icônes.
 * Dépliée : une section au nom du ticket, chaque vue avec son libellé.
 */
export function RailTicket({
  ident,
  titre,
  documents,
  outils,
  glisser,
}: {
  ident: string
  titre: string
  documents: Outil[]
  outils: Outil[]
  glisser: (enCours: boolean) => void
}): React.JSX.Element {
  const entree = (o: Outil): React.JSX.Element => (
    <SidebarMenuItem key={o.cle}>
      <MenuVue sections={o.menu}>
      <SidebarMenuButton
        onClick={o.ouvrir}
        isActive={o.devant}
        aria-pressed={o.devant}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(TYPE_GLISSE, o.vue)
          e.dataTransfer.effectAllowed = 'move'
          glisser(true)
        }}
        onDragEnd={() => glisser(false)}
        tooltip={{
          className: 'flex items-center gap-2 px-2 py-1',
          children: (
            <>
              {o.nom}
              {o.raccourci && <Raccourci touches={o.raccourci} />}
            </>
          ),
        }}
        className={BOUTON_RAIL}
      >
        <o.Icone strokeWidth={1.75} />
        <span className="flex-1 group-data-[collapsible=icon]:hidden">{o.nom}</span>
        {o.raccourci && (
          <Raccourci touches={o.raccourci} className="text-muted-foreground group-data-[collapsible=icon]:hidden" />
        )}
      </SidebarMenuButton>
      </MenuVue>
      {o.ouverte && (
        <span
          aria-hidden
          className="pointer-events-none absolute -left-[5px] top-1/2 size-1 -translate-y-1/2 rounded-full bg-muted-foreground"
        />
      )}
    </SidebarMenuItem>
  )
  return (
    <nav aria-label="Vues du ticket" className="flex flex-col">
      <EnTeteRail ident={ident} titre={titre} />
      <SidebarGroup className="px-2 pt-1 pb-2">
        <SidebarGroupContent>
          <SidebarMenu className="gap-px">{documents.map(entree)}</SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      {outils.length > 0 && (
        <SidebarGroup className="px-2 pt-0 pb-2">
          <span aria-hidden className="mx-auto mb-2 h-px w-5 bg-border group-data-[collapsible=icon]:block hidden" />
          <SidebarGroupContent>
            <SidebarMenu className="gap-px">{outils.map(entree)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}
    </nav>
  )
}

/** Les entrées du rail : la densité des entrées de l'atelier (28 px, 13 px). */
const BOUTON_RAIL = 'h-7 gap-2 px-2 text-ui [&>svg]:size-3.5 text-sidebar-foreground/90'

/** Le séparateur qui ouvre la partie ticket. Replié, l'identifiant en petit
 *  mono s'il tient dans la colonne, sinon un filet seul. */
function EnTeteRail({ ident, titre }: { ident: string; titre: string }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [tient, setTient] = useState(true)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const mesurer = (): void => setTient(el.scrollWidth <= el.clientWidth + 1)
    mesurer()
    const ro = new ResizeObserver(mesurer)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ident])
  return (
    <>
      {/* Replié */}
      <div className="hidden flex-col items-center gap-1.5 pt-1 pb-1 group-data-[collapsible=icon]:flex">
        <span aria-hidden className="h-px w-5 bg-border" />
        <span
          ref={ref}
          title={titre || ident}
          className={cn(
            'block w-full overflow-hidden whitespace-nowrap px-0.5 text-center font-mono text-[10px] leading-none text-muted-foreground',
            !tient && 'invisible h-0',
          )}
        >
          {ident}
        </span>
      </div>
      {/* Déplié */}
      <div className="mx-2 flex min-w-0 items-baseline gap-1.5 border-t border-border px-2 pt-3 pb-0.5 group-data-[collapsible=icon]:hidden">
        {ident && <span className="shrink-0 font-mono text-note text-muted-foreground">{ident}</span>}
        <span className="min-w-0 truncate text-note text-muted-foreground" title={titre}>
          {titre || 'Ticket'}
        </span>
      </div>
    </>
  )
}

// ── Une moitié : sa barre d'onglets et son contenu ──────────────────────────

type Zone = 'gauche' | 'droite' | 'ici'

export function ZoneOnglets({
  groupe,
  focus,
  scinde,
  defs,
  toutes,
  ouvertes,
  fermable,
  glisse,
  glisser,
  activer,
  ouvrir,
  fermer,
  poser,
  scinder,
  basculerScission,
  reinitialiser,
  menu,
  contenu,
  classeContenu,
}: {
  groupe: Groupe
  /** cette moitié reçoit les raccourcis */
  focus: boolean
  scinde: boolean
  defs: (v: Vue) => DefVue
  /** toutes les vues qu'on peut ouvrir, pour le menu « + » */
  toutes: DefVue[]
  ouvertes: Set<Vue>
  fermable: (v: Vue) => boolean
  /** un onglet ou une icône est en train de glisser */
  glisse: boolean
  glisser: (enCours: boolean) => void
  activer: (v?: Vue) => void
  /** ouvrir dans cette moitié, ou montrer là où elle est déjà */
  ouvrir: (v: Vue) => void
  fermer: (v: Vue) => void
  poser: (v: Vue, index: number) => void
  scinder: (v: Vue, cote: 'gauche' | 'droite') => void
  basculerScission: () => void
  reinitialiser: () => void
  /** le menu du clic droit d'un onglet */
  menu: (v: Vue) => EntreeMenu[][]
  contenu: (v: Vue, devant: boolean) => React.ReactNode
  classeContenu?: string
}): React.JSX.Element {
  // Où l'onglet glissé atterrirait dans la barre, et sur quelle zone du contenu.
  const [cible, setCible] = useState<number | null>(null)
  const [zone, setZone] = useState<Zone | null>(null)

  const lache = (e: React.DragEvent): Vue | null => {
    const v = e.dataTransfer.getData(TYPE_GLISSE)
    glisser(false)
    setCible(null)
    setZone(null)
    return v || null
  }

  const surBarre = (e: React.DragEvent): void => {
    if (!e.dataTransfer.types.includes(TYPE_GLISSE)) return
    e.preventDefault()
    // L'onglet sous le pointeur, et sa moitié gauche ou droite.
    const onglets = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-onglet]')]
    let i = onglets.length
    for (let k = 0; k < onglets.length; k++) {
      const r = onglets[k].getBoundingClientRect()
      if (e.clientX < r.left + r.width / 2) {
        i = k
        break
      }
    }
    setCible(i)
  }

  const zoneSous = (e: React.DragEvent): Zone => {
    if (scinde) return 'ici'
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    return x < 0.33 ? 'gauche' : x > 0.67 ? 'droite' : 'ici'
  }

  const familles: { nom: string; f: DefVue['famille'] }[] = [
    { nom: 'Documents', f: 'document' },
    { nom: 'Outils', f: 'outil' },
    { nom: 'Pages ouvertes par une session', f: 'apercu' },
  ]

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col" onMouseDownCapture={() => !focus && activer()}>
      {/* La barre est au niveau des panneaux, un cran en retrait du contenu ;
          son filet du bas est une ombre intérieure, pour que l'onglet actif,
          peint au fond du contenu, le recouvre et « sorte » de la barre. */}
      <nav
        className="relative flex h-9 shrink-0 items-stretch bg-surface-panneau pl-2 pr-1 shadow-[inset_0_-1px_0_var(--border)]"
        onDragOver={surBarre}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setCible(null)
        }}
        onDrop={(e) => {
          const k = cible ?? groupe.onglets.length
          const v = lache(e)
          if (!v) return
          e.preventDefault()
          // L'index se lit sans l'onglet qu'on déplace, s'il était avant la cible.
          const avant = groupe.onglets.indexOf(v)
          poser(v, avant >= 0 && avant < k ? k - 1 : k)
        }}
      >
        {/* Scindé, la moitié qui a la main porte un filet neutre en haut. */}
        {scinde && focus && (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] bg-foreground/35" />
        )}
        <div className="flex min-w-0 items-stretch gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {groupe.onglets.map((v, k) => {
            const d = defs(v)
            const actif = groupe.actif === v
            const peutFermer = fermable(v)
            return (
              <MenuVue key={v} sections={menu(v)}>
              <div
                data-onglet
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(TYPE_GLISSE, v)
                  e.dataTransfer.effectAllowed = 'move'
                  glisser(true)
                }}
                onDragEnd={() => {
                  glisser(false)
                  setCible(null)
                }}
                // Le clic du milieu ferme, comme dans un navigateur.
                onAuxClick={(e) => e.button === 1 && peutFermer && fermer(v)}
                className={cn(
                  'group/onglet relative flex shrink-0 items-center px-0.5',
                  actif && 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]',
                )}
              >
                {cible === k && (
                  <span aria-hidden className="absolute -left-[2px] top-1.5 bottom-1.5 w-[2px] rounded bg-foreground/60" />
                )}
                <button
                  type="button"
                  onClick={() => activer(v)}
                  aria-current={actif}
                  title={d.raccourci ? `${d.nom}  ${d.raccourci}` : d.nom}
                  className={cn(
                    'my-1 flex h-7 max-w-[220px] items-center gap-1.5 rounded px-2 text-ui transition-colors hover:bg-accent',
                    actif
                      ? 'font-medium text-foreground'
                      : d.eteint
                        ? 'text-muted-foreground/60'
                        : 'text-muted-foreground',
                    peutFermer && 'pr-1',
                  )}
                >
                  {d.famille !== 'document' && <d.Icone className="size-3.5 shrink-0 text-trait" />}
                  {d.marque}
                  <span className="truncate">{d.nom}</span>
                  {peutFermer && (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={`Fermer ${d.nom}`}
                      title="Fermer  ⌘W"
                      onClick={(e) => {
                        e.stopPropagation()
                        fermer(v)
                      }}
                      className={cn(
                        'rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground group-hover/onglet:opacity-100',
                        'opacity-0',
                      )}
                    >
                      <X className="size-3" />
                    </span>
                  )}
                </button>
              </div>
              </MenuVue>
            )
          })}
          {cible === groupe.onglets.length && (
            <span aria-hidden className="my-1.5 w-[2px] shrink-0 rounded bg-foreground/60" />
          )}
        </div>

        {/* Toutes les vues : les ouvertes cochées (un clic les montre), les
            fermées à rouvrir ; puis scinder et réinitialiser. */}
        <DropdownMenu>
          <DropdownMenuTrigger
            title="Ouvrir une vue"
            aria-label="Ouvrir une vue"
            className="my-1 ml-0.5 flex w-7 shrink-0 items-center justify-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
          >
            <Plus className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {familles.map(({ nom, f }, i) => {
              const l = toutes.filter((d) => d.famille === f)
              if (l.length === 0) return null
              return (
                <div key={f}>
                  {i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-note font-normal text-muted-foreground">{nom}</DropdownMenuLabel>
                  {l.map((d) => (
                    <DropdownMenuItem key={d.id} onSelect={() => ouvrir(d.id)}>
                      <d.Icone />
                      <span className="min-w-0 flex-1 truncate">{d.nom}</span>
                      {ouvertes.has(d.id) && <Check className="size-3.5 shrink-0" aria-label="ouverte" />}
                      {d.raccourci && <Raccourci touches={d.raccourci} className="text-muted-foreground" />}
                    </DropdownMenuItem>
                  ))}
                </div>
              )
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={basculerScission} disabled={!scinde && ouvertes.size < 2}>
              <Columns2 />
              {scinde ? 'Rassembler les onglets' : 'Scinder à droite'}
              <Raccourci touches="⌘\" className="ml-auto text-muted-foreground" />
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={reinitialiser}>
              <RotateCcw />
              Réinitialiser la disposition
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Scinder se voit : un clic, sans connaître ⌘\ ni le glisser sur un bord. */}
        <button
          type="button"
          onClick={basculerScission}
          disabled={!scinde && ouvertes.size < 2}
          title={scinde ? 'Rassembler les onglets  ⌘\\' : 'Scinder à droite  ⌘\\'}
          aria-label={scinde ? 'Rassembler les onglets' : 'Scinder à droite'}
          className="my-1 ml-0.5 flex w-7 shrink-0 items-center justify-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
        >
          {scinde ? <Square className="size-3.5" /> : <Columns2 className="size-3.5" />}
        </button>
        <span className="flex-1" />
      </nav>

      <div className={cn('relative flex min-h-0 min-w-0 flex-1 flex-col', classeContenu)}>
        {groupe.onglets.map((v) => {
          const d = defs(v)
          const devant = groupe.actif === v
          // Une page web reste montée, cachée, pour garder son historique ;
          // le reste ne se rend que devant.
          if (!d.garde && !devant) return null
          return (
            <div key={v} className={cn('min-h-0 min-w-0 flex-1 flex-col', devant ? 'flex' : 'hidden')}>
              {contenu(v, devant)}
            </div>
          )
        })}

        {/* Pendant un glisser, le contenu devient une cible : un bord scinde,
            le milieu pose ici. Il passe AU-DESSUS des pages web, qui sinon
            avaleraient le glisser. */}
        {glisse && (
          <div
            className="absolute inset-0 z-20"
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(TYPE_GLISSE)) return
              e.preventDefault()
              setZone(zoneSous(e))
            }}
            onDragLeave={() => setZone(null)}
            onDrop={(e) => {
              const z = zoneSous(e)
              const v = lache(e)
              if (!v) return
              e.preventDefault()
              if (z === 'ici') groupe.onglets.includes(v) ? activer(v) : poser(v, groupe.onglets.length)
              else scinder(v, z)
            }}
          >
            {zone && (
              <div
                aria-hidden
                className={cn(
                  'pointer-events-none absolute inset-y-1 rounded-md border-2 border-dashed border-foreground/25 bg-foreground/[0.05]',
                  zone === 'gauche' ? 'left-1 w-[calc(50%-0.5rem)]' : zone === 'droite' ? 'right-1 w-[calc(50%-0.5rem)]' : 'inset-x-1',
                )}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
