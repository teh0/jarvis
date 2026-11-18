// A PR's result card, live: where it stands on GitHub now, read by the main process with `gh` (main/pr.ts, `prCard`).
import { useEffect, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import type { PrCard as Pr, PrChecks, PrLook } from '../../../../shared/prCard'
import { t } from '../../../../shared/i18n'
import { CheckBold, GitMergeBold, GitPullRequestBold, Loader2, X } from '@/components/ui/icons'
import { DiffStat } from '@/components/ui/diff-stat'
import { CardHead, CardFoot, ThreadCard } from '@/components/conversation/threadCard'
import type { Result } from '@/components/conversation/results'

/** How often a PR still open is read again while its card is on screen; the main process keeps a minute too. */
const EVERY_MS = 60_000

/**
 * The PRs on screen, shared by every card that shows one: read once, then again each minute and when the window comes
 * back in front — a merged one never again, it is final (a closed one can be reopened).
 */
const store = { prs: new Map<string, Pr | null>(), watched: new Map<string, number>(), hearers: new Set<() => void>(), timer: 0 as ReturnType<typeof setInterval> | 0, missed: new Map<string, number>() }
const tell = (): void => store.hearers.forEach((f) => f())
/** A reading GitHub didn't answer is tried again this much later, a few times, before the minute's round. */
const RETRY_MS = 8_000
const read = (url: string, force = false): void => {
  if (store.prs.get(url)?.look === 'merged' || typeof window.atelier.card?.pr !== 'function') return
  void window.atelier.card.pr(url, force).then((pr) => {
    if (!pr) {
      const n = (store.missed.get(url) ?? 0) + 1
      store.missed.set(url, n)
      if (n <= 3) setTimeout(() => store.watched.has(url) && read(url, true), RETRY_MS * n)
    } else store.missed.delete(url)
    // A reading that failed keeps what was known: the card never loses its state to a hiccup.
    if (!pr && store.prs.get(url)) return
    store.prs.set(url, pr)
    tell()
  })
}
const again = (): void => store.watched.forEach((_, url) => read(url, true))
function watch(url: string): () => void {
  store.watched.set(url, (store.watched.get(url) ?? 0) + 1)
  if (!store.prs.has(url)) read(url)
  if (!store.timer) {
    store.timer = setInterval(() => store.watched.forEach((_, u) => read(u)), EVERY_MS)
    window.addEventListener('focus', again)
  }
  return () => {
    const n = (store.watched.get(url) ?? 1) - 1
    if (n > 0) store.watched.set(url, n)
    else store.watched.delete(url)
    if (store.watched.size === 0 && store.timer) {
      clearInterval(store.timer)
      store.timer = 0
      window.removeEventListener('focus', again)
    }
  }
}
const hear = (f: () => void): (() => void) => (store.hearers.add(f), () => void store.hearers.delete(f))

/** A PR as GitHub has it now: undefined while it is first read, null when GitHub can't say. */
export function usePr(url: string): Pr | null | undefined {
  useEffect(() => watch(url), [url])
  return useSyncExternalStore(hear, () => store.prs.get(url))
}

/** Each look's glyph and ink: GitHub's colours — open green, merged purple, closed red, a draft grey. */
const LOOK: Record<PrLook, { icon: typeof GitPullRequestBold; ink: string }> = {
  open: { icon: GitPullRequestBold, ink: 'text-success-text' },
  draft: { icon: GitPullRequestBold, ink: 'text-muted' },
  merged: { icon: GitMergeBold, ink: 'text-pr-merged' },
  closed: { icon: GitPullRequestBold, ink: 'text-danger-text' },
}

/** Its checks in a word: all passed, how many failed, how many still run; nothing without any. */
function Checks({ checks: c }: { checks: PrChecks }): React.JSX.Element | null {
  if (c.total === 0) return null
  const [Icon, ink, word] =
    c.failed > 0 ? [X, 'text-danger-text', t('conversation.card.checksFailed', { count: c.failed })]
    : c.running > 0 ? [Loader2, 'text-muted', t('conversation.card.checksRunning', { count: c.running })]
    : [CheckBold, 'text-success-text', t('conversation.card.checksPassed', { count: c.total })]
  return (
    <span className={cn('flex shrink-0 items-center gap-1 text-xs', ink)}>
      <Icon className={cn('size-3.5', c.running > 0 && c.failed === 0 && 'animate-spin motion-reduce:animate-none')} aria-hidden />
      {word}
    </span>
  )
}

/**
 * A PR's card (Theo, 2026-11-18: « les blocs comme ça peuvent être plus stylés »): its state in GitHub's colour and
 * « Pull request #2 », its checks at the right; its whole title on two lines; its repo and its branches; the bar of its
 * change, its count and its files; « Ouvrir ↗ ». Live — merged while you talk, it says « Fusionnée ». Until GitHub
 * answers, or when it can't, what the call said: the title, the repo, the number.
 */
export function PrResult({ result: r }: { result: Extract<Result, { kind: 'pr' }> }): React.JSX.Element {
  const pr = usePr(r.url)
  const look = pr ? LOOK[pr.look] : null
  return (
    <ThreadCard href={r.url} label={t('conversation.card.openPr', { number: r.number })}>
      <CardHead
        icon={look?.icon ?? GitPullRequestBold}
        ink={look?.ink ?? 'text-muted'}
        word={pr ? t(`conversation.card.prLook.${pr.look}`) : ''}
        kind={t('conversation.card.pr', { number: r.number })}
        end={pr && <Checks checks={pr.checks} />}
      />
      <span className="line-clamp-2 text-md font-medium text-strong">{pr?.title || r.title || t('conversation.card.pr', { number: r.number })}</span>
      <span className="flex min-w-0 items-center gap-3 font-mono text-xs text-muted">
        <span className="shrink-0">{r.repo}</span>
        {pr?.head && (
          <span className="min-w-0 truncate" title={`${pr.head} → ${pr.base}`}>
            {pr.head} <span className="text-faint">→</span> {pr.base}
          </span>
        )}
      </span>
      <CardFoot>{pr && (pr.additions > 0 || pr.deletions > 0) && <DiffStat plus={pr.additions} minus={pr.deletions} files={t('conversation.card.files', { count: pr.files })} />}</CardFoot>
    </ThreadCard>
  )
}
