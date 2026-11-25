// The project overview's repo: its branch, its last commit, its deliveries and its fortnight, compact.
import { cn } from 'cn'
import type { ProjectOverviewData, RepoLink } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { formatTokens } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { RelativeTime } from '@/components/ui/misc'
import { Card } from '@/components/ui/card'
import { Tooltip } from '@/components/ui/tooltip'
import { Commit, Download, GitBranch, Rocket, Activity, type LucideIcon } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { useMainSync, useUpdateMain } from '@/lib/mainSync'
import { SectionHeader } from '@/components/ui/section-header'

const DAY = 86_400_000
const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })

/**
 * The repo in four lines (Theo, 2026-11-17: the last commit's whole message on two lines, cut): its branch with its
 * other branches and open pull requests (GitHub, when it answers); its last commit, its subject alone on one line, the
 * whole message under the pointer; its last delivery and what is on its way; its fourteen days — a bar a day and the
 * figures in one line, against the fortnight before under the pointer.
 */
export function RepoCard({ overview, branch: known, repo, pending, home, project, name, talks }: { overview: ProjectOverviewData | null; branch: string; repo: RepoLink | null; pending: number; home: HomeData | null; project: string; name: string; talks: { updated_at: string }[] }): React.JSX.Element {
  // A main process older than the window reads only the fortnight: its newest commit, the branch the project list knows.
  const head = overview?.head === undefined ? overview?.commits[0] : overview.head
  const branch = overview?.branch || known
  const others = Math.max(0, (overview?.branches ?? 1) - 1)
  const last = overview?.delivery?.last
  const side = [
    others > 0 && t('overview.repo.others', { count: others }),
    repo?.accessible && repo.openPrs !== null && t('overview.repo.prs', { count: repo.openPrs }),
  ].filter((x): x is string => Boolean(x))
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader>{t('overview.repo.title')}</SectionHeader>
      <Card tone="sunken" className="flex flex-col py-1.5">
        <RepoLine icon={GitBranch} label={t('overview.repo.branch')}>
          <span className="min-w-0 truncate font-mono text-xs text-default">{branch || t('overview.repo.noBranch')}</span>
          {repo?.accessible && repo.defaultBranch && repo.defaultBranch !== branch && <span className="shrink-0 text-xs text-muted">{t('overview.repo.default', { branch: repo.defaultBranch })}</span>}
          {side.length > 0 && <span className="ml-auto shrink-0 text-xs text-muted">{side.join(' · ')}</span>}
        </RepoLine>
        <Behind project={project} name={name} />
        <RepoLine icon={Commit} label={t('overview.repo.head')}>
          {head ? (
            <>
              <Tooltip label={<span className="block max-w-[64ch] text-left whitespace-pre-wrap">{messageOf(head)}</span>}>
                <span tabIndex={0} className="min-w-0 flex-1 truncate text-sm text-default outline-none">
                  {head.subject}
                </span>
              </Tooltip>
              <span className="shrink-0 font-mono text-xs text-muted">{head.hash}</span>
              <RelativeTime date={head.at} className="shrink-0 font-mono text-xs text-muted" />
            </>
          ) : (
            <span className="text-sm text-muted">{overview ? t('overview.repo.noCommit') : '…'}</span>
          )}
        </RepoLine>
        <RepoLine icon={Rocket} label={t('overview.repo.delivered')}>
          {last ? (
            <span className="flex min-w-0 items-center gap-1.5 text-sm text-default">
              <span className="truncate">{last.stage}</span>
              <RelativeTime date={last.at} className="shrink-0 font-mono text-xs text-muted" />
            </span>
          ) : (
            <span className="text-sm text-muted">{t('overview.repo.never')}</span>
          )}
          {/* the shipments on their way, and those waiting on your yes */}
          {pending > 0 && <span className="ml-auto shrink-0 text-xs font-medium text-warning-text">{t('overview.repo.pendingCount', { count: pending })}</span>}
        </RepoLine>
        {head && <Fortnight overview={overview} home={home} project={project} talks={talks} />}
      </Card>
    </section>
  )
}

/**
 * The default branch behind its remote (Theo, 2026-11-18: his `main` ten commits behind GitHub, the foundation merged
 * there and not here): a quiet line, how many, and « Mettre à jour » — a fast-forward only, or why not in a toast.
 */
