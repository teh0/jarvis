import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { fullDate, relativeTime } from '../../../../shared/format'

/**
 * The small building blocks of the language: an identifier, a time, a shortcut.
 * See docs/design/langage.md, « Formats » and « Raccourcis ».
 */

/** A machine identifier — "BAS-12", a hash, a branch — in mono. */
export function Ident({
  children,
  className,
  title,
}: {
  children: React.ReactNode
  className?: string
  title?: string
}): React.JSX.Element | null {
  if (children === '' || children === null || children === undefined) return null
  return (
    <span
      className={cn('shrink-0 whitespace-nowrap font-mono text-note text-muted-foreground', className)}
      title={title}
    >
      {children}
    </span>
  )
}

/**
 * A line of facts in mono grey (langage.md, « les faits à côté des affirmations »): a few machine facts — a project,
 * a branch, a worktree, an id — separated by a middle dot, and at the end the count of a diff in its two colours.
 * Empty facts are skipped; without any, nothing is drawn.
 */
export function Facts({
  items,
  diff = null,
  className,
}: {
  items: (string | null | undefined | false)[]
  diff?: { plus: number; minus: number } | null
  className?: string
}): React.JSX.Element | null {
  const facts = items.filter((x): x is string => typeof x === 'string' && x !== '')
  if (facts.length === 0 && !diff) return null
  return (
    <span className={cn('flex min-w-0 items-center gap-2 font-mono text-note text-[var(--bureau-encre-douce)]', className)}>
      {facts.map((f, k) => (
        <span key={k} className="flex min-w-0 items-center gap-2">
          {k > 0 && <span className="text-[var(--bureau-encre-pale)]">·</span>}
          <span className="truncate" title={f}>{f}</span>
        </span>
      ))}
      {diff && (
        <>
          {facts.length > 0 && <span className="text-[var(--bureau-encre-pale)]">·</span>}
          <span className="shrink-0 tabular-nums">
            <span className="text-diff-ajout-texte">+{diff.plus}</span> <span className="text-diff-retrait-texte">−{diff.minus}</span>
          </span>
        </>
      )}
    </span>
  )
}

/**
 * One clock shared by every relative time on screen: a single timer, one
 * update every half minute — the format never goes below the minute.
 */
let subscribers = new Set<(n: number) => void>()
let timer: ReturnType<typeof setInterval> | null = null
function useNow(): number {
  const [n, setN] = useState(() => Date.now())
  useEffect(() => {
    subscribers.add(setN)
    if (!timer) timer = setInterval(() => subscribers.forEach((f) => f(Date.now())), 30_000)
    return () => {
      subscribers.delete(setN)
      if (subscribers.size === 0 && timer) {
        clearInterval(timer)
        timer = null
        subscribers = new Set()
      }
    }
  }, [])
  return n
}

/** "4 min", with the full date as a tooltip (Primer RelativeTime). */
export function RelativeTime({
  date,
  className,
}: {
  date: string
  className?: string
}): React.JSX.Element {
  const now = useNow()
  return (
    <time
      dateTime={date}
      title={fullDate(date)}
      className={cn('shrink-0 whitespace-nowrap text-note text-muted-foreground', className)}
    >
      {relativeTime(date, now)}
    </time>
  )
}

/**
 * A keyboard shortcut, key by key: `<Shortcut keys="⌘K" />`.
 * Modifier keys (⌘ ⌥ ⇧ ⌃) split off on their own.
 */
export function Shortcut({
  keys,
  className,
}: {
  keys: string
  className?: string
}): React.JSX.Element {
  const keyList = keys.match(/[⌘⌥⇧⌃↵]|[^⌘⌥⇧⌃↵]+/g) ?? []
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-0.5', className)} aria-label={keys}>
      {keyList.map((t, i) => (
        <kbd
          key={i}
          className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-none border border-current/15 bg-current/[0.06] px-1 font-sans text-micro leading-none opacity-80"
        >
          {t}
        </kbd>
      ))}
    </span>
  )
}
