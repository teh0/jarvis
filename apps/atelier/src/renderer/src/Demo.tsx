import { useEffect, useState } from 'react'
import { ChevronRight, Play } from 'lucide-react'
import { cn } from 'cn'
import { formatDuration } from '../../shared/format'
import { StateLabel, StateIcon, type StateName } from '@/components/langage/etat'
import { RelativeTime } from '@/components/langage/divers'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ordinal, type DemoState, type DemoStepStatus } from '../../shared/demo'

type DemoAttempt = Awaited<ReturnType<Window['atelier']['demo']>>['attempts'][number]

/** L'état d'une tentative, dans le vocabulaire fermé du langage : une icône, un mot. */
const ATTEMPT_STATE: Record<DemoState, { state: StateName; label: string }> = {
  queued: { state: 'en_attente', label: 'En file' },
  running: { state: 'actif', label: 'En cours' },
  passed: { state: 'fini', label: 'Passée' },
  failed: { state: 'erreur', label: 'Échec' },
  blocked: { state: 't_attend', label: 'Bloquée' },
  cancelled: { state: 'arrete', label: 'Annulée' },
}

/** L'issue d'une étape. Celle qui se déroule en ce moment est « En cours ». */
const DEMO_STEP_STATE: Record<DemoStepStatus, { state: StateName; label: string }> = {
  todo: { state: 'en_attente', label: 'À faire' },
  ok: { state: 'fini', label: 'Vérifiée' },
  failed: { state: 'erreur', label: 'Échec' },
  blocked: { state: 't_attend', label: 'Bloquée' },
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
  canLaunch: canLaunch,
}: {
  ticket: string
  /** le ticket a un dossier de travail et sa démo ne tourne pas */
  canLaunch: boolean
}): React.JSX.Element {
  const [d, setD] = useState<{ queueRank: number | null; attempts: DemoAttempt[] } | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [zoomed, setZoomed] = useState<DemoAttempt['steps'][number] | null>(null)
  const [refusal, setRefusal] = useState('')

  useEffect(() => {
    let alive = true
    const read = (): void => {
      void window.atelier.demo(ticket).then((r) => alive && setD(r))
    }
    read()
    const t = setInterval(read, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [ticket])

  const launch = (): void => {
    setRefusal('')
    void window.atelier.startDemo(ticket).then((r) => {
      if (!r.ok) setRefusal(r.reason)
      void window.atelier.demo(ticket).then(setD)
    })
  }

  if (!d) return <p className="px-4 py-3 text-ui text-muted-foreground">Lecture de la démo…</p>

  const [current, ...previous] = d.attempts
  const launchButton =
    canLaunch && current?.state !== 'running' ? (
      <Button size="sm" variant="outline" className="h-6 shrink-0 px-2 text-note" onClick={launch}>
        <Play className="size-3" />
        Lancer la démo maintenant
      </Button>
    ) : null

  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      {!current && (
        // Étroite (écran scindé), la ligne passe le bouton dessous plutôt que de
        // couper le texte mot par mot sous lui.
        <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 text-ui text-muted-foreground">
          <span className="min-w-[14rem] flex-1">
            Pas encore de démo. Elle se lance seule quand le workflow a fini le code.
          </span>
          {launchButton}
        </div>
      )}
      {refusal && <p className="px-4 py-2 text-note text-etat-danger-texte">{refusal}</p>}

      {current && (
        <Attempt
          t={current}
          queueRank={current.state === 'queued' ? d.queueRank : null}
          action={launchButton}
          zoom={setZoomed}
        />
      )}

      {previous.map((t) => (
        <Attempt
          key={t.id}
          t={t}
          queueRank={null}
          collapsed={!expanded[t.id]}
          toggle={() => setExpanded((o) => ({ ...o, [t.id]: !o[t.id] }))}
          zoom={setZoomed}
        />
      ))}

      <Dialog open={zoomed !== null} onOpenChange={(o) => !o && setZoomed(null)}>
        <DialogContent className="max-w-[min(92vw,1100px)] sm:max-w-[min(92vw,1100px)]">
          {zoomed && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="text-page font-semibold">
                  Étape {zoomed.n} · {zoomed.action}
                </DialogTitle>
                <DialogDescription className="text-ui">{zoomed.expected}</DialogDescription>
              </DialogHeader>
              <img
                src={`atelier://demo/${zoomed.id}?v=${encodeURIComponent(zoomed.ended_at ?? '')}`}
                alt={`Capture de l'étape ${zoomed.n}`}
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
function Attempt({
  t,
  queueRank: queueRank,
  action,
  collapsed: collapsed,
  toggle: toggle,
  zoom: zoom,
}: {
  t: DemoAttempt
  queueRank: number | null
  action?: React.ReactNode
  /** les tentatives d'avant sont repliées ; la courante ne l'est jamais */
  collapsed?: boolean
  toggle?: () => void
  zoom: (e: DemoAttempt['steps'][number]) => void
}): React.JSX.Element {
  const e = ATTEMPT_STATE[t.state]
  const label = t.state === 'queued' && queueRank ? `En file, ${ordinal(queueRank)}` : e.label
  const doneCount = t.steps.filter((x) => x.status !== 'todo').length
  const total =
    t.started_at && t.ended_at ? Date.parse(t.ended_at) - Date.parse(t.started_at) : null
  // L'étape qui se déroule : la première à faire, tant que la démo tourne.
  const currentStepId = t.state === 'running' ? t.steps.find((x) => x.status === 'todo')?.id : undefined

  const header = (
    <>
      {toggle && <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', !collapsed && 'rotate-90')} />}
      <span>Tentative {t.attempt}</span>
      <StateLabel state={e.state} label={label} muted />
      {t.steps.length > 0 && (
        <span className="font-mono font-normal tabular-nums text-muted-foreground">
          {doneCount}/{t.steps.length}
        </span>
      )}
      <span className="ml-auto flex items-center gap-3 font-normal">
        {/* Finie : sa durée (la date en info-bulle) ; sinon, depuis quand. Les
            deux côte à côte se lisaient comme deux durées. */}
        {total !== null && Number.isFinite(total) && total > 0 ? (
          <span className="font-mono tabular-nums text-muted-foreground" title={`finie ${t.ended_at ? new Date(t.ended_at).toLocaleString('fr-FR') : ''}`}>
            {formatDuration(total)}
          </span>
        ) : (
          <RelativeTime date={t.started_at ?? t.queued_at} />
        )}
        {action}
      </span>
    </>
  )

  return (
    <section>
      {toggle ? (
        <button
          onClick={toggle}
          aria-expanded={!collapsed}
          className="sticky top-0 z-10 flex h-8 w-full items-center gap-2 border-b bg-muted px-4 text-left text-note font-medium hover:bg-accent"
        >
          {header}
        </button>
      ) : (
        <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4 text-note font-medium">
          {header}
        </h3>
      )}

      {!collapsed && (
        <div className="flex flex-col border-b last:border-b-0">
          {t.reason && (
            <div className="flex min-h-8 items-center gap-2.5 px-4 py-1.5 text-ui">
              <StateIcon state={e.state} muted />
              <span className="text-muted-foreground">{t.reason}</span>
            </div>
          )}
          {t.state === 'running' && t.steps.length === 0 && (
            <p className="px-4 py-2 text-ui text-muted-foreground">
              La session lit le ticket et la fiche du projet, puis écrit son plan de vérification.
            </p>
          )}
          {t.state === 'queued' && (
            <p className="px-4 py-2 text-ui text-muted-foreground">
              Une seule démo tourne à la fois : celle-ci partira dès que la précédente aura fini.
            </p>
          )}
          {t.steps.map((x) => {
            const s = x.id === currentStepId ? { state: 'actif' as StateName, label: 'En cours' } : DEMO_STEP_STATE[x.status]
            return (
              <div
                key={x.id}
                className="grid grid-cols-[104px_16px_minmax(0,1fr)_auto_76px] items-start gap-x-3 px-4 py-1.5 hover:bg-accent/40"
              >
                <span className="flex h-5 items-center">
                  <StateLabel state={s.state} label={s.label} muted />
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
                    onClick={() => zoom(x)}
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
                  {x.duration !== null ? formatDuration(x.duration) : ''}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
