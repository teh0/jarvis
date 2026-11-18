// Importing a project from GitHub (Theo, 2026-11-18): the person's repos and their organisations' read with `gh`, a
// clone's destination, what `git clone` says while it runs and why it failed. Pure: the main process runs `gh`.

/** A repo on GitHub, as the import's cards show it. */
export type GithubRepo = {
  /** `owner/name` */
  slug: string
  owner: string
  name: string
  description: string
  /** its main language, '' when GitHub has none */
  language: string
  /** its last push, ISO; '' when never */
  pushedAt: string
  private: boolean
  fork: boolean
  archived: boolean
}

/** A repo as the import lists it: its clone on this Mac when there is one, and the project that clone is in. */
export type GithubListed = GithubRepo & { local: string | null; inJarvis: string | null }

/** What the import's GitHub side shows: the repos, or why there are none (no `gh`, signed out, GitHub not answering). */
export type GithubList<R = GithubListed> = { state: 'ok' | 'noGh' | 'signedOut' | 'failed'; login: string; owners: string[]; repos: R[] }

/** What `gh repo list --json` gives for the fields the import asks (`REPO_FIELDS`). */
type RawRepo = {
  nameWithOwner?: string
  name?: string
  owner?: { login?: string }
  description?: string | null
  primaryLanguage?: { name?: string } | null
  pushedAt?: string | null
  isPrivate?: boolean
  isFork?: boolean
  isArchived?: boolean
}

/** The fields the import asks of `gh repo list`. */
export const REPO_FIELDS = 'nameWithOwner,name,owner,description,primaryLanguage,pushedAt,isPrivate,isFork,isArchived'

/** `gh repo list --json REPO_FIELDS`'s output, as cards; what it can't read is left out, never thrown. */
export function parseRepoList(json: string): GithubRepo[] {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  return (raw as RawRepo[]).flatMap((r) => {
    const slug = r?.nameWithOwner ?? ''
    const [owner, name] = slug.split('/')
    if (!owner || !name) return []
    return [
      {
        slug,
        owner: r.owner?.login ?? owner,
        name: r.name ?? name,
        description: (r.description ?? '').trim(),
        language: r.primaryLanguage?.name ?? '',
        pushedAt: r.pushedAt ?? '',
        private: !!r.isPrivate,
        fork: !!r.isFork,
        archived: !!r.isArchived,
      },
    ]
  })
}

/** Several owners' lists in one: each repo once, the last pushed first. */
export function mergeRepoLists(lists: GithubRepo[][]): GithubRepo[] {
  const seen = new Map<string, GithubRepo>()
  for (const r of lists.flat()) if (!seen.has(r.slug.toLowerCase())) seen.set(r.slug.toLowerCase(), r)
  return [...seen.values()].sort((a, b) => b.pushedAt.localeCompare(a.pushedAt))
}

/** A GitHub remote's `owner/name` (https, ssh, scp-like), lowercased to compare; null for any other host. */
export function slugOfRemote(url: string): string | null {
  const m = url.trim().match(/^(?:https?:\/\/(?:[^@/]+@)?|ssh:\/\/(?:[^@/]+@)?|[^@/\s]+@)github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i)
  return m ? `${m[1]}/${m[2]}`.toLowerCase() : null
}

/** The `origin` remote's url in a repo's `.git/config`, or null. */
export function originOf(config: string): string | null {
  let inOrigin = false
  for (const line of config.split('\n')) {
    const section = line.match(/^\s*\[(.+)\]\s*$/)
    if (section) inOrigin = /^remote\s+"origin"$/.test(section[1].trim())
    else if (inOrigin) {
      const url = line.match(/^\s*url\s*=\s*(.+?)\s*$/)
      if (url) return url[1]
    }
  }
  return null
}

/** A name as a folder takes it: its spaces dashed, no slash, no leading dot. */
export const folderName = (name: string): string =>
  name.trim().replace(/[/\\:]+/g, '-').replace(/\s+/g, '-').replace(/^\.+/, '').replace(/-+/g, '-')

