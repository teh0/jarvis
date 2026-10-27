import { cn } from 'cn'
import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { LogoCells } from '@/components/bureau/logoCells'
import type { Talk } from './lists'

const DAY = 86_400_000

/**
 * Accueil's recap (GLOSSARY.md, « L'écran »): what waits on you, each thing on its row with the verb that leads to it;
 * what I am doing; the week in three big figures. Behind, Jarvis's mark in living cells, calm and faint, as it lived
 * on the old desktop's floor (logoCells.tsx); the words sit on panels, so they read over it.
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

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {/* The mark, behind, in the lower half where the recap seldom reaches: its cells breathe quicker while I work.
          A long recap slides over it on its panels. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-45">
        <LogoCells busy={live} />
      </div>
      <div className="relative h-full overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-8 pt-10 pb-16">
          <p className="text-row text-muted-foreground">{t('shell.recap.lead')}</p>

          <Panel title={t('shell.recap.waiting')} count={waiting.length}>
            {waiting.length === 0 ? (
              <Empty>{t('shell.recap.noneWaiting')}</Empty>
            ) : (
              waiting.map((w) => (
                <Row key={w.key} project={w.project} projectName={w.projectName} onClick={() => onOpen(w.project, w.session)}>
                  <span className="w-[136px] shrink-0 truncate font-semibold text-state-attention-text">{w.verb}</span>
                  <span className="min-w-0 flex-1 truncate text-[var(--strong-foreground)]">{w.title}</span>
                  {w.detail && <span className="max-w-[40%] min-w-0 truncate text-small text-muted-foreground">{w.detail}</span>}
                </Row>
              ))
            )}
          </Panel>

          <Panel title={t('shell.recap.running')} count={running.length}>
            {running.length === 0 ? (
              <Empty>{t('shell.recap.noneRunning')}</Empty>
            ) : (
              running.map((r) => (
                <Row key={r.key} project={r.project} projectName={r.projectName} onClick={() => onOpen(r.project, r.session)}>
                  <i aria-hidden className="size-2 shrink-0 rounded-full bg-state-active" />
                  <span className="min-w-0 flex-1 truncate text-[var(--strong-foreground)]">{r.title}</span>
                  {r.detail && <span className="max-w-[40%] min-w-0 truncate text-small text-muted-foreground">{r.detail}</span>}
                  {r.progress && <span className="shrink-0 font-mono text-small text-muted-foreground">{r.progress}</span>}
                </Row>
              ))
            )}
          </Panel>

          <Panel title={t('shell.recap.week')}>
            <div className="grid grid-cols-3 divide-x divide-shell-hairline py-2">
              <Figure n={shipped} label={t('shell.recap.shipped')} />
              <Figure n={running.length} label={t('shell.recap.working')} />
              <Figure n={waiting.length} label={t('shell.recap.waitingYou')} tone={waiting.length > 0 ? 'attention' : undefined} />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

/** A section of the recap: its title at 600, its count in mono, its rows on a lifted panel with 8 px corners. */
function Panel({ title, count, children }: { title: string; count?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="flex items-baseline gap-2 px-1 text-heading font-semibold text-[var(--strong-foreground)]">
        {title}
        {count !== undefined && count > 0 && <span className="font-mono text-small font-normal text-muted-foreground">{count}</span>}
      </h2>
      <div className="flex flex-col rounded-control border border-shell-hairline bg-shell-main p-1">{children}</div>
    </section>
  )
}

/** A row of the recap: the project's square, then what it says; a click opens it. */
function Row({ project, projectName, onClick, children }: { project: string; projectName: string; onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} title={projectName} className="flex h-10 w-full min-w-0 items-center gap-3 rounded-control px-2.5 text-left text-row transition-colors duration-120 hover:bg-shell-hover">
      <ProjectSquare project={project} name={projectName} size={24} radius="var(--radius-small)" />
      {children}
    </button>
  )
}

function Empty({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="px-2.5 py-2.5 text-row text-muted-foreground">{children}</p>
}

/** A big figure in Martian Mono, its word under it in grey. */
function Figure({ n, label, tone }: { n: number; label: string; tone?: 'attention' }): React.JSX.Element {
  return (
    <span className="flex flex-col gap-1 px-5 py-2">
      <span className={cn('font-display text-display font-medium tabular-nums', tone === 'attention' ? 'text-state-attention-text' : 'text-[var(--strong-foreground)]')}>{n}</span>
      <span className="text-small text-muted-foreground">{label}</span>
    </span>
  )
}
