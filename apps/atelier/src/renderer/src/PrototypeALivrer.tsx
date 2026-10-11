/**
 * PROTOTYPE — à jeter. La colonne « À livrer » et le lancement d'une
 * livraison, sur la vraie page Tickets (ticket « La colonne À livrer et la
 * sélection », .scratch/livraison). Rien n'est branché : « Mettre en prod »
 * simule une livraison en cours ; la CI est inventée.
 *
 * Elle suit docs/design/langage.md : la ligne de 32 px de la liste, la carte du
 * tableau, l'en-tête de groupe de « Livrés », la couleur seulement là où l'on
 * décide. La case remplace l'icône au survol (Linear) ; dès qu'on coche, une
 * barre d'action apparaît sur la surface du dock.
 */
import { useState } from 'react'
import { GitPullRequest } from 'lucide-react'
import type { TicketType } from '../../shared/templates'
import { Etat, IconeEtat, type NomEtat } from '@/components/langage/etat'
import { TypeTicket } from '@/components/langage/type'
import { Ident } from '@/components/langage/divers'
import { IconeProjet } from '@/components/langage/projet'
import type { Project } from '../../shared/types'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'

export type ItemALivrer = {
  id: string
  ident: string
  titre: string
  type: TicketType
  projet: string
  /** le dossier du projet, pour son icône */
  chemin: string
  pr: number
  /** fusionnée à la main : déjà dans main, elle part avec la prochaine livraison quoi qu'on coche */
  fusionnee: boolean
  ci: 'verte' | 'rouge' | 'en_cours'
  ouvrir: () => void
}

/** Pourquoi on ne peut pas cocher ; vide si on peut. */
const bloquant = (i: ItemALivrer): string =>
  i.ci === 'rouge' ? 'CI en échec' : i.ci === 'en_cours' ? 'CI en cours' : ''

const ETAPES: { nom: string; technique: string; etat: NomEtat; duree: string }[] = [
  { nom: 'Fusionner les PR', technique: 'gh pr merge', etat: 'fini', duree: '14 s' },
  { nom: 'Numéroter la version', technique: 'v1.8.0+412', etat: 'fini', duree: '3 s' },
  { nom: 'Build', technique: 'codemagic · ios-release', etat: 'actif', duree: '4 min 12 s' },
  { nom: 'Publier', technique: 'TestFlight, Google Play', etat: 'en_attente', duree: '' },
]

/** La CI d'une PR : un rappel en gris, sauf l'échec, qui empêche de livrer. */
function Ci({ i }: { i: ItemALivrer }): React.JSX.Element {
  if (i.fusionnee) return <Etat etat="fini" libelle="Dans main" neutre />
  if (i.ci === 'rouge') return <Etat etat="erreur" libelle="CI" />
  if (i.ci === 'en_cours') return <Etat etat="actif" libelle="CI" neutre />
  return <Etat etat="fini" libelle="CI" neutre />
}

/** L'icône de la PR, à la place de l'état de gestion (comme « Livrés »). */
function IconePR({ i }: { i: ItemALivrer }): React.JSX.Element {
  const mot = i.fusionnee ? 'Fusionnée' : 'Ouverte'
  return (
    <span title={mot} role="img" aria-label={mot} className="flex">
      <IconeEtat etat={i.fusionnee ? 'fini' : 'en_cours'} neutre />
    </span>
  )
}

/** Une étape de livraison : le motif « ligne d'étape » d'une session. */
/** L'état d'une étape est un rappel, en gris : « Livraison en cours » le dit au-dessus. */
function LigneEtape({ e, prs }: { e: (typeof ETAPES)[number]; prs: number[] }): React.JSX.Element {
  return (
    <div className="flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui">
      <IconeEtat etat={e.etat} neutre />
      <span className={e.etat === 'en_attente' ? 'text-muted-foreground' : ''}>{e.nom}</span>
      <span className="truncate font-mono text-note text-muted-foreground">{e.technique === 'gh pr merge' ? `gh pr merge ${prs.join(' ')}` : e.technique}</span>
      <span className="flex-1" />
      <span className="font-mono text-note text-muted-foreground">{e.duree}</span>
    </div>
  )
}