function Behind({ project, name }: { project: string; name: string }): React.JSX.Element | null {
  const sync = useMainSync(project, 60_000)
  const update = useUpdateMain(project, name)
  if (!sync?.remote || sync.behind === 0) return null
  return (
    <RepoLine icon={Download} label={t('mainSync.behindLabel', { base: sync.base })}>
      <span className="min-w-0 flex-1 truncate text-sm text-muted">{t('mainSync.behind', { count: sync.behind, base: sync.base })}</span>
      <Button variant="secondary" size="xs" className="shrink-0" disabled={update.busy} onClick={() => void update.run()}>
        {t('mainSync.updateShort')}
      </Button>
    </RepoLine>
  )
}

/** A commit's whole message, else its subject (a main process older than the window reads no message). */
const messageOf = (c: { subject: string; message?: string }): string => c.message || c.subject

/** A line of the repo: its icon, what it says; its word for what it is said under the pointer and to screen readers. */
function RepoLine({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex h-9 min-w-0 items-center gap-2.5 px-3" aria-label={label}>
      <Icon className="size-4 shrink-0 text-muted" aria-hidden />
      {children}
    </div>
  )
}

/** '+2 vs the 14 days before', grey: more is neither good nor bad here. */
const versus = (now: number, before: number): string =>
  now === before ? t('overview.kpi.same') : t('overview.kpi.delta', { delta: `${now > before ? '+' : '−'}${Math.abs(now - before)}` })

/** The fortnight in one line: a bar a day of commits, then commits, tickets shipped, discussions touched, tokens. */
function Fortnight({ overview, home, project, talks }: { overview: ProjectOverviewData | null; home: HomeData | null; project: string; talks: { updated_at: string }[] }): React.JSX.Element {
  const now = Date.now()
  const commits = overview?.commits ?? []
  const shipped = (home?.tickets ?? []).filter((x) => x.project === project && x.shippedAt && now - Date.parse(x.shippedAt) < 14 * DAY).length
  const talked = talks.filter((d) => now - Date.parse(d.updated_at) < 14 * DAY).length
  const tokens = home?.projectTokens?.[project] ?? 0
  const days = Array.from({ length: 14 }, (_, k) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - 13 + k)
    return d
  })
  const perDay = days.map((d) => commits.filter((c) => new Date(c.at).toDateString() === d.toDateString()).length)
  const top = Math.max(1, ...perDay)
  // The commits always, the rest when there is some; all four, against the fortnight before, under the pointer.
  const figures: [number, string][] = [
    [1, t('overview.commits', { count: commits.length })],
    [shipped, t('overview.kpi.shipped', { count: shipped })],
    [talked, t('overview.kpi.discussions', { count: talked })],
    [tokens, t('overview.kpi.tokens', { tokens: formatTokens(tokens) })],
  ]
  const all = figures.map(([, f]) => f).join(' · ')
  return (
    <RepoLine icon={Activity} label={t('overview.fortnight')}>
      {/* A bar a day, the busiest at full height; a day at zero keeps a tick the eye catches, so the fortnight reads
          as fourteen days and not a lone bar (Theo, 2026-11-25: « l'affichage des commits semble cassé »). */}
      <span className="flex h-4 w-18 shrink-0 items-end gap-px" role="img" aria-label={t('overview.kpi.perDay')}>
        {perDay.map((n, k) => (
          <i key={k} title={`${DAY_LABEL.format(days[k])} : ${t('overview.commits', { count: n })}`} className={cn('ov-bar flex-1 rounded-t-[1px]', n > 0 ? 'bg-text-muted' : 'bg-border-strong')} style={{ height: n > 0 ? `${Math.max(30, (n / top) * 100)}%` : 2, '--k': k } as React.CSSProperties} />
        ))}
      </span>
      <Tooltip
        label={
          <span className="flex flex-col">
            <span>{`${all} ${t('overview.kpi.on14')}`}</span>
            {overview?.before !== undefined && <span className="text-muted">{t('overview.kpi.commitsVersus', { versus: versus(commits.length, overview.before) })}</span>}
          </span>
        }
      >
        <span tabIndex={0} className="min-w-0 truncate text-xs text-muted outline-none">
          {figures
            .filter(([n]) => n > 0)
            .map(([, f]) => f)
            .join(' · ')}
        </span>
      </Tooltip>
    </RepoLine>
  )
}
