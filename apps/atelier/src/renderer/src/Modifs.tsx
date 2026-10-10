import { useEffect, useState } from 'react'
import { ChevronRight, GitCommitHorizontal, SquareArrowOutUpRight } from 'lucide-react'
import { cn } from 'cn'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Copiable, TempsRelatif } from '@/components/langage/divers'
import type { DiffBranche, FichierModifie } from '../../shared/types'
import { ouvrirALaLigne, useEditeurs } from './lib/editeurs'

/**
 * L'onglet Modifs : le diff de la branche du ticket, comme « Files changed »
 * sur une PR GitHub. Les commits depuis la base, puis les fichiers avec leur
 * `+N −M`, chacun dépliable vers son diff ; ce qui n'est pas commité vient à
 * part, et seulement s'il y en a. Voir docs/design/langage.md, « Diff ».
 *
 * Il sert à VÉRIFIER : le plan dit ce qu'il touchera, cet écran dit ce qui a
 * bougé pour de vrai, lu par `git` — la même vérité que celle de l'agent.
 */
export default function Modifs({ cwd }: { cwd: string }): React.JSX.Element {
  const [d, setD] = useState<DiffBranche | null>(null)
  const [lu, setLu] = useState(false)

  useEffect(() => {
    if (!cwd) return
    let vif = true
    const lire = (): void => {
      void window.atelier.repoDiffBranche(cwd).then((r) => {
        if (!vif) return
        setD(r)
        setLu(true)
      })
    }
    lire()
    const t = setInterval(lire, 5000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [cwd])

  if (!lu) return <Ligne>Lecture du dépôt…</Ligne>
  if (!d) return <Ligne>Pas de dépôt git dans ce dossier.</Ligne>

  const ajouts = d.fichiers.reduce((n, f) => n + f.ajouts, 0)
  const retraits = d.fichiers.reduce((n, f) => n + f.retraits, 0)
  const vide = d.commits.length === 0 && d.fichiers.length === 0 && d.nonCommite.length === 0

  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      <div className="flex h-9 items-center gap-2 border-b px-4 text-note text-muted-foreground">
        <span className="font-mono tabular-nums">
          {d.commits.length} commit{d.commits.length > 1 ? 's' : ''} · {d.fichiers.length} fichier
          {d.fichiers.length > 1 ? 's' : ''}
        </span>
        {(ajouts > 0 || retraits > 0) && <Chiffres ajouts={ajouts} retraits={retraits} />}
        <span>
          depuis <span className="font-mono">{d.base}</span>
        </span>
      </div>

      {vide && <Ligne>Rien de changé depuis {d.base}.</Ligne>}

      {d.commits.length > 0 && (
        <Section titre="Commits" n={d.commits.length}>
          {d.commits.map((c) => (
            <div key={c.hash} className="flex h-8 items-center gap-2.5 px-4 hover:bg-accent/50">
              <GitCommitHorizontal className="size-3.5 shrink-0 text-trait" aria-hidden />
              <Copiable texte={c.hash} title="Copier le hash complet" className="-mx-1 shrink-0">
                {c.court}
              </Copiable>
              <span className="min-w-0 flex-1 truncate text-ui">{c.sujet}</span>
              <TempsRelatif date={c.date} />
            </div>
          ))}
        </Section>
      )}

      {d.fichiers.length > 0 && (
        <Section titre="Fichiers modifiés" n={d.fichiers.length}>
          {d.fichiers.map((f) => (
            <Fichier key={f.chemin} cwd={cwd} f={f} depuis="branche" />
          ))}
        </Section>
      )}

      {d.nonCommite.length > 0 && (
        <Section titre="Non commité" n={d.nonCommite.length}>
          {d.nonCommite.map((f) => (
            <Fichier key={f.chemin} cwd={cwd} f={f} depuis="travail" />
          ))}
        </Section>
      )}
    </ScrollArea>
  )
}

/** Un état vide ou un message : une ligne sobre. */
function Ligne({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="px-4 py-3 text-ui text-muted-foreground">{children}</p>
}

function Section({
  titre,
  n,
  children,
}: {
  titre: string
  n: number
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section>
      <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4 text-note font-medium">
        {titre}
        <span className="font-mono font-normal tabular-nums text-muted-foreground">{n}</span>
      </h3>
      <div className="flex flex-col">{children}</div>
    </section>
  )
}

/** `+12 −3`, le vert et le rouge du diff — leur seul usage hors des états. */
function Chiffres({ ajouts, retraits }: { ajouts: number; retraits: number }): React.JSX.Element {
  return (
    <span className="inline-flex shrink-0 gap-1.5 font-mono text-note tabular-nums">
      <span className="text-diff-ajout-texte">+{ajouts}</span>
      <span className="text-diff-retrait-texte">−{retraits}</span>
    </span>
  )
}

const STATUT: Record<FichierModifie['statut'], string> = {
  A: 'ajouté',
  M: 'modifié',
  D: 'supprimé',
  '?': 'non suivi',
}

function Fichier({
  cwd,
  f,
  depuis,
}: {
  cwd: string
  f: FichierModifie
  depuis: 'branche' | 'travail'
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const dossier = f.chemin.split('/').slice(0, -1).join('/')
  const nom = f.chemin.split('/').pop()
  // La ligne du premier changement, lue à la demande : un fichier replié n'a
  // pas encore son diff.
  const ouvrirAuPremier = async (): Promise<void> => {
    const r = await window.atelier.repoDiffFichier(cwd, f.chemin, depuis)
    const premier = analyser(r.texte).find((l) => l.cible !== undefined)?.cible ?? 1
    void ouvrirALaLigne(`${cwd}/${f.chemin}`, premier)
  }
  return (
    <div className="border-b last:border-b-0">
      <div className="group/fichier flex h-8 items-center pr-2 hover:bg-accent/50">
        <button
          type="button"
          onClick={() => setOuvert((v) => !v)}
          aria-expanded={ouvert}
          title={f.chemin}
          className="flex h-8 min-w-0 flex-1 items-center gap-2 pl-4 pr-2 text-left outline-none focus-visible:bg-accent"
        >
          <ChevronRight
            className={cn('size-3.5 shrink-0 text-trait transition-transform', ouvert && 'rotate-90')}
            aria-hidden
          />
          <span
            className="w-3 shrink-0 font-mono text-note text-muted-foreground"
            title={STATUT[f.statut]}
            aria-label={STATUT[f.statut]}
          >
            {f.statut === '?' ? 'U' : f.statut}
          </span>
          <span
            className={cn(
              'min-w-0 flex-1 truncate font-mono text-note',
              f.statut === 'D' && 'text-muted-foreground line-through',
            )}
          >
            {dossier && <span className="text-muted-foreground">{dossier}/</span>}
            {nom}
          </span>
          <Chiffres ajouts={f.ajouts} retraits={f.retraits} />
        </button>
        {f.statut !== 'D' && <BoutonEditeur ligne={null} surClic={() => void ouvrirAuPremier()} groupe="fichier" />}
      </div>
      {ouvert && <BlocDiff cwd={cwd} chemin={f.chemin} depuis={depuis} cle={`${f.ajouts}:${f.retraits}`} />}
    </div>
  )
}

type LigneDiff = {
  ancien: number | null
  neuf: number | null
  sorte: ' ' | '+' | '-' | '@'
  texte: string
  /** sur un en-tête de bloc : la ligne du nouveau fichier où commence le changement */
  cible?: number
}

/** Le diff unifié en lignes numérotées ; chaque en-tête de bloc sait où mène son premier changement. */
function analyser(texte: string): LigneDiff[] {
  const lignes: LigneDiff[] = []
  if (!texte.startsWith('@@')) return lignes
  let a = 0
  let n = 0
  let bloc: LigneDiff | null = null
  for (const l of texte.split('\n')) {
    if (l.startsWith('@@')) {
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l)
      a = m ? Number(m[1]) : a
      n = m ? Number(m[2]) : n
      bloc = { ancien: null, neuf: null, sorte: '@', texte: l, cible: n }
      lignes.push(bloc)
      continue
    }
    if (l.startsWith('\\')) continue
    // Le premier + ou − du bloc : c'est là qu'on veut atterrir, pas sur le
    // contexte qui le précède.
    if (bloc && (l.startsWith('+') || l.startsWith('-'))) {
      bloc.cible = Math.max(1, n)
      bloc = null
    }
    if (l.startsWith('+')) lignes.push({ ancien: null, neuf: n++, sorte: '+', texte: l.slice(1) })
    else if (l.startsWith('-')) lignes.push({ ancien: a++, neuf: null, sorte: '-', texte: l.slice(1) })
    else lignes.push({ ancien: a++, neuf: n++, sorte: ' ', texte: l.slice(1) })
  }
  return lignes
}

/**
 * « Ouvrir dans l'éditeur » : un bouton-icône qui n'apparaît qu'au survol de sa
 * ligne (ou au clavier), vers l'éditeur par défaut et à la bonne ligne quand
 * il sait s'y rendre (`code -g`, `zed f:l`, `webstorm --line`).
 */
function BoutonEditeur({
  ligne,
  surClic,
  groupe,
}: {
  ligne: number | null
  surClic: () => void
  groupe: 'fichier' | 'bloc'
}): React.JSX.Element | null {
  const { defaut } = useEditeurs()
  if (!defaut) return null
  const titre =
    `Ouvrir dans ${defaut.name}` +
    (defaut.ligne ? (ligne === null ? ' au premier changement' : ` à la ligne ${ligne}`) : '')
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        surClic()
      }}
      title={titre}
      aria-label={titre}
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded font-sans text-muted-foreground opacity-0 outline-none hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50',
        groupe === 'fichier' ? 'group-hover/fichier:opacity-100' : 'size-5 group-hover/bloc:opacity-100',
      )}
    >
      <SquareArrowOutUpRight className="size-3.5" aria-hidden />
    </button>
  )
}