/** The root a new folder goes under: `~/Sites` when Jarvis looks there, else its first root, else `~/Sites`. */
export function homeRoot(roots: string[], home: string): string {
  const sites = `${home}/Sites`
  return roots.find((r) => r.replace(/\/+$/, '') === sites)?.replace(/\/+$/, '') ?? roots[0]?.replace(/\/+$/, '') ?? sites
}

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * Where a clone goes by default: under the root new folders go to (`homeRoot`), a repo of the person's own account
 * right in it (`~/Sites/repo`), an organisation's in its folder (`~/Sites/les-ignobles/repo`) — the one already there
 * whatever its case (`existing`, the root's folders), else the organisation's name in lower case.
 */
export function cloneDestination(o: { roots: string[]; home: string; login: string; owner: string; name: string; existing: string[] }): string {
  const root = homeRoot(o.roots, o.home)
  if (o.owner.toLowerCase() === o.login.toLowerCase()) return `${root}/${o.name}`
  const folder = o.existing.find((d) => norm(d) === norm(o.owner)) ?? folderName(o.owner).toLowerCase()
  return `${root}/${folder}/${o.name}`
}

/** Why a clone failed, as the page says it. */
export type CloneFailure = 'auth' | 'exists' | 'network' | 'notFound' | 'other'
/** How a clone ended: its folder, or why not (`detail`: git's last word, any secret blanked). */
export type CloneResult = { ok: true; path: string } | { ok: false; failure: CloneFailure | 'cancelled'; detail: string }

/** `gh repo clone`'s error, read. */
export function cloneFailure(stderr: string): CloneFailure {
  if (/already exists and is not an empty directory/i.test(stderr)) return 'exists'
  if (/could not resolve host|unable to access|timed? ?out|network is unreachable|connection (?:refused|reset)|failed to connect/i.test(stderr)) return 'network'
  if (/authentication failed|could not read username|permission denied|HTTP 40[13]|auth login|not logged in|terminal prompts disabled/i.test(stderr)) return 'auth'
  if (/not found|could not resolve to a repository|HTTP 404/i.test(stderr)) return 'notFound'
  return 'other'
}

/** A text with what could carry a secret blanked: GitHub's tokens, a password in a url. */
export const redact = (text: string): string =>
  text.replace(/\b(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{10,}/g, '•••').replace(/(\/\/[^:/@\s]+):[^@/\s]+@/g, '$1:•••@')

/** Where a clone stands, from git's `--progress` lines: counting, receiving, resolving, checking out, and how far. */
export type CloneStep = { phase: 'counting' | 'receiving' | 'resolving' | 'checkout'; percent: number }

const PHASES: [RegExp, CloneStep['phase']][] = [
  [/^(?:remote: )?(?:Enumerating|Counting|Compressing) objects:\s+(\d+)%/, 'counting'],
  [/^Receiving objects:\s+(\d+)%/, 'receiving'],
  [/^Resolving deltas:\s+(\d+)%/, 'resolving'],
  [/^Updating files:\s+(\d+)%/, 'checkout'],
]

/** One of git's progress lines, read; null for any other. */
export function cloneStep(line: string): CloneStep | null {
  for (const [re, phase] of PHASES) {
    const m = line.trim().match(re)
    if (m) return { phase, percent: Math.min(100, Number(m[1])) }
  }
  return null
}

/** A clone's progress as the window hears it. */
export type CloneProgress = { slug: string; percent: number; phase: CloneStep['phase'] }

/** How far a whole clone is, its phases weighed: receiving is most of it. */
export function clonePercent(s: CloneStep): number {
  const span: Record<CloneStep['phase'], [number, number]> = { counting: [0, 5], receiving: [5, 85], resolving: [85, 95], checkout: [95, 100] }
  const [from, to] = span[s.phase]
  return Math.round(from + ((to - from) * s.percent) / 100)
}
