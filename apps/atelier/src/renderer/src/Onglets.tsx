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
import { Shortcut } from '@/components/langage/divers'
import type { Pane, View } from '../../shared/disposition'

/**
 * Les onglets d'un ticket et son dock, façon WebStorm / VS Code.
 * L'écran ne décide rien ici : la disposition se calcule dans
 * `shared/disposition.ts`, ces composants la montrent et rendent les gestes.
 * Voir docs/design/langage.md, « Onglets et dock ».
 */

/** Le type de donnée d'une vue qu'on glisse : un onglet, ou une icône du dock. */
export const DRAG_TYPE = 'application/x-atelier-vue'

/** Une entrée du menu du clic droit d'une vue. */
export type MenuEntry = {
  key: string
  name: string
  Icon: LucideIcon
  shortcut?: string
  /** grisée : elle fermerait tout, ou il n'y a rien à faire */
  disabled?: boolean
  run: () => void
}

/**
 * Le menu du clic droit d'un onglet ou d'une icône de vue, façon WebStorm :
 * des groupes séparés par un filet, le raccourci à droite quand il existe.
 * C'est là qu'on trouve « Scinder à droite » sans connaître ⌘\.
 */
export function ViewMenu({
  sections,
  children,
}: {
  sections: MenuEntry[][]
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
              <ContextMenuItem key={e.key} disabled={e.disabled} onSelect={e.run}>
                <e.Icon className="size-3.5" />
                <span className="min-w-0 flex-1 truncate">{e.name}</span>
                {e.shortcut && <Shortcut keys={e.shortcut} className="text-muted-foreground" />}
              </ContextMenuItem>
            ))}
          </div>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** Ce qu'il faut pour montrer une vue dans un onglet ou dans le menu « + ». */
export type ViewDef = {
  id: View
  name: string
  Icon: LucideIcon
  /** ⌥2 pour le plan… */
  shortcut?: string
  /** pas encore de contenu : l'onglet est éteint, pas caché */
  dimmed?: boolean
  /** l'état de ce que la vue montre (la démo), en icône seule */
  badge?: React.ReactNode
  /** la vue reste montée tant qu'elle est ouverte : une page web garde son historique */
  keepMounted?: boolean
  /** « documents » ou « outils », pour ranger le menu « + » */
  category: 'document' | 'outil' | 'apercu'
}

// ── Le dock ─────────────────────────────────────────────────────────────────

export type Tool = {
  key: string
  name: string
  Icon: LucideIcon
  shortcut?: string
  /** une vue de cet outil est ouverte : un point discret */
  isOpen: boolean
  /** elle est devant, dans la moitié qui a le focus */
  inFront: boolean
  open: () => void
  /** la vue qu'on pose en glissant l'icône sur un bord */
  view: View
  /** le menu du clic droit */
  menu: MenuEntry[][]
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
  outils: tools,
  glisser: setDragging,
  compact,
}: {
  documents: Tool[]
  outils: Tool[]
  glisser: (dragging: boolean) => void
  compact?: boolean
}): React.JSX.Element {
  const toolButton = (o: Tool): React.JSX.Element => (
    // Le menu du clic droit enveloppe le déclencheur de l'infobulle, pas
    // l'infobulle : un `asChild` doit tomber sur un élément du DOM.
    <Tooltip key={o.key}>
      <ViewMenu sections={o.menu}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={o.open}
            aria-label={o.name}
            aria-pressed={o.inFront}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, o.view)
              e.dataTransfer.effectAllowed = 'move'
              setDragging(true)
            }}
            onDragEnd={() => setDragging(false)}
            className={cn(
              'relative flex shrink-0 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
              compact ? 'size-6' : 'size-8',
              o.inFront
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground data-[state=open]:bg-accent/50',
            )}
          >
            <o.Icon strokeWidth={1.5} className={compact ? 'size-3.5' : 'size-4'} />
            {o.isOpen && (
              <span
                aria-hidden
                className={cn(
                  'pointer-events-none absolute left-1/2 size-[3px] -translate-x-1/2 rounded-full',
                  compact ? 'bottom-px' : 'bottom-[3px]',
                  o.inFront ? 'bg-foreground' : 'bg-muted-foreground',
                )}
              />
            )}
          </button>
        </TooltipTrigger>
      </ViewMenu>
      <TooltipContent side="top" sideOffset={8} className="flex items-center gap-2 px-2 py-1">
        {o.name}
        {o.shortcut && <Shortcut keys={o.shortcut} />}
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
      {documents.map(toolButton)}
      {tools.length > 0 && (
        <span aria-hidden className={cn('w-px shrink-0 bg-border', compact ? 'mx-0.5 h-3.5' : 'mx-1 h-4')} />
      )}
      {tools.map(toolButton)}
    </nav>
  )
}

