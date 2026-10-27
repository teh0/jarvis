import { cn } from 'cn'
import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { LogoCells } from '@/components/bureau/logoCells'
import { ArrowRight } from '@/components/design/icons'
import { plainText } from '../../../../shared/format'
import type { Talk } from './lists'

const DAY = 86_400_000

/**
 * Accueil's recap (GLOSSARY.md, « L'écran »): my mark in living cells and what I have to say, then what waits on you,
 * each thing on its row with the verb that leads to it; what I am doing; the week in three big figures.
 */
export function HomeRecap({ home, talks, onOpen, now = Date.now() }: { home: HomeData | null; talks: Talk[]; onOpen: (project: string, session: string) => void; now?: number }): React.JSX.Element {
  const asks = talks.filter((d) => d.state === 'asks')
  const waiting = [
    ...(home?.waiting ?? []).map((w) => ({ key: `${w.mission}:${w.kind}:${w.detail}`, project: w.project, projectName: w.projectName, session: w.session, verb: t(`bureau.verb.${w.kind}`), title: w.label, detail: w.detail })),
    // A mission's brain asking without a declared wait: its question all the same.
    ...(home?.missions ?? []).filter((m) => m.status !== 'done' && m.state === 'asks' && !(home?.waiting ?? []).some((w) => w.session === m.session)).map((m) => ({ key: m.id, project: m.project, projectName: m.projectName, session: m.session, verb: t('shell.recap.answer'), title: m.title || t('shell.untitled'), detail: '' })),
    ...asks.map((d) => ({ key: d.session, project: d.project, projectName: d.projectName, session: d.session, verb: t('shell.recap.answer'), title: d.title || t('shell.untitled'), detail: '' })),
  ]
  const busy = (home?.missions ?? []).filter((m) => m.status !== 'done' && m.state !== 'asks' && (m.state === 'working' || m.status === 'running') && !(home?.waiting ?? []).some((w) => w.session === m.session))
  const running = [
    ...busy.map((m) => ({ key: m.id, project: m.project, projectName: m.projectName, session: m.session, title: m.title || t('shell.untitled'), detail: [m.current, m.step && t(`mission.step.${m.step}` as Parameters<typeof t>[0])].filter(Boolean).join(' · '), progress: m.total > 0 ? `${m.shipped}/${m.total}` : '' })),
    ...talks.filter((d) => d.state === 'working').map((d) => ({ key: d.session, project: d.project, projectName: d.projectName, session: d.session, title: d.title || t('shell.untitled'), detail: t('bureau.now.discussion'), progress: '' })),
  ]
  const shipped = (home?.tickets ?? []).filter((x) => x.shipped && x.shippedAt && now - Date.parse(x.shippedAt) < 7 * DAY).length
  const live = running.length > 0

  const hour = new Date(now).getHours()

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-10 px-10 pt-12 pb-16">
        {/* Who speaks: my mark in living cells, its pulse quicker while I work, then what I have to say. */}
        <header className="flex flex-col items-center gap-5 text-center">
          <span aria-hidden className="relative size-[124px] shrink-0">
            <span className="absolute top-1/2 left-1/2 size-[203px] -translate-x-1/2 -translate-y-1/2 scale-[0.61]">
              <LogoCells busy={live} />
            </span>
          </span>
          <span className="flex flex-col gap-1.5">
            <h2 className="text-display font-semibold text-[var(--strong-foreground)]">{t(hour >= 18 || hour < 5 ? 'shell.recap.evening' : 'shell.recap.morning')}</h2>
            <p className="text-reading text-[var(--reading-foreground)]">
              {waiting.length > 0 ? t('shell.recap.waitingSay', { count: waiting.length }) : t('shell.recap.waitingNone')}{' '}
              {running.length > 0 ? t('shell.recap.runningSay', { count: running.length }) : t('shell.recap.runningNone')}
            </p>
          </span>
        </header>

        <Panel title={t('shell.recap.waiting')} count={waiting.length}>
          {waiting.length === 0 ? (
            <Empty>{t('shell.recap.noneWaiting')}</Empty>
          ) : (
            waiting.map((w) => (
              <Row key={w.key} project={w.project} projectName={w.projectName} title={w.title} detail={w.detail || w.projectName} onClick={() => onOpen(w.project, w.session)}>
                {/* The verb that leads there, as a button would say it: the row is the button. */}
                <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-[var(--bureau-ambre-bord)] bg-state-attention-bg px-3 text-body font-medium text-state-attention-text transition-colors duration-120 group-hover:border-state-attention">
                  {w.verb}
                  <ArrowRight className="size-3.5 transition-transform duration-120 group-hover:translate-x-0.5" />
                </span>
              </Row>
            ))
          )}
        </Panel>

        <Panel title={t('shell.recap.running')} count={running.length}>
          {running.length === 0 ? (
            <Empty>{t('shell.recap.noneRunning')}</Empty>
          ) : (
            running.map((r) => (
              <Row key={r.key} project={r.project} projectName={r.projectName} title={r.title} detail={r.detail || r.projectName} onClick={() => onOpen(r.project, r.session)}>
                {r.progress && <span className="shrink-0 font-mono text-small text-muted-foreground">{r.progress}</span>}
                <i aria-hidden className="size-2 shrink-0 animate-pulse rounded-full bg-state-active motion-reduce:animate-none" />
              </Row>
            ))
          )}
        </Panel>

        <section className="flex flex-col gap-3">
          <Title>{t('shell.recap.week')}</Title>
          <div className="grid grid-cols-3 gap-3">
            <Figure n={shipped} label={t('shell.recap.shipped')} />
            <Figure n={running.length} label={t('shell.recap.working')} />
            <Figure n={waiting.length} label={t('shell.recap.waitingYou')} tone={waiting.length > 0 ? 'attention' : undefined} />
          </div>
        </section>
      </div>
    </div>
  )
}

