import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Plus, RefreshCw, X } from 'lucide-react'
import type { Ticket, Colonne, Projet } from '../../partage/types'
import { modele } from '../../partage/modeles'
import NouveauTicket from './NouveauTicket'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type Entete = { id: Colonne; titre: string; teinte: string }

const cle = (t: Ticket): string => `${t.slug}#${t.numero}`

/**
 * Le tableau ne montre que des tickets sans parent. Un enfant n'y monte jamais,
 * même ouvert, même prêt : son parent le porte, et c'est le parent qui est
 * l'unité de travail. Un ticket est une pull request.
 */
const dessus = (tickets: Ticket[]): Ticket[] => tickets.filter((t) => t.parent === null)

export default function Tickets({ projets }: { projets: Projet[] }): React.JSX.Element {
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [colonnes, setColonnes] = useState<Entete[]>([])
  const [filtre, setFiltre] = useState<string>('Tous')
  const [choisi, setChoisi] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [nouveau, setNouveau] = useState(false)
  // La largeur du panneau, en pourcentage, retenue d'une ouverture à l'autre.
  const [largeur, setLargeur] = useState<number>(() => {
    const garde = Number(localStorage.getItem('atelier:detail'))
    return Number.isFinite(garde) && garde >= 25 && garde <= 75 ? garde : 44
  })
  const poserLargeur = (l: number): void => {
    setLargeur(l)
    localStorage.setItem('atelier:detail', String(l))
  }

  const charger = (): void => {
    setOccupe(true)
    Promise.all([window.atelier.tickets(), window.atelier.colonnes()])
      .then(([t, c]) => {
        setTickets(t)
        setColonnes(c)
      })
      .finally(() => setOccupe(false))
  }

  useEffect(charger, [])

  const visibles = useMemo(
    () => (tickets ?? []).filter((t) => filtre === 'Tous' || t.projet === filtre),
    [tickets, filtre],
  )
  const cartes = useMemo(() => dessus(visibles), [visibles])
  const retenu = visibles.find((t) => cle(t) === choisi) ?? null
  const prets = cartes.filter((t) => t.colonne === 'pour-agent' && !t.bloque).length

  if (projets.length === 0)
    return (
      <Vide
        titre="Les tickets"
        texte="Ajoute d'abord un projet : les tickets viennent des issues de son dépôt."
      />
    )

  if (!tickets) return <p className="m-8 text-sm text-muted-foreground">Lecture des issues…</p>

  const tableau = (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="shrink-0 px-7 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-medium leading-tight">Les tickets</h1>
            <p className="mt-2 max-w-[78ch] text-sm leading-snug text-muted-foreground">
              {cartes.length} ouvert{cartes.length > 1 ? 's' : ''}, dont {prets} qui peu
              {prets > 1 ? 'vent' : 't'} partir tout de suite. Un ticket est une pull request.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={charger} disabled={occupe}>
              <RefreshCw className={occupe ? 'animate-spin' : undefined} />
              {occupe ? 'Lecture…' : 'Relire GitHub'}
            </Button>
            <Button size="sm" onClick={() => setNouveau(true)}>
              <Plus />
              Nouveau ticket
            </Button>
          </div>
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          value={filtre}
          onValueChange={(v) => v && setFiltre(v)}
          className="mt-5 w-fit"
        >
          {['Tous', ...projets.map((p) => p.nom)].map((n) => (
            <ToggleGroupItem key={n} value={n} className="px-4">
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {/* Le tableau prend toute la hauteur qui reste : sa barre de défilement
          horizontale se pose donc au bas de la fenêtre, pas sous les cartes. */}
      <div className="min-h-0 flex-1 overflow-auto px-7 py-5">
        <div className="flex min-h-full items-stretch gap-3">
          {colonnes.map((c) => {
            const dedans = cartes
              .filter((t) => t.colonne === c.id)
              .sort((a, b) => Number(a.bloque) - Number(b.bloque) || b.numero - a.numero)
            return (
              <section key={c.id} className="flex w-[296px] shrink-0 flex-col gap-2.5">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-0.5 pb-1">
                  <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em]">
                    <span className="size-[7px] shrink-0 rounded-full" style={{ background: c.teinte }} />
                    <span className="truncate">{c.titre}</span>
                  </span>
                  <span className="text-[11px] tabular-nums text-muted-foreground">{dedans.length}</span>
                </div>
                <div className="flex min-h-[80px] flex-1 flex-col gap-2 rounded-xl bg-muted p-2">
                  {dedans.map((t) => (
                    <Carte key={cle(t)} t={t} actif={cle(t) === choisi} choisir={() => setChoisi(cle(t))} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {retenu ? (
        <ResizablePanelGroup orientation="horizontal" className="h-full">
          {/* Les tailles en chaîne sont des pourcentages ; en nombre, ce sont
              des pixels. Le panneau garde sa largeur d'une ouverture à l'autre. */}
          <ResizablePanel defaultSize={`${100 - largeur}`} minSize="25">
            {tableau}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel
            defaultSize={`${largeur}`}
            minSize="25"
            onResize={(t) => typeof t === 'number' && poserLargeur(Math.round(t))}
          >
            <Peek t={retenu} tous={visibles} fermer={() => setChoisi(null)} />
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        tableau
      )}

      {nouveau && (
        <NouveauTicket
          projets={projets}
          fermer={() => setNouveau(false)}
          cree={() => {
            setNouveau(false)
            charger()
          }}
        />
      )}
    </>
  )
}

function Etiquette({ t }: { t: Ticket }): React.JSX.Element | null {
  if (!t.type) return null
  const m = modele(t.type)
  return (
    <Badge style={{ color: m.teinte, background: `${m.teinte}1A` }} className="border-transparent">
      {m.nom}
    </Badge>
  )
}

function Carte({
  t,
  actif,
  choisir,
}: {
  t: Ticket
  actif: boolean
  choisir: () => void
}): React.JSX.Element {
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={choisir}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && choisir()}
      aria-pressed={actif}
      className={`gap-2 p-3 ${actif ? 'border-primary shadow-md' : ''} ${
        t.bloque ? 'border-dashed bg-transparent shadow-none' : ''
      }`}
    >
      <div className="flex w-full flex-wrap items-center gap-1.5">
        <Etiquette t={t} />
        <code className="font-mono text-[11px] text-muted-foreground">#{t.numero}</code>
        {t.bloque && (
          <Badge variant="secondary" className="font-mono font-normal">
            après #{t.bloquePar.join(', #')}
          </Badge>
        )}
      </div>

      <span className={`text-[13px] font-medium leading-snug ${t.bloque ? 'text-muted-foreground' : ''}`}>
        {t.titre}
      </span>

      {t.avancement && t.avancement.total > 0 && (
        <div className="flex w-full items-center gap-2">
          <Progress value={(t.avancement.faits / t.avancement.total) * 100} className="h-1.5" />
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
            {t.avancement.faits}/{t.avancement.total}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium">{t.projet}</span>
        {t.pr && (
          <Badge variant="secondary" className="font-mono font-normal">
            PR #{t.pr}
          </Badge>
        )}
        {t.criteres && (
          <span className="text-[11px] text-muted-foreground">
            {t.criteres.faits > 0
              ? `${t.criteres.faits}/${t.criteres.total} critères`
              : `${t.criteres.total} critères`}
          </span>
        )}
      </div>
    </Card>
  )
}

function Peek({
  t,
  tous,
  fermer,
}: {
  t: Ticket
  tous: Ticket[]
  fermer: () => void
}): React.JSX.Element {
  const debloque = tous.filter((x) => x.slug === t.slug && x.bloquePar.includes(t.numero))

  return (
    <aside className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
        <span className="truncate font-mono text-xs text-muted-foreground">
          {t.projet} / #{t.numero}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => window.open(t.url)}>
            <ExternalLink />
            Sur GitHub
          </Button>
          <Button variant="ghost" size="icon" onClick={fermer} aria-label="Fermer">
            <X />
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="px-7 py-6">
          <Etiquette t={t} />
          <h2 className="mt-3 text-[22px] font-semibold leading-snug">{t.titre}</h2>

          {t.bloque && (
            <p className="mt-4 rounded-xl border bg-muted px-4 py-3 text-[13px] leading-relaxed">
              Ce ticket ne peut pas démarrer : il attend #{t.bloquePar.join(', #')}.
            </p>
          )}

          <Separator className="my-6" />

          <dl className="flex flex-col gap-0.5">
            <Prop label="Projet" valeur={t.projet} />
            <Prop label="Dépôt" valeur={t.slug} mono />
            {t.avancement && t.avancement.total > 0 && (
              <Prop
                label="Sous-tickets"
                valeur={`${t.avancement.faits} faits sur ${t.avancement.total}`}
              />
            )}
            <Prop label="Labels" valeur={t.labels.join(', ') || '—'} mono />
            <Prop label="Assigné à" valeur={t.assigne ?? '—'} />
            <Prop label="Pull request" valeur={t.pr ? `#${t.pr}` : '—'} mono />
            {t.criteres && (
              <Prop label="Critères" valeur={`${t.criteres.faits} cochés sur ${t.criteres.total}`} />
            )}
            <Prop label="Mis à jour" valeur={new Date(t.majLe).toLocaleString('fr-FR')} />
          </dl>

          {debloque.length > 0 && (
            <>
              <Separator className="my-6" />
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                Débloque, une fois fini
              </div>
              <p className="font-mono text-[13px]">{debloque.map((x) => `#${x.numero}`).join(', ')}</p>
            </>
          )}

          {t.extrait && (
            <>
              <Separator className="my-6" />
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                Extrait
              </div>
              <p className="text-[13px] leading-relaxed">{t.extrait}…</p>
            </>
          )}

          <Card className="mt-6 bg-muted p-4 shadow-none">
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Aucune session n&apos;a encore tourné sur ce ticket. Le terminal et l&apos;arbre des
              sous-agents arrivent ici quand l&apos;app saura lancer un agent.
            </p>
          </Card>
        </div>
      </ScrollArea>
    </aside>
  )
}

function Prop({ label, valeur, mono }: { label: string; valeur: string; mono?: boolean }): React.JSX.Element {
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-2.5 py-1">
      <dt className="w-[116px] shrink-0 text-[13px] text-muted-foreground">{label}</dt>
      <dd className={`min-w-0 break-words text-[13px] ${mono ? 'font-mono text-xs' : ''}`}>{valeur}</dd>
    </div>
  )
}

function Vide({ titre, texte }: { titre: string; texte: string }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">{titre}</h1>
      <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-muted-foreground">{texte}</p>
    </div>
  )
}
