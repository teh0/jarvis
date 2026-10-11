import { useEffect, useState } from 'react'
import { ChevronRight, Play } from 'lucide-react'
import { cn } from 'cn'
import { duree } from '../../shared/format'
import { Etat, IconeEtat, type NomEtat } from '@/components/langage/etat'
import { TempsRelatif } from '@/components/langage/divers'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ordinal, type EtatDemo, type StatutEtape } from '../../shared/demo'

type TentativeDemo = Awaited<ReturnType<Window['atelier']['demo']>>['tentatives'][number]

/** L'état d'une tentative, dans le vocabulaire fermé du langage : une icône, un mot. */
const ETAT_TENTATIVE: Record<EtatDemo, { etat: NomEtat; mot: string }> = {
  queued: { etat: 'en_attente', mot: 'En file' },
  running: { etat: 'actif', mot: 'En cours' },
  passed: { etat: 'fini', mot: 'Passée' },
  failed: { etat: 'erreur', mot: 'Échec' },
  blocked: { etat: 't_attend', mot: 'Bloquée' },
  cancelled: { etat: 'arrete', mot: 'Annulée' },
}

/** L'issue d'une étape. Celle qui se déroule en ce moment est « En cours ». */
const ETAT_ETAPE: Record<StatutEtape, { etat: NomEtat; mot: string }> = {
  todo: { etat: 'en_attente', mot: 'À faire' },
  ok: { etat: 'fini', mot: 'Vérifiée' },
  failed: { etat: 'erreur', mot: 'Échec' },
  blocked: { etat: 't_attend', mot: 'Bloquée' },
}

/**
 * L'onglet Démo d'un ticket (décision 015) : la tentative courante en lignes
 * d'étape — l'état, le geste, l'attendu, la durée, la capture —, puis les
 * tentatives d'avant, repliées. Les captures viennent de la base
 * (`atelier://demo/<étape>`), et s'agrandissent au clic.
 *
 * Pendant la démo, l'appareil reste dans son onglet à côté : on la regarde se
 * faire, et on peut toucher.
 */
