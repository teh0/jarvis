import { useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { rowStates } from '@/components/ui/row'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Check, type LucideIcon } from '@/components/ui/icons'
import { Count } from '@/components/ui/pill'
import { StateDot } from '@/components/ui/state-dot'
import { Kbd } from '@/components/ui/kbd'

/**
 * The installer's frame (langage.md, 'The installer'; Theo kept the setup program's structure — it needs more
 * steps — and dropped its era clothes): a header band of 44 px with the title and one grey fact ('step
 * 3 / 8'), every step listed at the left in the project window's column — rows of 36 px, the number on a 20 px cap,
 * the current one on the lifted surface at 500, the done ones grey with a check in the cap's place, the ones to come
 * pale, an amber dot on the step that waits on you —, the page at the right under its title (`heading-lg` 600) and its
 * lead, and a footer under a rule: what happens next in grey at the left, 'Previous' and 'Next' (the one
 * filled button, its ↩ on a cap) at the right.
 */

export type StepLook = 'done' | 'current' | 'later'
export type InstallerStep = {
  name: string
  look: StepLook
  /** a question waits on you at this step: the amber dot */
  waiting?: boolean
  /** a done step you can go back to */
  onGo?: () => void
}

export function InstallerFrame({
  title,
  steps,
  heading,
  lead,
  hint,
  children,
  aside,
  left,
  buttons,
  onEnter,
  onEscape,
  bare = false,
  column,
  className,
}: {
  /** in the steps' place: a workflow's phases (`FlowColumn`); false, no column at all */
  column?: React.ReactNode
  /** the page is a conversation: no margin, no scroll of its own, it fills the space */
  bare?: boolean
  /** 'New project', 'Import a project' */
  title: string
  /** the pages of the tunnel, when there is no `column` */
  steps?: InstallerStep[]
  /** the step's title, in the strong ink; none on the welcome and the end */
  heading?: string
  lead?: React.ReactNode
  /** what happens next, in grey at the footer's left */
  hint?: string
  children: React.ReactNode
  /** beside the page: the conversation */
  aside?: React.ReactNode
  /** after the hint: 'Talk to Jarvis' */
  left?: React.ReactNode
  buttons: React.ReactNode
  /** ↩ outside a field, ⌘↩ anywhere: 'Next' */
  onEnter?: () => void
  onEscape?: () => void
  className?: string
}): React.JSX.Element {
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.defaultPrevented) return
    if (e.key === 'Escape' && onEscape) {
      e.preventDefault()
      return onEscape()
    }
    if (e.key !== 'Enter' || !onEnter || e.shiftKey) return
    const el = e.target as HTMLElement
    const inField = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON' || el.isContentEditable
    if (inField && !(e.metaKey || e.ctrlKey)) return
    e.preventDefault()
    onEnter()
  }
  return (
    <div className={cn('flex h-full min-h-0 flex-1 flex-col bg-surface-high text-default', className)} aria-label={title} onKeyDown={onKeyDown}>
      <div className="flex min-h-0 flex-1">
        {column ?? <InstallerColumn steps={steps ?? []} />}
        <div className="flex min-w-0 flex-1 flex-col">
          {bare ? (
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-7 py-10">
            {/* One narrow column in the middle, as Linear's onboarding: never a page stuck to its left. */}
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
              {(heading || lead) && (
                <div className="flex flex-col gap-1.5">
                  {heading && <h2 className="heading-lg text-strong">{heading}</h2>}
                  {lead && <p className="max-w-[64ch] text-sm text-muted">{lead}</p>}
                </div>
              )}
              {children}
            </div>
          </div>
          )}
        </div>
        {aside}
      </div>
      {/* No foot when there is nothing to say nor press (a setup's conversation, its column saying where it stands). */}
      {(hint || left || buttons) && (
        <footer className="flex h-14 shrink-0 items-center gap-3 border-t border-subtle px-5">
          {hint && <span className="min-w-0 truncate text-sm text-muted">{hint}</span>}
          {left}
          <span className="flex-1" />
          <span className="flex shrink-0 items-center gap-2">{buttons}</span>
        </footer>
      )}
    </div>
  )
}