function Title({ children, count }: { children: React.ReactNode; count?: number }): React.JSX.Element {
  return (
    <h3 className="flex items-baseline gap-2 px-1 text-heading font-semibold text-[var(--strong-foreground)]">
      {children}
      {count !== undefined && count > 0 && <span className="font-mono text-small font-normal text-muted-foreground">{count}</span>}
    </h3>
  )
}

/** A section of the recap: its title, its rows on a sunken card with 12 px corners. */
function Panel({ title, count, children }: { title: string; count?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <Title count={count}>{title}</Title>
      <div className="flex flex-col gap-0.5 rounded-card border border-shell-hairline bg-shell-side p-1.5">{children}</div>
    </section>
  )
}

/** A row of the recap: the project's square, what it is and where, then what ends it; a click opens it. */
function Row({ project, projectName, title, detail, onClick, children }: { project: string; projectName: string; title: string; detail: string; onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} title={projectName} className="group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-control px-2.5 py-2 text-left transition-colors duration-120 hover:bg-shell-hover">
      <ProjectSquare project={project} name={projectName} size={32} radius="var(--radius-control)" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-row font-medium text-[var(--strong-foreground)]">{title}</span>
        <span className="truncate text-small text-muted-foreground">{plainText(detail)}</span>
      </span>
      {children}
    </button>
  )
}

function Empty({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="px-2.5 py-3 text-row text-muted-foreground">{children}</p>
}

/** A big figure in Martian Mono on its own card, its word under it in grey. */
function Figure({ n, label, tone }: { n: number; label: string; tone?: 'attention' }): React.JSX.Element {
  return (
    <span className="flex flex-col gap-1 rounded-card border border-shell-hairline bg-shell-side px-5 py-4">
      <span className={cn('font-display text-display font-medium tabular-nums', tone === 'attention' ? 'text-state-attention-text' : 'text-[var(--strong-foreground)]')}>{n}</span>
      <span className="text-body text-muted-foreground">{label}</span>
    </span>
  )
}
