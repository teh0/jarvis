import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { fullDate, relativeTime } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'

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
      className={cn('shrink-0 whitespace-nowrap font-mono text-small text-muted-foreground', className)}
      title={title}
    >
      {children}
    </span>
  )
}

/** One fact of the line: a string, or a string that copies something on a click (a branch, a path). */
export type Fact = string | { text: string; copy: string; title?: string } | null | undefined | false

/**
 * A line of facts in mono grey (langage.md, « les faits à côté des affirmations »): a few machine facts — a project,
 * a branch, a worktree, an id — separated by a middle dot, the count of a diff in its two colours, then the facts
 * that come after it (how long, who works). A fact given with `copy` is a quiet button: a click copies it and the
 * fact says « Copié » for a moment. Empty facts are skipped; without any, nothing is drawn.
 */
export function Facts({
  items,
  diff = null,
  tail = [],
  className,
}: {
  items: Fact[]
  diff?: { plus: number; minus: number } | null
  /** facts drawn after the diff */
  tail?: Fact[]
  className?: string
}): React.JSX.Element | null {
  const keep = (l: Fact[]): Exclude<Fact, null | undefined | false | ''>[] => l.filter((x): x is Exclude<Fact, null | undefined | false | ''> => (typeof x === 'string' ? x !== '' : !!x && x.text !== ''))
  const facts = keep(items)
  const after = keep(tail)
  if (facts.length === 0 && !diff && after.length === 0) return null
  const dot = <span className="shrink-0 text-[var(--bureau-ink-faint)]">·</span>
  const one = (f: Exclude<Fact, null | undefined | false | ''>, k: number, first: boolean): React.JSX.Element => (
    <span key={k} className="flex min-w-0 items-center gap-2">
      {!first && dot}
      {typeof f === 'string' ? <span className="truncate" title={f}>{f}</span> : <CopyFact fact={f} />}
    </span>
  )
  return (
    <span className={cn('flex min-w-0 items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]', className)}>
      {facts.map((f, k) => one(f, k, k === 0))}
      {diff && (
        <>
          {facts.length > 0 && dot}
          <span className="shrink-0 tabular-nums">
            <span className="text-diff-add-text">+{diff.plus}</span> <span className="text-diff-remove-text">−{diff.minus}</span>
          </span>
        </>
      )}
      {after.map((f, k) => one(f, facts.length + k, facts.length === 0 && !diff && k === 0))}
    </span>
  )
}

/** A fact that copies on a click: the text, lighter under the pointer; « Copié » for a second and a half once clicked. */
function CopyFact({ fact }: { fact: { text: string; copy: string; title?: string } }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <button
      type="button"
      title={fact.title ?? t('code.copy')}
      onClick={() => {
        window.atelier.copyToClipboard(fact.copy)
        setCopied(true)
      }}
      className="min-w-0 truncate text-left outline-none transition-colors duration-120 hover:text-[var(--strong-foreground)] focus-visible:text-[var(--strong-foreground)]"
    >
      {copied ? t('code.copied') : fact.text}
    </button>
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
      className={cn('shrink-0 whitespace-nowrap text-small text-muted-foreground', className)}
    >
      {relativeTime(date, now)}
    </time>
  )
}

/**
 * A keyboard shortcut as key caps (`.bureau-touche`, langage.md « Raccourcis »): `<Shortcut keys="⌘K" />` draws ⌘ and K
 * on two caps; a modifier (⌘ ⌥ ⇧ ⌃) is always on its own; a space makes a second group (« ⌘← ⌘→ »). At the end of a
 * menu line, in a tooltip, in the ⌘K's foot: learnt by being seen, never typed.
 */
export function Shortcut({
  keys,
  className,
}: {
  keys: string
  className?: string
}): React.JSX.Element {
  const groups = keys.trim().split(/\s+/)
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5', className)} aria-label={keys}>
      {groups.map((g, i) => (
        <span key={i} className="inline-flex items-center gap-0.5">
          {(g.match(/[⌘⌥⇧⌃]|[^⌘⌥⇧⌃]+/g) ?? [g]).map((k, j) => (
            <kbd key={j} className="bureau-touche">
              {k}
            </kbd>
          ))}
        </span>
      ))}
    </span>
  )
}
