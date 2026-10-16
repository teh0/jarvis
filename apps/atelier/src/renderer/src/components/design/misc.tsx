import { useEffect, useState } from 'react'
import { Check, Copy } from '@/components/design/icons'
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
      className={cn('shrink-0 whitespace-nowrap font-mono text-note text-muted-foreground', className)}
      title={title}
    >
      {children}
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

/**
 * An identifier copied in one click — a branch, a hash, a path. The text stays
 * in mono; the copy icon only shows on hover, and « Copié » replaces the text
 * for a second to say it's done.
 */
export function Copyable({
  text,
  children,
  className,
  title,
}: {
  text: string
  children?: React.ReactNode
  className?: string
  title?: string
}): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        window.atelier.copyToClipboard(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1000)
      }}
      title={title ?? t('design.misc.copy', { text })}
      className={cn(
        'group/copie inline-flex min-w-0 items-center gap-1 rounded-none px-1 font-mono text-note text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
        className,
      )}
    >
      <span className="min-w-0 truncate">{copied ? t('design.misc.copied') : (children ?? text)}</span>
      {copied ? (
        <Check className="size-3 shrink-0" aria-hidden />
      ) : (
        <Copy className="size-3 shrink-0 opacity-0 group-hover/copie:opacity-100" aria-hidden />
      )}
    </button>
  )
}