/**
 * The steps, as the project window's column: a number in mono, a plain word; the current one on the lifted surface in
 * the strong ink, a done one grey with its check, one to come pale; the amber dot on the one that waits on you. A done
 * step you can revisit is a button.
 */
export function InstallerColumn({ steps }: { steps: InstallerStep[] }): React.JSX.Element {
  const nav = useRef<HTMLElement>(null)
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(nav.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  return (
    <nav ref={nav} onKeyDown={onKeyDown} aria-label={t('assistant.steps')} className="flex w-55 shrink-0 flex-col gap-px overflow-y-auto border-r border-subtle bg-base-low p-2">
      <ol className="contents">
        {steps.map((s, k) => {
          const inner = (
            <>
              {s.look === 'done' ? (
                <span className="flex size-5 shrink-0 items-center justify-center" aria-label={t('assistant.done')}>
                  <Check className="size-4 text-success" aria-hidden />
                </span>
              ) : (
                <Count n={k + 1} zero className={cn(s.look === 'current' ? 'text-default' : 'text-faint')} />
              )}
              <span className={cn('min-w-0 flex-1 truncate text-sm', s.look === 'current' ? 'font-medium text-default' : s.look === 'done' ? 'text-muted' : 'text-faint')}>{s.name}</span>
              {s.waiting && <StateDot state="attention" />}
            </>
          )
          const row = 'flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left'
          return (
            <li key={`${k}:${s.name}`} className="contents" aria-current={s.look === 'current' ? 'step' : undefined}>
              {s.onGo ? (
                <Pressable onClick={s.onGo} className={cn(rowStates(), 'outline-none focus-visible:bg-hover', row)}>
                  {inner}
                </Pressable>
              ) : (
                <span className={cn(rowStates(s.look === 'current'), row)}>
                  {inner}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** 'Previous' (ghost) and 'Next' (the one filled button, ↩ on a cap); 'Close' before them when asked. */
export function InstallerButtons({
  onBack,
  onNext,
  nextLabel = t('assistant.next'),
  nextDisabled = false,
  nextTitle,
  onClose,
  closeLabel = t('common.cancel'),
  closeTitle,
}: {
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  nextTitle?: string
  onClose?: () => void
  closeLabel?: string
  closeTitle?: string
}): React.JSX.Element {
  return (
    <>
      {onClose && (
        <Button variant="quiet" size="sm" onClick={onClose} title={closeTitle}>
          {closeLabel}
        </Button>
      )}
      <Button variant="quiet" size="sm" disabled={!onBack} onClick={onBack}>
        {t('assistant.back')}
      </Button>
      <Button size="sm" className="min-w-24 pr-2" disabled={nextDisabled || !onNext} onClick={onNext} title={nextTitle}>
        {nextLabel}
        <Kbd aria-hidden className="ml-1">↩</Kbd>
      </Button>
    </>
  )
}

/** One fact read: its label, its value, and the icon of its kind (a folder, a branch, the code, a terminal, a link). */
export type FactRow = [string, string | null | undefined | false, LucideIcon?]

/**
 * What Jarvis read, as facts: a row of 36 px per fact — the icon of its kind at 16 px in the soft ink, its label in
 * grey sans, its value in mono in the reading ink. Empty values are skipped.
 */
export function FactRows({ rows, className }: { rows: FactRow[]; className?: string }): React.JSX.Element | null {
  const kept = rows.filter((r): r is [string, string, LucideIcon?] => typeof r[1] === 'string' && r[1] !== '')
  if (kept.length === 0) return null
  return (
    <dl className={cn('flex flex-col', className)}>
      {kept.map(([label, value, Icon]) => (
        <div key={label} className="flex h-9 min-w-0 items-center gap-3">
          {Icon ? <Icon className="size-4 shrink-0 text-muted" aria-hidden /> : <span className="size-4 shrink-0" aria-hidden />}
          <dt className="w-27 shrink-0 truncate text-sm text-muted">{label}</dt>
          <dd className="min-w-0 flex-1 truncate font-mono text-xs text-default" title={value}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

