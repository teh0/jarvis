// The project overview's figures: the state of its repo and its fortnight against the one before.
import { cn } from 'cn'
import type { ProjectOverviewData, RepoLink } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { formatTokens } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { RelativeTime } from '@/components/design/misc'
import { Panel, Tile } from '@/components/shell/homeRecap'
import { GitBranch, GitPullRequest, Globe, Rocket, Task, type LucideIcon } from '@/components/design/icons'
import { SectionHeader } from '@/components/ui/section-header'

const DAY = 86_400_000
const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })

/**
 * The repo, one fact a row: its branch, its last commit, its other branches, its open pull requests (GitHub, when it
 * answers), its last delivery to the end of its track and what is on its way.
 */
export function RepoHealth({ overview, branch: known, repo, pending }: { overview: ProjectOverviewData | null; branch: string; repo: RepoLink | null; pending: number }): React.JSX.Element {
  // A main process older than the window reads only the fortnight: its newest commit, the branch the project list knows.
  const head = overview?.head === undefined ? overview?.commits[0] : overview.head
  const branch = overview?.branch || known
  const others = Math.max(0, (overview?.branches ?? 1) - 1)
  const last = overview?.delivery?.last
  return (
    <Panel title={t('overview.repo.title')}>
      <Fact icon={GitBranch} label={t('overview.repo.branch')}>
        <span className="truncate font-mono text-small text-default">{branch || '—'}</span>
        {repo?.accessible && repo.defaultBranch && repo.defaultBranch !== branch && <span className="shrink-0 text-small text-muted">{t('overview.repo.default', { branch: repo.defaultBranch })}</span>}
      </Fact>
      <Fact icon={Task} label={t('overview.repo.head')} wide>
        {head ? (
          <span className="flex min-w-0 flex-col items-end">
            <span className="max-w-full truncate text-body text-default" title={head.subject}>
              {head.subject}
            </span>
            <span className="flex max-w-full items-center gap-1.5 text-small text-muted">
              <span className="font-mono">{head.hash}</span>·<span className="truncate">{head.author}</span>·<RelativeTime date={head.at} className="shrink-0 font-mono" />
            </span>
          </span>
        ) : (
          <span className="text-body text-muted">{overview ? t('overview.repo.noCommit') : '…'}</span>
        )}
      </Fact>
      <Fact icon={GitBranch} label={t('overview.repo.branches')}>
        <span className="font-mono text-small text-default tabular-nums">{overview?.branches === undefined ? '—' : others}</span>
      </Fact>
      {repo?.accessible && repo.openPrs !== null && (
        <Fact icon={GitPullRequest} label={t('overview.repo.prs')}>
          <span className="font-mono text-small text-default tabular-nums">{repo.openPrs}</span>
        </Fact>
      )}
      <Fact icon={Rocket} label={t('overview.repo.delivered')}>
        {last ? (
          <span className="flex min-w-0 items-center gap-1.5 text-small text-default">
            <span className="truncate">{last.stage}</span>·<RelativeTime date={last.at} className="shrink-0 font-mono text-muted" />
          </span>
        ) : (
          <span className="text-body text-muted">{overview?.delivery ? t('overview.repo.never') : '—'}</span>
        )}
      </Fact>
      <Fact icon={Globe} label={t('overview.repo.pending')}>
        {/* the shipments on their way, and those waiting on your yes */}
        <span className={cn('text-body', pending > 0 ? 'font-medium text-warning-text' : 'text-muted')}>{pending > 0 ? t('overview.repo.pendingCount', { count: pending }) : t('overview.repo.pendingNone')}</span>
      </Fact>
    </Panel>
  )
}

function Fact({ icon: Icon, label, wide = false, children }: { icon: LucideIcon; label: string; wide?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-control px-2.5', wide ? 'min-h-14 py-2' : 'h-10')}>
      <Icon className="size-4 shrink-0 text-muted" />
      <span className="shrink-0 text-body text-default">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-2">{children}</span>
    </div>
  )
}

/** « +2 vs 14 j d'avant », grey: more is neither good nor bad here. */
const versus = (now: number, before: number): string =>
  now === before ? t('overview.kpi.same') : t('overview.kpi.delta', { delta: `${now > before ? '+' : '−'}${Math.abs(now - before)}` })

/**
 * The fortnight in four figures against the fortnight before: commits — a bar a day under it when there are some —,
 * tickets shipped, discussions touched, tokens spent.
 */
export function Fortnight({ project, overview, home, discussions }: { project: string; overview: ProjectOverviewData | null; home: HomeData | null; discussions: { updated_at: string }[] }): React.JSX.Element {
  const now = Date.now()
  const commits = overview?.commits ?? []
  const shippedIn = (from: number, to: number): number => (home?.tickets ?? []).filter((x) => x.project === project && x.shippedAt && Date.parse(x.shippedAt) >= from && Date.parse(x.shippedAt) < to).length
  const shipped = shippedIn(now - 14 * DAY, now + DAY)
  const talked = discussions.filter((d) => now - Date.parse(d.updated_at) < 14 * DAY).length
  const tokens = home?.projectTokens?.[project]
  const days = Array.from({ length: 14 }, (_, k) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - 13 + k)
    return d
  })
  const perDay = days.map((d) => commits.filter((c) => new Date(c.at).toDateString() === d.toDateString()).length)
  const top = Math.max(1, ...perDay)
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader>{t('overview.fortnight')}</SectionHeader>
      <div className="grid grid-cols-2 gap-3 @min-[900px]:grid-cols-4">
        <Tile label={t('overview.kpi.commits')} value={String(commits.length)} foot={overview?.before === undefined ? t('overview.kpi.on14') : versus(commits.length, overview.before)}>
          {commits.length > 0 && (
            // A bar a day, the busiest at full height; a day at zero keeps a hairline so the days stay in place.
            <span className="mb-1 flex h-8 items-end gap-[3px]" role="img" aria-label={t('overview.kpi.perDay')}>
              {perDay.map((n, k) => (
                <i
                  key={k}
                  title={`${DAY_LABEL.format(days[k])} : ${t('overview.commits', { count: n })}`}
                  className={cn('flex-1 rounded-t-[3px] rounded-b-[1px]', n > 0 ? 'bg-accent' : 'bg-border-muted')}
                  style={{ height: n > 0 ? `${Math.max(18, (n / top) * 100)}%` : 2 }}
                />
              ))}
            </span>
          )}
        </Tile>
        <Tile label={t('overview.kpi.shipped')} value={String(shipped)} foot={home ? versus(shipped, shippedIn(now - 28 * DAY, now - 14 * DAY)) : t('overview.kpi.on14')} />
        <Tile label={t('overview.kpi.discussions')} value={String(talked)} foot={t('overview.kpi.touched')} />
        <Tile label={t('overview.kpi.tokens')} value={tokens ? formatTokens(tokens) : '0'} foot={t('overview.kpi.on14')} />
      </div>
    </section>
  )
}