// ── Une moitié : sa barre d'onglets et son contenu ──────────────────────────

type DropZone = 'gauche' | 'droite' | 'ici'

export function TabPane({
  groupe,
  focus,
  scinde: isSplit,
  defs,
  toutes,
  ouvertes: openViews,
  fermable,
  glisse: dragging,
  glisser,
  activer,
  ouvrir: open,
  fermer,
  poser: place,
  scinder,
  basculerScission,
  reinitialiser: reset,
  menu,
  contenu,
  classeContenu,
}: {
  groupe: Pane
  /** cette moitié reçoit les raccourcis */
  focus: boolean
  scinde: boolean
  defs: (v: View) => ViewDef
  /** toutes les vues qu'on peut ouvrir, pour le menu « + » */
  toutes: ViewDef[]
  ouvertes: Set<View>
  fermable: (v: View) => boolean
  /** un onglet ou une icône est en train de glisser */
  glisse: boolean
  glisser: (dragging: boolean) => void
  activer: (v?: View) => void
  /** ouvrir dans cette moitié, ou montrer là où elle est déjà */
  ouvrir: (v: View) => void
  fermer: (v: View) => void
  poser: (v: View, index: number) => void
  scinder: (v: View, side: 'gauche' | 'droite') => void
  basculerScission: () => void
  reinitialiser: () => void
  /** le menu du clic droit d'un onglet */
  menu: (v: View) => MenuEntry[][]
  contenu: (v: View, inFront: boolean) => React.ReactNode
  classeContenu?: string
}): React.JSX.Element {
  // Où l'onglet glissé atterrirait dans la barre, et sur quelle zone du contenu.
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [dropZone, setDropZone] = useState<DropZone | null>(null)

  const takeDrop = (e: React.DragEvent): View | null => {
    const v = e.dataTransfer.getData(DRAG_TYPE)
    glisser(false)
    setDropIndex(null)
    setDropZone(null)
    return v || null
  }

  const onTabBarDragOver = (e: React.DragEvent): void => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
    e.preventDefault()
    // L'onglet sous le pointeur, et sa moitié gauche ou droite.
    const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-onglet]')]
    let i = tabs.length
    for (let k = 0; k < tabs.length; k++) {
      const r = tabs[k].getBoundingClientRect()
      if (e.clientX < r.left + r.width / 2) {
        i = k
        break
      }
    }
    setDropIndex(i)
  }

  const zoneUnder = (e: React.DragEvent): DropZone => {
    if (isSplit) return 'ici'
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    return x < 0.33 ? 'gauche' : x > 0.67 ? 'droite' : 'ici'
  }

  const categories: { name: string; f: ViewDef['category'] }[] = [
    { name: 'Documents', f: 'document' },
    { name: 'Outils', f: 'outil' },
    { name: 'Pages ouvertes par une session', f: 'apercu' },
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
        onDragOver={onTabBarDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropIndex(null)
        }}
        onDrop={(e) => {
          const k = dropIndex ?? groupe.tabs.length
          const v = takeDrop(e)
          if (!v) return
          e.preventDefault()
          // L'index se lit sans l'onglet qu'on déplace, s'il était avant la cible.
          const indexBefore = groupe.tabs.indexOf(v)
          place(v, indexBefore >= 0 && indexBefore < k ? k - 1 : k)
        }}
      >
        {/* Scindé, la moitié qui a la main porte un filet neutre en haut. */}
        {isSplit && focus && (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] bg-foreground/35" />
        )}
        <div className="flex min-w-0 items-stretch gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {groupe.tabs.map((v, k) => {
            const d = defs(v)
            const isActive = groupe.active === v
            const canClose = fermable(v)
            return (
              <ViewMenu key={v} sections={menu(v)}>
              <div
                data-onglet
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_TYPE, v)
                  e.dataTransfer.effectAllowed = 'move'
                  glisser(true)
                }}
                onDragEnd={() => {
                  glisser(false)
                  setDropIndex(null)
                }}
                // Le clic du milieu ferme, comme dans un navigateur.
                onAuxClick={(e) => e.button === 1 && canClose && fermer(v)}
                className={cn(
                  'group/onglet relative flex shrink-0 items-center px-0.5 pb-px',
                  // Le premier onglet n'a pas de filet à gauche : le bord (ou
                  // le séparateur) en tient lieu, sans double trait.
                  isActive &&
                    (k === 0
                      ? 'bg-surface-travail shadow-[inset_-1px_0_0_var(--border)]'
                      : 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]'),
                )}
              >
                {dropIndex === k && (
                  <span aria-hidden className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded bg-foreground/60" />
                )}
                <button
                  type="button"
                  onClick={() => activer(v)}
                  aria-current={isActive}
                  title={d.shortcut ? `${d.name}  ${d.shortcut}` : d.name}
                  className={cn(
                    'flex h-7 max-w-[220px] items-center gap-1.5 rounded px-2 text-ui leading-none transition-colors hover:bg-accent',
                    isActive
                      ? 'font-medium text-foreground'
                      : d.dimmed
                        ? 'text-muted-foreground/60'
                        : 'text-muted-foreground',
                    canClose && 'pr-1',
                  )}
                >
                  {d.category !== 'document' && <d.Icon className="size-3.5 shrink-0 text-trait" />}
                  {d.badge}
                  <span className="truncate">{d.name}</span>
                  {canClose && (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={`Fermer ${d.name}`}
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
              </ViewMenu>
            )
          })}
          {dropIndex === groupe.tabs.length && (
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
            {categories.map(({ name: nom, f }, i) => {
              const l = toutes.filter((d) => d.category === f)
              if (l.length === 0) return null
              return (
                <div key={f}>
                  {i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-note font-normal text-muted-foreground">{nom}</DropdownMenuLabel>
                  {l.map((d) => (
                    <DropdownMenuItem key={d.id} onSelect={() => open(d.id)}>
                      <d.Icon />
                      <span className="min-w-0 flex-1 truncate">{d.name}</span>
                      {openViews.has(d.id) && <Check className="size-3.5 shrink-0" aria-label="ouverte" />}
                      {d.shortcut && <Shortcut keys={d.shortcut} className="text-muted-foreground" />}
                    </DropdownMenuItem>
                  ))}
                </div>
              )
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={basculerScission} disabled={!isSplit && openViews.size < 2}>
              <Columns2 />
              {isSplit ? 'Rassembler les onglets' : 'Scinder à droite'}
              <Shortcut keys="⌘\" className="ml-auto text-muted-foreground" />
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={reset}>
              <RotateCcw />
              Réinitialiser la disposition
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Scinder se voit : un clic, sans connaître ⌘\ ni le glisser sur un bord. */}
        <button
          type="button"
          onClick={basculerScission}
          disabled={!isSplit && openViews.size < 2}
          title={isSplit ? 'Rassembler les onglets  ⌘\\' : 'Scinder à droite  ⌘\\'}
          aria-label={isSplit ? 'Rassembler les onglets' : 'Scinder à droite'}
          className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
        >
          {isSplit ? <Square className="size-3.5" /> : <Columns2 className="size-3.5" />}
        </button>
        <span className="flex-1" />
      </nav>

      <div className={cn('relative flex min-h-0 min-w-0 flex-1 flex-col', classeContenu)}>
        {groupe.tabs.map((v) => {
          const d = defs(v)
          const inFront = groupe.active === v
          // Une page web reste montée, cachée, pour garder son historique ;
          // le reste ne se rend que devant.
          if (!d.keepMounted && !inFront) return null
          return (
            <div key={v} className={cn('min-h-0 min-w-0 flex-1 flex-col', inFront ? 'flex' : 'hidden')}>
              {contenu(v, inFront)}
            </div>
          )
        })}

        {/* Pendant un glisser, le contenu devient une cible : un bord scinde,
            le milieu pose ici. Il passe AU-DESSUS des pages web, qui sinon
            avaleraient le glisser. */}
        {dragging && (
          <div
            className="absolute inset-0 z-20"
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
              e.preventDefault()
              setDropZone(zoneUnder(e))
            }}
            onDragLeave={() => setDropZone(null)}
            onDrop={(e) => {
              const z = zoneUnder(e)
              const v = takeDrop(e)
              if (!v) return
              e.preventDefault()
              if (z === 'ici') groupe.tabs.includes(v) ? activer(v) : place(v, groupe.tabs.length)
              else scinder(v, z)
            }}
          >
            {dropZone && (
              <div
                aria-hidden
                className={cn(
                  'pointer-events-none absolute inset-y-1 rounded-md border-2 border-dashed border-foreground/25 bg-foreground/[0.05]',
                  dropZone === 'gauche' ? 'left-1 w-[calc(50%-0.5rem)]' : dropZone === 'droite' ? 'right-1 w-[calc(50%-0.5rem)]' : 'inset-x-1',
                )}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