export default function Demo({
  ticket,
  peutLancer,
}: {
  ticket: string
  /** le ticket a un dossier de travail et sa démo ne tourne pas */
  peutLancer: boolean
}): React.JSX.Element {
  const [d, setD] = useState<{ rang: number | null; tentatives: TentativeDemo[] } | null>(null)
  const [ouvertes, setOuvertes] = useState<Record<number, boolean>>({})
  const [agrandie, setAgrandie] = useState<TentativeDemo['etapes'][number] | null>(null)
  const [refus, setRefus] = useState('')

  useEffect(() => {
    let vif = true
    const lire = (): void => {
      void window.atelier.demo(ticket).then((r) => vif && setD(r))
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [ticket])

  const lancer = (): void => {
    setRefus('')
    void window.atelier.lancerDemo(ticket).then((r) => {
      if (!r.ok) setRefus(r.raison)
      void window.atelier.demo(ticket).then(setD)
    })
  }

  if (!d) return <p className="px-4 py-3 text-ui text-muted-foreground">Lecture de la démo…</p>

  const [courante, ...avant] = d.tentatives
  const bouton =
    peutLancer && courante?.state !== 'running' ? (
      <Button size="sm" variant="outline" className="h-6 shrink-0 px-2 text-note" onClick={lancer}>
        <Play className="size-3" />
        Lancer la démo maintenant
      </Button>
    ) : null

  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      {!courante && (
        // Étroite (écran scindé), la ligne passe le bouton dessous plutôt que de
        // couper le texte mot par mot sous lui.
        <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 text-ui text-muted-foreground">
          <span className="min-w-[14rem] flex-1">
            Pas encore de démo. Elle se lance seule quand le workflow a fini le code.
          </span>
          {bouton}
        </div>
      )}
      {refus && <p className="px-4 py-2 text-note text-etat-danger-texte">{refus}</p>}

      {courante && (
        <Tentative
          t={courante}
          rang={courante.state === 'queued' ? d.rang : null}
          action={bouton}
          agrandir={setAgrandie}
        />
      )}

      {avant.map((t) => (
        <Tentative
          key={t.id}
          t={t}
          rang={null}
          replie={!ouvertes[t.id]}
          basculer={() => setOuvertes((o) => ({ ...o, [t.id]: !o[t.id] }))}
          agrandir={setAgrandie}
        />
      ))}

      <Dialog open={agrandie !== null} onOpenChange={(o) => !o && setAgrandie(null)}>
        <DialogContent className="max-w-[min(92vw,1100px)] sm:max-w-[min(92vw,1100px)]">
          {agrandie && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="text-page font-semibold">
                  Étape {agrandie.n} · {agrandie.action}
                </DialogTitle>
                <DialogDescription className="text-ui">{agrandie.expected}</DialogDescription>
              </DialogHeader>
              <img
                src={`atelier://demo/${agrandie.id}?v=${encodeURIComponent(agrandie.ended_at ?? '')}`}
                alt={`Capture de l'étape ${agrandie.n}`}
                className="max-h-[72vh] w-full rounded border bg-muted object-contain"
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </ScrollArea>
  )
}

/** Une tentative : un en-tête collant de 32 px, puis ses étapes (sauf repliée). */
function Tentative({
  t,
  rang,
  action,
  replie,
  basculer,
  agrandir,
}: {
  t: TentativeDemo
  rang: number | null
  action?: React.ReactNode
  /** les tentatives d'avant sont repliées ; la courante ne l'est jamais */
  replie?: boolean
  basculer?: () => void
  agrandir: (e: TentativeDemo['etapes'][number]) => void
}): React.JSX.Element {
  const e = ETAT_TENTATIVE[t.state]
  const mot = t.state === 'queued' && rang ? `En file, ${ordinal(rang)}` : e.mot
  const faites = t.etapes.filter((x) => x.status !== 'todo').length
  const total =
    t.started_at && t.ended_at ? Date.parse(t.ended_at) - Date.parse(t.started_at) : null
  // L'étape qui se déroule : la première à faire, tant que la démo tourne.
  const courante = t.state === 'running' ? t.etapes.find((x) => x.status === 'todo')?.id : undefined

  const titre = (
    <>
      {basculer && <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', !replie && 'rotate-90')} />}
      <span>Tentative {t.attempt}</span>
      <Etat etat={e.etat} libelle={mot} neutre />
      {t.etapes.length > 0 && (
        <span className="font-mono font-normal tabular-nums text-muted-foreground">
          {faites}/{t.etapes.length}
        </span>
      )}
      <span className="ml-auto flex items-center gap-3 font-normal">
        {/* Finie : sa durée (la date en info-bulle) ; sinon, depuis quand. Les
            deux côte à côte se lisaient comme deux durées. */}
        {total !== null && Number.isFinite(total) && total > 0 ? (
          <span className="font-mono tabular-nums text-muted-foreground" title={`finie ${t.ended_at ? new Date(t.ended_at).toLocaleString('fr-FR') : ''}`}>
            {duree(total)}
          </span>
        ) : (
          <TempsRelatif date={t.started_at ?? t.queued_at} />
        )}
        {action}
      </span>
    </>
  )

  return (
    <section>
      {basculer ? (
        <button
          onClick={basculer}
          aria-expanded={!replie}
          className="sticky top-0 z-10 flex h-8 w-full items-center gap-2 border-b bg-muted px-4 text-left text-note font-medium hover:bg-accent"
        >
          {titre}
        </button>
      ) : (
        <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4 text-note font-medium">
          {titre}
        </h3>
      )}

      {!replie && (
        <div className="flex flex-col border-b last:border-b-0">
          {t.reason && (
            <div className="flex min-h-8 items-center gap-2.5 px-4 py-1.5 text-ui">
              <IconeEtat etat={e.etat} neutre />
              <span className="text-muted-foreground">{t.reason}</span>
            </div>
          )}
          {t.state === 'running' && t.etapes.length === 0 && (
            <p className="px-4 py-2 text-ui text-muted-foreground">
              La session lit le ticket et la fiche du projet, puis écrit son plan de vérification.
            </p>
          )}
          {t.state === 'queued' && (
            <p className="px-4 py-2 text-ui text-muted-foreground">
              Une seule démo tourne à la fois : celle-ci partira dès que la précédente aura fini.
            </p>
          )}
          {t.etapes.map((x) => {
            const s = x.id === courante ? { etat: 'actif' as NomEtat, mot: 'En cours' } : ETAT_ETAPE[x.status]
            return (
              <div
                key={x.id}
                className="grid grid-cols-[104px_16px_minmax(0,1fr)_auto_76px] items-start gap-x-3 px-4 py-1.5 hover:bg-accent/40"
              >
                <span className="flex h-5 items-center">
                  <Etat etat={s.etat} libelle={s.mot} neutre />
                </span>
                <span className="flex h-5 items-center font-mono text-note text-muted-foreground tabular-nums">
                  {x.n}
                </span>
                <div className="min-w-0 py-px">
                  <p className="text-ui leading-5">{x.action}</p>
                  <p className="text-note text-muted-foreground">
                    <span className="text-trait">Attendu</span> {x.expected}
                  </p>
                  {x.note && (
                    <p className={cn('text-note', x.status === 'failed' ? 'text-etat-danger-texte' : 'text-muted-foreground')}>
                      <span className="text-trait">Vu</span> {x.note}
                    </p>
                  )}
                </div>
                {x.screenshot ? (
                  <button
                    onClick={() => agrandir(x)}
                    title="Agrandir la capture"
                    className="overflow-hidden rounded border bg-muted outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <img
                      src={`atelier://demo/${x.id}?v=${encodeURIComponent(x.ended_at ?? '')}`}
                      alt={`Capture de l'étape ${x.n}`}
                      className="h-12 w-16 object-cover object-top"
                    />
                  </button>
                ) : (
                  <span className="w-16" />
                )}
                <span className="flex h-5 items-center justify-end whitespace-nowrap font-mono text-note tabular-nums text-muted-foreground">
                  {x.duree !== null ? duree(x.duree) : ''}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