const parProjet = (items: ItemALivrer[]): [string, ItemALivrer[]][] => {
  const m = new Map<string, ItemALivrer[]>()
  for (const i of items) m.set(i.projet, [...(m.get(i.projet) ?? []), i])
  return [...m.entries()]
}

export function usePrototypeALivrer(items: ItemALivrer[]): {
  liste: React.ReactNode
  colonne: React.ReactNode
  pardessus: React.ReactNode
} {
  const [coches, setCoches] = useState<Set<string>>(() => new Set())
  // Le projet dont une livraison tourne (simulée).
  const [enCours, setEnCours] = useState<string | null>(null)
  // Ce qui part dans la livraison en cours, figé au lancement.
  const [partants, setPartants] = useState<Set<string>>(() => new Set())
  const groupes = parProjet(items)
  const plusieurs = groupes.length > 1
  // Les fusionnées à la main partent d'office : cochées, et on ne les décoche pas.
  const coche = (i: ItemALivrer): boolean => i.fusionnee || coches.has(i.id)
  const projetCoche = items.find((i) => coches.has(i.id))?.projet ?? null
  const cochesDe = (p: string): ItemALivrer[] => items.filter((i) => i.projet === p && coche(i))
  const basculer = (i: ItemALivrer): void =>
    setCoches((s) => {
      const n = new Set(s)
      if (n.has(i.id)) n.delete(i.id)
      else n.add(i.id)
      return n
    })
  /** Pourquoi la case est grisée ; vide si on peut la cocher. */
  const grise = (i: ItemALivrer): string =>
    enCours === i.projet
      ? 'Une livraison de ce projet est en cours'
      : i.fusionnee
        ? 'Déjà dans main : part avec la prochaine livraison'
        : bloquant(i) ||
          (projetCoche && projetCoche !== i.projet ? 'Une livraison ne concerne qu’un projet' : '')
  const part = (i: ItemALivrer): boolean => enCours === i.projet && partants.has(i.id)
  const lancer = (p: string): void => {
    setPartants(new Set(cochesDe(p).map((i) => i.id)))
    setEnCours(p)
    setCoches(new Set())
  }

  // ── Les morceaux communs ──────────────────────────────────────────────────

  const EnTeteGroupe = ({ droite }: { droite?: React.ReactNode }): React.JSX.Element => (
    <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4">
      <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
      <span className="text-ui font-medium">À livrer</span>
      <span className="font-mono text-note text-muted-foreground">{items.length}</span>
      <span className="flex-1" />
      {droite}
    </div>
  )

  /** La ligne de la liste, à l'identique de LigneTicket ; la case en tête si `avecCase`. */
  const Ligne = ({ i, avecCase }: { i: ItemALivrer; avecCase: boolean }): React.JSX.Element => {
    const raison = grise(i)
    const selection = projetCoche !== null
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={i.ouvrir}
        className="group flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui outline-none hover:bg-accent focus-visible:bg-accent"
      >
        {avecCase && enCours !== i.projet ? (
          // Linear : l'icône cède la place à la case au survol, et partout dès qu'une sélection existe.
          <span className="relative flex size-3.5 items-center justify-center" onClick={(e) => e.stopPropagation()} title={raison}>
            <span className={coche(i) || selection ? 'hidden' : 'flex group-hover:hidden'}>
              <IconePR i={i} />
            </span>
            <Checkbox
              checked={coche(i)}
              disabled={raison !== ''}
              onCheckedChange={() => basculer(i)}
              className={`size-3.5 ${coche(i) || selection ? '' : 'hidden group-hover:flex'}`}
              aria-label={`Livrer ${i.ident}`}
            />
          </span>
        ) : (
          <IconePR i={i} />
        )}
        <Ident className="w-14">{i.ident}</Ident>
        <span className="flex w-[72px] shrink-0">
          <TypeTicket type={i.type} />
        </span>
        <span className="min-w-0 flex-1 truncate">{i.titre}</span>
        {part(i) ? null : <Ci i={i} />}
        <span className="w-[104px] shrink-0 font-mono text-note text-muted-foreground">#{i.pr}</span>
      </div>
    )
  }

  /** La carte du tableau, à l'identique de CarteTicket ; la case dans la première ligne si `avecCase`. */
  const Carte = ({ i, avecCase }: { i: ItemALivrer; avecCase: boolean }): React.JSX.Element => {
    const raison = grise(i)
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={i.ouvrir}
        className="group flex flex-col gap-1.5 rounded-md border bg-card px-2.5 py-2 outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <div className="flex h-5 items-center gap-2">
          {avecCase && enCours !== i.projet && (
            <span onClick={(e) => e.stopPropagation()} title={raison} className="flex">
              <Checkbox
                checked={coche(i)}
                disabled={raison !== ''}
                onCheckedChange={() => basculer(i)}
                className="size-3.5"
                aria-label={`Livrer ${i.ident}`}
              />
            </span>
          )}
          <IconeProjet projet={i.chemin} nom={i.projet} taille={14} />
          <Ident>{i.ident}</Ident>
          <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{plusieurs ? i.projet : ''}</span>
          <span className="font-mono text-note text-muted-foreground">#{i.pr}</span>
        </div>
        <span className="line-clamp-2 text-ui leading-[18px]">{i.titre}</span>
        <div className="flex min-w-0 items-center gap-2.5">
          <TypeTicket type={i.type} />
          <span className="flex-1" />
          {part(i) ? null : <Ci i={i} />}
        </div>
      </div>
    )
  }

  /** Un intercalaire de 32 px dans un groupe : un projet, ou une partie de lui. */
  const Intercalaire = ({ children, n }: { children: React.ReactNode; n?: number }): React.JSX.Element => (
    <div className="flex h-8 items-center gap-2.5 border-b border-border/60 px-4">
      {children}
      {n !== undefined && <span className="font-mono text-note text-muted-foreground">{n}</span>}
    </div>
  )

  const prsPartantes = items.filter((i) => partants.has(i.id) && !i.fusionnee).map((i) => i.pr)

  /**
   * Le groupe d'un projet dans la liste. Pendant une livraison, il se coupe en
   * deux : ce qui part, et où ça en est ; puis ce qui reste à livrer.
   */
  const GroupeProjet = ({ p, l }: { p: string; l: ItemALivrer[] }): React.JSX.Element => {
    if (enCours !== p)
      return (
        <div>
          {plusieurs && <Intercalaire><span className="text-note font-medium">{p}</span></Intercalaire>}
          {l.map((i) => (
            <Ligne key={i.id} i={i} avecCase />
          ))}
        </div>
      )
    const partent = l.filter(part)
    const restent = l.filter((i) => !part(i))
    return (
      <div>
        <Intercalaire n={partent.length}>
          <Etat etat="actif" libelle={`Livraison en cours${plusieurs ? ` · ${p}` : ''}`} />
        </Intercalaire>
        {partent.map((i) => (
          <Ligne key={i.id} i={i} avecCase={false} />
        ))}
        <Intercalaire>
          <span className="text-note font-medium">Étapes</span>
          <span className="font-mono text-note text-muted-foreground">
            {ETAPES.filter((e) => e.etat === 'fini').length}/{ETAPES.length}
          </span>
        </Intercalaire>
        {ETAPES.map((e) => (
          <LigneEtape key={e.nom} e={e} prs={prsPartantes} />
        ))}
        {restent.length > 0 && (
          <>
            <Intercalaire n={restent.length}>
              <span className="text-note font-medium">Pas dans cette livraison{plusieurs ? ` · ${p}` : ''}</span>
            </Intercalaire>
            {restent.map((i) => (
              <Ligne key={i.id} i={i} avecCase />
            ))}
          </>
        )}
      </div>
    )
  }

  /** La livraison en cours dans le tableau : une carte qui porte ce qui part. */
  const CarteLivraison = ({ p }: { p: string }): React.JSX.Element => {
    const partent = items.filter((i) => i.projet === p && part(i))
    const active = ETAPES.find((e) => e.etat === 'actif')
    return (
      <div className="flex flex-col rounded-md border bg-card">
        <div className="flex flex-col gap-1 px-2.5 py-2">
          <div className="flex h-5 items-center gap-2">
            <Etat etat="actif" libelle="Livraison en cours" />
            <span className="flex-1" />
            <span className="font-mono text-note text-muted-foreground">
              {ETAPES.filter((e) => e.etat === 'fini').length}/{ETAPES.length}
            </span>
          </div>
          <span className="text-note text-muted-foreground">
            {plusieurs ? `${p} · ` : ''}
            {active?.nom} · <span className="font-mono">{active?.duree}</span>
          </span>
        </div>
        {partent.map((i) => (
          <div key={i.id} className="flex h-8 items-center gap-2 border-t border-border/60 px-2.5 text-ui">
            <IconeProjet projet={i.chemin} nom={i.projet} taille={14} />
            <Ident>{i.ident}</Ident>
            <span className="min-w-0 flex-1 truncate">{i.titre}</span>
          </div>
        ))}
      </div>
    )
  }

  const Colonne = (): React.JSX.Element => {
    const restent = items.filter((i) => !part(i))
    return (
      <section className="flex min-w-0 flex-col rounded-md bg-surface-panneau">
        <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
          <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
          <span className="text-ui font-medium">À livrer</span>
          <span className="font-mono text-note text-muted-foreground">{items.length}</span>
        </div>
        <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
          {enCours && <CarteLivraison p={enCours} />}
          {enCours && restent.length > 0 && (
            <span className="px-1 pt-1.5 text-note text-muted-foreground">Pas dans cette livraison</span>
          )}
          {restent.map((i) => (
            <Carte key={i.id} i={i} avecCase />
          ))}
        </div>
      </section>
    )
  }

  // ── A : sélection dans la liste ───────────────────────────────────────────

  const nA = projetCoche ? cochesDe(projetCoche).length : 0
  const A = {
    liste: (
      <section>
        <EnTeteGroupe />
        {groupes.map(([p, l]) => (
          <GroupeProjet key={p} p={p} l={l} />
        ))}
      </section>
    ),
    colonne: <Colonne />,
    // La barre d'action prend la surface du dock : élevée, bordure, ombre douce, rayon de 8 px.
    pardessus:
      projetCoche === null ? null : (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex justify-center">
          <div className="pointer-events-auto flex h-10 items-center gap-3 rounded-lg border bg-surface-elevee pr-1.5 pl-3 shadow-haute">
            <span className="text-ui">
              <span className="font-mono">{nA}</span> à livrer{plusieurs ? ` · ${projetCoche}` : ''}
            </span>
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setCoches(new Set())}>
              Tout décocher
            </Button>
            <Button size="sm" className="h-7 text-ui" onClick={() => lancer(projetCoche)}>
              Mettre en prod
            </Button>
          </div>
        </div>
      ),
  }

  return {
    liste: A.liste,
    colonne: A.colonne,
    pardessus: (
      <>
        {A.pardessus}
        {/* La barre du prototype : hors du design jugé. */}
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black px-1.5 py-1 text-white shadow-2xl">
          <span className="px-2 font-mono text-xs">PROTOTYPE · À livrer</span>
          {enCours && (
            <button className="ml-1 rounded-full px-2 py-0.5 text-xs hover:bg-white/20" onClick={() => setEnCours(null)}>
              finir la livraison
            </button>
          )}
        </div>
      </>
    ),
  }
}

