import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { fullDate, relativeTime } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { Tooltip } from '@/components/ui/tooltip'

/**
 * The small building blocks of the language: an identifier, a time, a shortcut.
 * See docs/design/langage.md, 'Formats' and 'Shortcuts'.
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
      className={cn('shrink-0 whitespace-nowrap font-mono text-xs text-muted', className)}
      title={title}
    >
      {children}
    </span>
  )
}

/** One fact of the line: a string, or a string that copies something on a click (a branch, a path). */
export type Fact = string | { text: string; copy: string; title?: string } | null | undefined | false

/**
 * A line of facts in mono grey (langage.md, 'facts beside the claims'): a few machine facts — a project,
 * a branch, a worktree, an id — separated by a middle dot, the count of a diff in its two colours, then the facts
 * that come after it (how long, who works). A fact given with `copy` is a quiet button: a click copies it and the
 * fact says 'Copied' for a moment. Empty facts are skipped; without any, nothing is drawn.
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
  const dot = <span className="shrink-0 text-faint">·</span>
  const one = (f: Exclude<Fact, null | undefined | false | ''>, k: number, first: boolean): React.JSX.Element => (
    <span key={k} className="flex min-w-0 items-center gap-2">
      {!first && dot}
      {typeof f === 'string' ? <span className="truncate" title={f}>{f}</span> : <CopyFact fact={f} />}
    </span>
  )
  return (
    <span className={cn('flex min-w-0 items-center gap-2 font-mono text-xs text-muted', className)}>
      {facts.map((f, k) => one(f, k, k === 0))}
      {diff && (
        <>
          {facts.length > 0 && dot}
          <span className="shrink-0 tabular-nums">
            <span className="text-success-text">+{diff.plus}</span> <span className="text-danger-text">−{diff.minus}</span>
          </span>
        </>
      )}
      {after.map((f, k) => one(f, facts.length + k, facts.length === 0 && !diff && k === 0))}
    </span>
  )
}

/** 'Copied' for a second and a half once something was copied. */
function useCopied(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return [copied, (text) => (window.atelier.copyToClipboard(text), setCopied(true))]
}

/**
 * A reference kept in the background beside the name that leads ('APP-55' after a ticket's '#3'): small, mono, the
 * quietest ink, lighter under the pointer; a click copies it, its tooltip says what it is.
 */
export function QuietRef({ text, label }: { text: string; label: string }): React.JSX.Element | null {
  const [copied, copy] = useCopied()
  if (!text) return null
  return (
    <Tooltip label={label} side="top">
      <Pressable aria-label={`${label} ${text}`} onClick={(e) => (e.stopPropagation(), copy(text))} className="shrink-0 whitespace-nowrap font-mono text-xs text-faint outline-none transition-colors duration-120 hover:text-default focus-visible:text-default">
        {copied ? t('code.copied') : text}
      </Pressable>
    </Tooltip>
  )
}

/** A fact that copies on a click: the text, lighter under the pointer; 'Copied' for a second and a half once clicked. */
function CopyFact({ fact }: { fact: { text: string; copy: string; title?: string } }): React.JSX.Element {
  const [copied, copy] = useCopied()
  return (
    <Pressable
      title={fact.title ?? t('code.copy')}
      onClick={() => copy(fact.copy)}
      className="min-w-0 truncate text-left outline-none transition-colors duration-120 hover:text-default focus-visible:text-default"
    >
      {copied ? t('code.copied') : fact.text}
    </Pressable>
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
      className={cn('shrink-0 whitespace-nowrap text-xs text-muted', className)}
    >
      {relativeTime(date, now)}
    </time>
  )
}
