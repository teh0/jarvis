/**
 * A ticket's PRs: their state and their CI as GitHub reports them, and where they stand together. Pure
 * functions: the main process reads GitHub, these say what it means.
 */

export type PrState = 'OPEN' | 'MERGED' | 'CLOSED'

/** A PR's CI state: empty when it has no checks. */
export type PrCi = 'green' | 'red' | 'running' | ''

type CiCheck = { __typename?: string; status?: string; conclusion?: string | null; state?: string; name?: string; context?: string; detailsUrl?: string; targetUrl?: string }

/** One of a PR's checks as GitHub reports it: its name, where it stands, the page of its run. */
export type PrCheck = { name: string; state: 'green' | 'red' | 'running'; url: string }

/**
 * A PR's CI, from the checks GitHub returns (`statusCheckRollup`): a failure
 * wins, then whatever is still running; green when everything passed.
 */
export function ciOf(checks: CiCheck[] | undefined): PrCi {
  if (!checks || checks.length === 0) return ''
  const FAILURES = ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE']
  const outcome = (c: CiCheck): 'red' | 'running' | 'green' => {
    const v = (c.__typename === 'StatusContext' ? c.state : c.status === 'COMPLETED' ? c.conclusion : 'PENDING') ?? 'PENDING'
    if (FAILURES.includes(v)) return 'red'
    if (['PENDING', 'EXPECTED', 'QUEUED', 'IN_PROGRESS', 'WAITING', 'REQUESTED'].includes(v)) return 'running'
    return 'green'
  }
  const l = checks.map(outcome)
  return l.includes('red') ? 'red' : l.includes('running') ? 'running' : 'green'
}

/** Each check of a PR as GitHub returns it (`statusCheckRollup`): its name, its outcome, its run's page — none guessed. */
export function checksOf(checks: CiCheck[] | undefined): PrCheck[] {
  return (checks ?? []).map((c) => ({ name: c.name ?? c.context ?? '', state: ciOf([c]) as PrCheck['state'], url: c.detailsUrl ?? c.targetUrl ?? '' }))
}

/** The check to look at first: one failing, else one running, else the first; only one GitHub gave a page for. */
export function checkToSee(checks: readonly PrCheck[]): PrCheck | null {
  const l = checks.filter((c) => c.url)
  return l.find((c) => c.state === 'red') ?? l.find((c) => c.state === 'running') ?? l[0] ?? null
}

/**
 * One of a ticket's PRs. A ticket that touches two repos has one in each — the code in the project's, its
 * dashboards in the infra's (Theo, 2026-10-21) —: a ticket holds as many as it needs, never one in place of another.
 */
export type TicketPr = {
  /** `owner/name` on GitHub */
  repo: string
  number: number
  url: string
  /** the last state read back from GitHub; empty before the first reading */
  state: PrState | ''
  ci: PrCi
  /** its checks, as GitHub last reported them */
  checks: PrCheck[]
  /** in the project's own repo: the one the "validate and open the PR" button opens; the others, the session opened with gh */
  own: boolean
}

/** A PR's repo, `owner/name`, read from its URL. */
export function prRepoFromUrl(url: string): string | null {
  return /github\.com\/([^/]+\/[^/]+)\/pull\/\d+/.exec(url)?.[1] ?? null
}

/**
 * Where a ticket's PRs stand together: open while one is still to merge, merged once every one not closed
 * is, closed when all are; '' without any. Never merged before the project's own PR is: an infra PR merged
 * first leaves the ticket's code out of main (Theo, 2026-10-21: shown as merged while none had been opened).
 */
export function prsState(prs: readonly TicketPr[]): PrState | '' {
  if (prs.length === 0) return ''
  const live = prs.filter((p) => p.state !== 'CLOSED')
  if (live.length === 0) return 'CLOSED'
  return live.some((p) => p.own) && live.every((p) => p.state === 'MERGED') ? 'MERGED' : 'OPEN'
}

/** Their CI together, of those still to merge: a red one wins, then one running. */
export function prsCi(prs: readonly TicketPr[]): PrCi {
  const l = prs.filter((p) => p.state !== 'MERGED' && p.state !== 'CLOSED').map((p) => p.ci)
  return l.includes('red') ? 'red' : l.includes('running') ? 'running' : l.includes('green') ? 'green' : ''
}

/** The PR a line shows: the project's own, else the first opened. */
export function mainPr(prs: readonly TicketPr[]): TicketPr | null {
  return prs.find((p) => p.own) ?? prs[0] ?? null
}