/**
 * Le diff unifié d'un fichier, lu quand on le déplie : numéros de ligne
 * ancien / nouveau, fond vert ou rouge discret, l'en-tête de bloc en gris.
 */
function BlocDiff({
  cwd,
  chemin,
  depuis,
  cle,
}: {
  cwd: string
  chemin: string
  depuis: 'branche' | 'travail'
  /** change quand le fichier bouge : on relit */
  cle: string
}): React.JSX.Element {
  const [r, setR] = useState<{ texte: string; coupe: boolean } | null>(null)
  useEffect(() => {
    let vif = true
    void window.atelier.repoDiffFichier(cwd, chemin, depuis).then((x) => vif && setR(x))
    return () => {
      vif = false
    }
  }, [cwd, chemin, depuis, cle])

  if (!r) return <p className="px-4 pb-2 text-note text-muted-foreground">Lecture…</p>
  if (r.texte === '') return <p className="px-4 pb-2 text-note text-muted-foreground">Pas de diff texte.</p>
  if (!r.texte.startsWith('@@'))
    return <p className="px-4 pb-2 text-note text-muted-foreground">{r.texte}</p>

  const lignes = analyser(r.texte)
  const fichier = `${cwd}/${chemin}`

  return (
    <div className="overflow-x-auto border-t bg-background font-mono text-note">
      <table className="w-full border-collapse">
        <tbody>
          {lignes.map((l, i) => (
            <tr
              key={i}
              className={cn(
                l.sorte === '+' && 'bg-diff-ajout-fond',
                l.sorte === '-' && 'bg-diff-retrait-fond',
                l.sorte === '@' && 'bg-muted text-muted-foreground',
              )}
            >
              <td className="w-10 select-none px-2 text-right align-top text-muted-foreground/70">{l.ancien ?? ''}</td>
              <td className="w-10 select-none px-2 text-right align-top text-muted-foreground/70">{l.neuf ?? ''}</td>
              <td
                className={cn(
                  'w-4 select-none text-center align-top',
                  l.sorte === '+' && 'text-diff-ajout-texte',
                  l.sorte === '-' && 'text-diff-retrait-texte',
                )}
              >
                {l.sorte === '@' || l.sorte === ' ' ? '' : l.sorte === '-' ? '−' : '+'}
              </td>
              <td className="whitespace-pre pr-4 leading-5">
                {l.sorte === '@' ? (
                  <span className="group/bloc flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate">{l.texte}</span>
                    {l.cible !== undefined && (
                      <BoutonEditeur
                        ligne={l.cible}
                        surClic={() => void ouvrirALaLigne(fichier, l.cible ?? 1)}
                        groupe="bloc"
                      />
                    )}
                  </span>
                ) : (
                  l.texte
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.coupe && (
        <p className="border-t px-4 py-1.5 font-sans text-note text-muted-foreground">
          Diff coupé à 1 500 lignes.
        </p>
      )}
    </div>
  )
}
