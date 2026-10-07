import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Plus, RefreshCw, X } from 'lucide-react'
import type { Issue, Column, Project } from '../../shared/types'
import { model, type TicketType } from '../../shared/templates'
import type { TicketRow } from '../../shared/entities'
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

type ColumnHead = { id: Column; title: string; tint: string }

const key = (t: Issue): string => `${t.slug}#${t.number}`

/**
 * Le tableau ne montre que des tickets sans parent. Un enfant n'y monte jamais,
 * même exists, même prêt : son parent le children, et c'est le parent qui est
 * l'unité de travail. Un ticket est une pull request.
 */
const topLevel = (tickets: Issue[]): Issue[] => tickets.filter((t) => t.parent === null)

export default function Tickets({
  projects,
  onCapture,
  onResume,
}: {
  projects: Project[]
  onCapture: () => void
  onResume: (t: { id: string; type: TicketType; project: string; session?: string }) => void
}): React.JSX.Element {
  const [drafts, setBrouillons] = useState<TicketRow[]>([])
  const [running, setTournent] = useState<string[]>([])
  const [tickets, setTickets] = useState<Issue[] | null>(null)
  const [columns, setColumns] = useState<ColumnHead[]>([])
  const [filter, setFiltre] = useState<string>('Tous')
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [busy, setOccupe] = useState(false)
  // La width du panneau, en pourcentage, retenue d'une ouverture à l'autre.
  const [width, setLargeur] = useState<number>(() => {
    const garde = Number(localStorage.getItem('atelier:detail'))
    return Number.isFinite(garde) && garde >= 25 && garde <= 75 ? garde : 44
  })
  const setWidth = (l: number): void => {
    setLargeur(l)
    localStorage.setItem('atelier:detail', String(l))
  }

  const load = (): void => {
    setOccupe(true)
    void window.atelier.localTickets().then((l) => setBrouillons(l as TicketRow[]))
    void window.atelier.liveTerminals().then(setTournent)
    Promise.all([window.atelier.tickets(), window.atelier.ticketColumns()])
      .then(([t, c]) => {
        setTickets(t)
        setColumns(c)
      })
      .finally(() => setOccupe(false))
  }

  useEffect(load, [])

  // Une session qui démarre ou s'arrête doit se show sans recharger la page.
  useEffect(() => {
    const t = setInterval(() => {
      void window.atelier.liveTerminals().then(setTournent)
      void window.atelier.localTickets().then((l) => setBrouillons(l as TicketRow[]))
    }, 3000)
    return () => clearInterval(t)
  }, [])

  const visible = useMemo(
    () => (tickets ?? []).filter((t) => filter === 'Tous' || t.project === filter),
    [tickets, filter],
  )
  const cards = useMemo(() => topLevel(visible), [visible])
  const picked = visible.find((t) => key(t) === pickedKey) ?? null
  const ready = cards.filter((t) => t.column === 'pour-agent' && !t.blocked).length

  if (projects.length === 0)
    return (
      <Vide
        title="Les tickets"
        text="Ajoute d'abord un project : les tickets viennent des issues de son dépôt."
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
              {cards.length} exists{cards.length > 1 ? 's' : ''}, dont {ready} qui peu
              {ready > 1 ? 'vent' : 't'} partir tout de suite. Un ticket est une pull request.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={busy}>
              <RefreshCw className={busy ? 'animate-spin' : undefined} />
              {busy ? 'Lecture…' : 'Relire GitHub'}
            </Button>
            <Button size="sm" onClick={onCapture}>
              <Plus />
              Nouveau ticket
              <kbd className="ml-1 rounded border bg-background/20 px-1 font-mono text-[10px] leading-none">
                ⌘N
              </kbd>
            </Button>
          </div>
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          value={filter}
          onValueChange={(v) => v && setFiltre(v)}
          className="mt-5 w-fit"
        >
          {['Tous', ...projects.map((p) => p.name)].map((n) => (
            <ToggleGroupItem key={n} value={n} className="px-4">
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {/* Le tableau prend toute la hauteur qui buffer : sa barre de défilement
          horizontale se pose donc au bottom de la fenêtre, pas sous les cards. */}
      <div className="min-h-0 flex-1 overflow-auto px-7 py-5">
        <div className="flex min-h-full items-stretch gap-3">
          <section className="flex w-[296px] shrink-0 flex-col gap-2.5">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-0.5 pb-1">
              <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em]">
                <span className="size-[7px] shrink-0 rounded-full bg-muted-foreground" />
                <span className="truncate">Brouillons</span>
              </span>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {drafts.length}
              </span>
            </div>
            <div className="flex min-h-[80px] flex-1 flex-col gap-2 rounded-xl bg-muted p-2">
              {drafts.map((b) => (
                <DraftCard
                  key={b.id}
                  b={b}
                  isRunning={running.includes(b.id)}
                  openPanel={() =>
                    onResume({
                      id: b.id,
                      type: b.type,
                      project: b.project,
                      session: b.session || undefined,
                    })
                  }
                />
              ))}
              {drafts.length === 0 && (
                <p className="p-2 text-[12px] leading-relaxed text-muted-foreground">
                  Les tickets capturés ici n&apos;existent pas encore sur GitHub. Ils y arriveront
                  à l&apos;ouverture de leur PR.
                </p>
              )}
            </div>
          </section>

          {columns.map((c) => {
            const inside = cards
              .filter((t) => t.column === c.id)
              .sort((a, b) => Number(a.blocked) - Number(b.blocked) || b.number - a.number)
            return (
              <section key={c.id} className="flex w-[296px] shrink-0 flex-col gap-2.5">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-0.5 pb-1">
                  <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em]">
                    <span className="size-[7px] shrink-0 rounded-full" style={{ background: c.tint }} />
                    <span className="truncate">{c.title}</span>
                  </span>
                  <span className="text-[11px] tabular-nums text-muted-foreground">{inside.length}</span>
                </div>
                <div className="flex min-h-[80px] flex-1 flex-col gap-2 rounded-xl bg-muted p-2">
                  {inside.map((t) => (
                    <IssueCard key={key(t)} t={t} active={key(t) === pickedKey} onPick={() => setPickedKey(key(t))} />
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
      {picked ? (
        <ResizablePanelGroup orientation="horizontal" className="h-full">
          {/* Les tailles en chaîne sont des pourcentages ; en nombre, ce sont
              des pixels. Le panneau garde sa width d'une ouverture à l'autre. */}
          <ResizablePanel defaultSize={`${100 - width}`} minSize="25">
            {tableau}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel
            defaultSize={`${width}`}
            minSize="25"
            onResize={(t) => typeof t === 'number' && setWidth(Math.round(t))}
          >
            <IssueDetail t={picked} all={visible} onClose={() => setPickedKey(null)} />
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        tableau
      )}

    </>
  )
}

function DraftCard({
  b,
  isRunning,
  openPanel,
}: {
  b: TicketRow
  isRunning: boolean
  openPanel: () => void
}): React.JSX.Element {
  const m = model(b.type)
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={openPanel}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openPanel()}
      className="gap-2 p-3"
    >
      <div className="flex w-full flex-wrap items-center gap-1.5">
        <Badge style={{ color: m.tint, background: `${m.tint}1A` }} className="border-transparent">
          {m.name}
        </Badge>
        {isRunning && (
          <Badge variant="outline" className="gap-1.5">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />
            rédaction en cours
          </Badge>
        )}
      </div>
      <span className="text-[13px] font-medium leading-snug">
        {b.title.trim() || <span className="text-muted-foreground">sans title pour l&apos;instant</span>}
      </span>
      <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{b.slug.split('/').pop()}</span>
        {b.state === 'ready' ? 'prêt' : isRunning ? '' : 'en pause'}
      </span>
    </Card>
  )
}

function TypeBadge({ t }: { t: Issue }): React.JSX.Element | null {
  if (!t.type) return null
  const m = model(t.type)
  return (
    <Badge style={{ color: m.tint, background: `${m.tint}1A` }} className="border-transparent">
      {m.name}
    </Badge>
  )
}

function IssueCard({
  t,
  active,
  onPick,
}: {
  t: Issue
  active: boolean
  onPick: () => void
}): React.JSX.Element {
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onPick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick()}
      aria-pressed={active}
      className={`gap-2 p-3 ${active ? 'border-primary shadow-md' : ''} ${
        t.blocked ? 'border-dashed bg-transparent shadow-none' : ''
      }`}
    >
      <div className="flex w-full flex-wrap items-center gap-1.5">
        <TypeBadge t={t} />
        <code className="font-mono text-[11px] text-muted-foreground">#{t.number}</code>
        {t.blocked && (
          <Badge variant="secondary" className="font-mono font-normal">
            après #{t.blockedBy.join(', #')}
          </Badge>
        )}
      </div>

      <span className={`text-[13px] font-medium leading-snug ${t.blocked ? 'text-muted-foreground' : ''}`}>
        {t.title}
      </span>

      {t.progress && t.progress.total > 0 && (
        <div className="flex w-full items-center gap-2">
          <Progress value={(t.progress.done / t.progress.total) * 100} className="h-1.5" />
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
            {t.progress.done}/{t.progress.total}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium">{t.project}</span>
        {t.pr && (
          <Badge variant="secondary" className="font-mono font-normal">
            PR #{t.pr}
          </Badge>
        )}
        {t.criteria && (
          <span className="text-[11px] text-muted-foreground">
            {t.criteria.done > 0
              ? `${t.criteria.done}/${t.criteria.total} critères`
              : `${t.criteria.total} critères`}
          </span>
        )}
      </div>
    </Card>
  )
}

function IssueDetail({
  t,
  all,
  onClose,
}: {
  t: Issue
  all: Issue[]
  onClose: () => void
}): React.JSX.Element {
  const debloque = all.filter((x) => x.slug === t.slug && x.blockedBy.includes(t.number))

  return (
    <aside className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
        <span className="truncate font-mono text-xs text-muted-foreground">
          {t.project} / #{t.number}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => window.open(t.url)}>
            <ExternalLink />
            Sur GitHub
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
            <X />
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="px-7 py-6">
          <TypeBadge t={t} />
          <h2 className="mt-3 text-[22px] font-semibold leading-snug">{t.title}</h2>

          {t.blocked && (
            <p className="mt-4 rounded-xl border bg-muted px-4 py-3 text-[13px] leading-relaxed">
              Ce ticket ne peut pas démarrer : il attend #{t.blockedBy.join(', #')}.
            </p>
          )}

          <Separator className="my-6" />

          <dl className="flex flex-col gap-0.5">
            <Field label="Project" value={t.project} />
            <Field label="Dépôt" value={t.slug} mono />
            {t.progress && t.progress.total > 0 && (
              <Field
                label="Sous-tickets"
                value={`${t.progress.done} done sur ${t.progress.total}`}
              />
            )}
            <Field label="Labels" value={t.labels.join(', ') || '—'} mono />
            <Field label="Assigné à" value={t.assignee ?? '—'} />
            <Field label="Pull request" value={t.pr ? `#${t.pr}` : '—'} mono />
            {t.criteria && (
              <Field label="Critères" value={`${t.criteria.done} cochés sur ${t.criteria.total}`} />
            )}
            <Field label="Mis à jour" value={new Date(t.updatedAt).toLocaleString('fr-FR')} />
          </dl>

          {debloque.length > 0 && (
            <>
              <Separator className="my-6" />
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                Débloque, une fois fini
              </div>
              <p className="font-mono text-[13px]">{debloque.map((x) => `#${x.number}`).join(', ')}</p>
            </>
          )}

          {t.excerpt && (
            <>
              <Separator className="my-6" />
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                Extrait
              </div>
              <p className="text-[13px] leading-relaxed">{t.excerpt}…</p>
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

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }): React.JSX.Element {
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-2.5 py-1">
      <dt className="w-[116px] shrink-0 text-[13px] text-muted-foreground">{label}</dt>
      <dd className={`min-w-0 break-words text-[13px] ${mono ? 'font-mono text-xs' : ''}`}>{value}</dd>
    </div>
  )
}

function Vide({ title, text }: { title: string; text: string }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">{title}</h1>
      <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  )
}