/** Des tickets inventés, pour voir chaque cas même sans PR réelle. */
export function itemsInventes(projects: Project[]): ItemALivrer[] {
  const chemin = (nom: string): string => projects.find((p) => p.name.toLowerCase() === nom)?.path ?? nom
  const base = { ouvrir: () => {}, fusionnee: false, ci: 'verte' as const }
  return [
    { ...base, id: 'p1', ident: 'BAS-41', titre: 'Partager une session avec un ami', type: 'feature', projet: 'basta', chemin: chemin('basta'), pr: 212 },
    { ...base, id: 'p2', ident: 'BAS-44', titre: 'Le minuteur ne repart plus après un appel', type: 'bug', projet: 'basta', chemin: chemin('basta'), pr: 215 },
    { ...base, id: 'p3', ident: 'BAS-45', titre: 'Écran des statistiques de la semaine', type: 'feature', projet: 'basta', chemin: chemin('basta'), pr: 218, ci: 'rouge' },
    { ...base, id: 'p4', ident: 'BAS-39', titre: 'Corriger le texte de la page Abonnement', type: 'bug', projet: 'basta', chemin: chemin('basta'), pr: 207, fusionnee: true },
    { ...base, id: 'p5', ident: 'ATE-88', titre: 'Le dock du ticket se replie', type: 'feature', projet: 'atelier', chemin: chemin('ignobles-ia-workflow'), pr: 31, ci: 'en_cours' },
  ]
}
