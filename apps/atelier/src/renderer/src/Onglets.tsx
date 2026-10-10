import { useState } from 'react'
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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
 * Les onglets d'un ticket et son dock, façon WebStorm / VS Code.
 * L'écran ne décide rien ici : la disposition se calcule dans
 * `shared/disposition.ts`, ces composants la montrent et rendent les gestes.
 * Voir docs/design/langage.md, « Onglets et dock ».
 */

/** Le type de donnée d'une vue qu'on glisse : un onglet, ou une icône du dock. */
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

// ── Le dock ─────────────────────────────────────────────────────────────────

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
 * Le dock : les vues du ticket dans une pastille flottante, centrée en bas de
 * la zone de travail. La barre latérale est la navigation de référence et ne
 * change jamais ; ce qui dépend du ticket ouvert vit DANS l'écran du ticket.
 * Il ne cache rien : l'écran lui réserve une bande à lui, sous le contenu.
 * Scindé, un seul dock pour l'ensemble, qui ouvre dans la moitié qui a la main.
 * Compact, quand la zone est trop basse (session agrandie) : boutons plus petits.
 */
export function Dock({
  documents,
  outils,
  glisser,
  compact,
}: {
  documents: Outil[]
  outils: Outil[]
  glisser: (enCours: boolean) => void
  compact?: boolean
}): React.JSX.Element {
  const bouton = (o: Outil): React.JSX.Element => (
    // Le menu du clic droit enveloppe le déclencheur de l'infobulle, pas
    // l'infobulle : un `asChild` doit tomber sur un élément du DOM.
    <Tooltip key={o.cle}>
      <MenuVue sections={o.menu}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={o.ouvrir}
            aria-label={o.nom}
            aria-pressed={o.devant}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(TYPE_GLISSE, o.vue)
              e.dataTransfer.effectAllowed = 'move'
              glisser(true)
            }}
            onDragEnd={() => glisser(false)}
            className={cn(
              'relative flex shrink-0 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
              compact ? 'size-6' : 'size-8',
              o.devant
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground data-[state=open]:bg-accent/50',
            )}
          >
            <o.Icone strokeWidth={1.5} className={compact ? 'size-3.5' : 'size-4'} />
            {o.ouverte && (
              <span
                aria-hidden
                className={cn(
                  'pointer-events-none absolute left-1/2 size-[3px] -translate-x-1/2 rounded-full',
                  compact ? 'bottom-px' : 'bottom-[3px]',
                  o.devant ? 'bg-foreground' : 'bg-muted-foreground',
                )}
              />
            )}
          </button>
        </TooltipTrigger>
      </MenuVue>
      <TooltipContent side="top" sideOffset={8} className="flex items-center gap-2 px-2 py-1">
        {o.nom}
        {o.raccourci && <Raccourci touches={o.raccourci} />}
      </TooltipContent>
    </Tooltip>
  )
  return (
    <nav
      aria-label="Vues du ticket"
      className={cn(
        'flex items-center rounded-lg border bg-surface-elevee shadow-haute',
        compact ? 'gap-px p-0.5' : 'gap-0.5 p-1',
      )}
    >
      {documents.map(bouton)}
      {outils.length > 0 && (
        <span aria-hidden className={cn('w-px shrink-0 bg-border', compact ? 'mx-0.5 h-3.5' : 'mx-1 h-4')} />
      )}
      {outils.map(bouton)}
    </nav>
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
          peint au fond du contenu, le recouvre et « sorte » de la barre.
          Même hauteur et même filet dans les deux moitiés ; le premier onglet
          part du bord (de la barre latérale, ou du séparateur de scission),
          sans retrait, et le centre se prend au-dessus du filet (pb-px sur
          l'onglet, dont le fond recouvre le filet quand il est actif). */}
      <nav
        className="relative flex h-9 shrink-0 items-stretch bg-surface-panneau pr-1 shadow-[inset_0_-1px_0_var(--border)]"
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
                  'group/onglet relative flex shrink-0 items-center px-0.5 pb-px',
                  // Le premier onglet n'a pas de filet à gauche : le bord (ou
                  // le séparateur) en tient lieu, sans double trait.
                  actif &&
                    (k === 0
                      ? 'bg-surface-travail shadow-[inset_-1px_0_0_var(--border)]'
                      : 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]'),
                )}
              >
                {cible === k && (
                  <span aria-hidden className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded bg-foreground/60" />
                )}
                <button
                  type="button"
                  onClick={() => activer(v)}
                  aria-current={actif}
                  title={d.raccourci ? `${d.nom}  ${d.raccourci}` : d.nom}
                  className={cn(
                    'flex h-7 max-w-[220px] items-center gap-1.5 rounded px-2 text-ui leading-none transition-colors hover:bg-accent',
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
            className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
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
          className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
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
