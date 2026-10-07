import { useEffect, useState } from 'react'
import { PanelRight, LoaderCircle, PauseCircle, CheckCircle2, MessageCircleQuestion } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PHASES, type TicketPhase, type TicketRow } from '../../shared/entities'
import type { TicketType } from '../../shared/templates'

type Live = {
  id: string
  ticket: string
  phase: TicketPhase
  started_at: string
  title: string
  slug: string
  project: string
  type: TicketType
  running: boolean
}

/** « 4 min », « 2 h 10 » — la durée qu'on lit d'un coup d'œil, pas une horloge. */
function since(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return `${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

/**
 * Ce qui tourne, tous tickets confondus.
 *
 * Elle reste visible quand la page d'un ticket couvre le reste : c'est tout son
 * intérêt. On travaille sur un ticket sans perdre de vue les autres — le défaut
 * qu'on reprochait au terminal n'était pas la profondeur, c'était de ne jamais
 * voir l'ensemble.
 */
export default function LiveDrawer({
  open,
  onToggle,
  onOpenTicket,
}: {
  open: boolean
  onToggle: () => void
  onOpenTicket: (t: {
    id: string
    type: TicketType
    project: string
    phase: TicketPhase
  }) => void
}): React.JSX.Element {
  const [sessions, setSessions] = useState<Live[]>([])
  const [done, setDone] = useState<TicketRow[]>([])
  const [waiting, setWaiting] = useState<
    { ticket: string; qid: string; count: number; header: string; title: string; slug: string
      project: string; type: TicketType; phase: TicketPhase }[]
  >([])

  // Un battement régulier : rien ne nous prévient qu'une session s'est arrêtée,
  // et une durée qui ne bouge pas ment au bout de dix secondes.
  useEffect(() => {
    let vivant = true
    const lire = (): void => {
      void window.atelier.liveSessions().then((d) => {
        if (!vivant) return
        setSessions(d.sessions)
        setDone(d.done)
        setWaiting(d.waiting)
      })
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vivant = false
      clearInterval(t)
    }
  }, [])

  const running = sessions.filter((s) => s.running)
  const paused = sessions.filter((s) => !s.running)

  if (!open)
    return (
      <aside className="flex w-11 shrink-0 flex-col items-center gap-2 border-l bg-card py-3">
        <Button variant="ghost" size="icon" onClick={onToggle} title="Ouvrir le panneau">
          <PanelRight className="size-4" />
        </Button>
        {waiting.length > 0 ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-amber-500 text-[11px] font-medium text-white">
            {waiting.length}
          </span>
        ) : (
          running.length > 0 && (
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-medium text-primary-foreground">
              {running.length}
            </span>
          )
        )}
      </aside>
    )

  return (
    <aside className="flex w-[264px] shrink-0 flex-col border-l bg-card">
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2.5">
        <span className="text-[12px] font-medium text-muted-foreground">Ce qui tourne</span>
        <Button variant="ghost" size="icon" onClick={onToggle} title="Replier le panneau">
          <PanelRight className="size-4" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {/* Ce qui bloque quelqu'un passe en premier. L'ambre garde son seul rôle :
            ce qui attend une décision de toi. */}
        {waiting.length > 0 && (
          <Section title="On t'attend" vide="">
            {waiting.map((w) => (
              <Row
                key={w.qid}
                title={w.title || 'Sans titre'}
                detail={w.count > 1 ? `${w.count} questions · ${w.header}` : w.header || 'une question'}
                slug={w.slug}
                icon={<MessageCircleQuestion className="size-3.5 shrink-0 text-amber-500" />}
                onClick={() =>
                  onOpenTicket({ id: w.ticket, type: w.type, project: w.project, phase: w.phase })
                }
              />
            ))}
          </Section>
        )}

        <Section title="En cours" vide="Aucune session.">
          {running.map((s) => (
            <Row
              key={s.id}
              title={s.title || 'Sans titre'}
              detail={`${PHASES[s.phase]} · ${since(s.started_at)}`}
              slug={s.slug}
              icon={<LoaderCircle className="size-3.5 shrink-0 animate-spin text-primary" />}
              onClick={() =>
                onOpenTicket({ id: s.ticket, type: s.type, project: s.project, phase: s.phase })
              }
            />
          ))}
        </Section>

        {paused.length > 0 && (
          <Section title="En pause" vide="">
            {paused.map((s) => (
              <Row
                key={s.id}
                title={s.title || 'Sans titre'}
                detail={`${PHASES[s.phase]} · reprenable`}
                slug={s.slug}
                icon={<PauseCircle className="size-3.5 shrink-0 text-muted-foreground" />}
                onClick={() =>
                  onOpenTicket({ id: s.ticket, type: s.type, project: s.project, phase: s.phase })
                }
              />
            ))}
          </Section>
        )}

        {done.length > 0 && (
          <Section title="Fini aujourd'hui" vide="">
            {done.map((t) => (
              <Row
                key={t.id}
                title={t.title || 'Sans titre'}
                detail={t.pr !== null ? `PR #${t.pr}` : 'fini'}
                slug={t.slug}
                icon={<CheckCircle2 className="size-3.5 shrink-0 text-muted-foreground" />}
                onClick={() =>
                  onOpenTicket({
                    id: t.id,
                    type: t.type as TicketType,
                    project: t.project,
                    phase: t.phase,
                  })
                }
              />
            ))}
          </Section>
        )}
      </div>
    </aside>
  )
}

function Section({
  title,
  vide,
  children,
}: {
  title: string
  vide: string
  children: React.ReactNode
}): React.JSX.Element {
  const empty = Array.isArray(children) && children.length === 0
  return (
    <div className="mb-3">
      <p className="px-1.5 pb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground/70">
        {title}
      </p>
      {empty ? (
        vide ? (
          <p className="px-1.5 text-[12px] text-muted-foreground/60">{vide}</p>
        ) : null
      ) : (
        <div className="flex flex-col gap-0.5">{children}</div>
      )}
    </div>
  )
}

function Row({
  title,
  detail,
  slug,
  icon,
  onClick,
}: {
  title: string
  detail: string
  slug: string
  icon: React.ReactNode
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-start gap-2 rounded-md px-1.5 py-1.5 text-left hover:bg-accent"
      title={slug}
    >
      <span className="mt-0.5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-snug">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{detail}</span>
      </span>
    </button>
  )
}
