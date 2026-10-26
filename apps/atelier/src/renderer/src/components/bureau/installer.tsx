import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import type { ChatItem } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Check, type LucideIcon } from '@/components/design/icons'
import { CountCap } from './pane'
import { Dot, targetOf, verbOf } from '../../ChatThread'
import { LOGO } from './window'

/**
 * The installer's frame (langage.md, « L'installeur »; Theo kept the setup program's structure — « il faut envisager
 * plus d'étapes » — and dropped its era clothes): a header band of 44 px with the title and one grey fact (« étape
 * 3 / 8 »), every step listed at the left in the project window's column — rows of 36 px, the number on a 20 px cap,
 * the current one on the lifted surface at 500, the done ones grey with a check in the cap's place, the ones to come
 * pale, an amber dot on the step that waits on you —, the page at the right under its title (`text-title` 600) and its
 * lead, and a footer under a rule: what happens next in grey at the left, « Précédent » and « Suivant » (the one
 * filled button, its ↩ on a cap) at the right. Nothing live behind it: the System page draws it on a sample.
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
  className,
}: {
  /** the page is a conversation: no margin, no scroll of its own, it fills the space */
  bare?: boolean
  /** « Nouveau projet », « Importer un projet » */
  title: string
  steps: InstallerStep[]
  /** the step's title, in the strong ink; none on the welcome and the end */
  heading?: string
  lead?: React.ReactNode
  /** what happens next, in grey at the footer's left */
  hint?: string
  children: React.ReactNode
  /** beside the page: the conversation */
  aside?: React.ReactNode
  /** after the hint: « Parler à Jarvis » */
  left?: React.ReactNode
  buttons: React.ReactNode
  /** ↩ outside a field, ⌘↩ anywhere: « Suivant » */
  onEnter?: () => void
  onEscape?: () => void
  className?: string
}): React.JSX.Element {
  const n = steps.findIndex((s) => s.look === 'current') + 1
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
    <div className={cn('flex h-full min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)] text-[var(--bureau-ink)]', className)} onKeyDown={onKeyDown}>
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-5">
        <b className="min-w-0 flex-1 truncate text-body font-medium text-[var(--strong-foreground)]">{title}</b>
        {n > 0 && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{t('assistant.stepOf', { n, total: steps.length })}</span>}
      </header>
      <div className="flex min-h-0 flex-1">
        <InstallerColumn steps={steps} />
        <div className="flex min-w-0 flex-1 flex-col">
          {bare ? (
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-7 py-6">
            {(heading || lead) && (
              <div className="flex flex-col gap-1.5">
                {heading && <h2 className="text-title font-semibold text-[var(--strong-foreground)]">{heading}</h2>}
                {lead && <p className="max-w-[64ch] text-body text-[var(--bureau-ink-muted)]">{lead}</p>}
              </div>
            )}
            {children}
          </div>
          )}
        </div>
        {aside}
      </div>
      <footer className="flex h-14 shrink-0 items-center gap-3 border-t border-[var(--bureau-filet)] px-5">
        {hint && <span className="min-w-0 truncate text-body text-[var(--bureau-ink-muted)]">{hint}</span>}
        {left}
        <span className="flex-1" />
        <span className="flex shrink-0 items-center gap-2">{buttons}</span>
      </footer>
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
    <nav ref={nav} onKeyDown={onKeyDown} aria-label={t('assistant.steps')} className="flex w-[220px] shrink-0 flex-col gap-px overflow-y-auto border-r border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] p-2">
      <ol className="contents">
        {steps.map((s, k) => {
          const inner = (
            <>
              {s.look === 'done' ? (
                <span className="flex size-5 shrink-0 items-center justify-center" aria-label={t('assistant.done')}>
                  <Check className="size-4 text-[var(--state-success)]" aria-hidden />
                </span>
              ) : (
                <CountCap count={k + 1} zero className={cn(s.look === 'current' ? 'text-[var(--strong-foreground)]' : 'text-[var(--bureau-ink-faint)]')} />
              )}
              <span className={cn('min-w-0 flex-1 truncate text-body', s.look === 'current' ? 'font-medium text-[var(--strong-foreground)]' : s.look === 'done' ? 'text-[var(--bureau-ink-muted)]' : 'text-[var(--bureau-ink-faint)]')}>{s.name}</span>
              {s.waiting && <Dot state="attention" />}
            </>
          )
          const row = 'flex h-9 w-full items-center gap-2.5 rounded-[var(--bureau-r-entree)] px-2.5 text-left'
          return (
            <li key={`${k}:${s.name}`} className="contents" aria-current={s.look === 'current' ? 'step' : undefined}>
              {s.onGo ? (
                <button type="button" onClick={s.onGo} className={cn('bureau-rang outline-none focus-visible:bg-[var(--bureau-survol)]', row)}>
                  {inner}
                </button>
              ) : (
                <span className={cn('bureau-rang', row)} data-on={s.look === 'current' ? '' : undefined}>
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

/** The ↩ on a cap, inside the filled button: a lighter well on the blue, the mono glyph. */
export function ReturnCap(): React.JSX.Element {
  return <kbd aria-hidden className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--bureau-r-controle)] bg-[color-mix(in_oklab,currentColor_12%,transparent)] px-1 font-mono text-caption leading-none text-current">↩</kbd>
}

/** « Précédent » (ghost) and « Suivant » (the one filled button, ↩ on a cap); « Fermer » before them when asked. */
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
        <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" onClick={onClose} title={closeTitle}>
          {closeLabel}
        </Button>
      )}
      <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" disabled={!onBack} onClick={onBack}>
        {t('assistant.back')}
      </Button>
      <Button size="sm" className="min-w-[96px] pr-2" disabled={nextDisabled || !onNext} onClick={onNext} title={nextTitle}>
        {nextLabel}
        <ReturnCap />
      </Button>
    </>
  )
}

/** A section's title on a page: a small uppercase mono word, as a menu's group, its count on a cap (« 3/8 » too). */
export function PageTitle({ children, count }: { children: React.ReactNode; count?: number | string }): React.JSX.Element {
  return (
    <span className="flex h-7 shrink-0 items-center gap-2 font-mono text-caption font-medium tracking-[0.08em] uppercase text-[var(--bureau-ink-faint)]">
      <span>{children}</span>
      {typeof count === 'number' && <CountCap count={count} />}
      {typeof count === 'string' && <span className="normal-case tracking-normal tabular-nums">{count}</span>}
    </span>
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
          {Icon ? <Icon className="size-4 shrink-0 text-[var(--bureau-ink-muted)]" aria-hidden /> : <span className="size-4 shrink-0" aria-hidden />}
          <dt className="w-[108px] shrink-0 truncate text-body text-[var(--bureau-ink-muted)]">{label}</dt>
          <dd className="min-w-0 flex-1 truncate font-mono text-small text-[var(--reading-foreground)]" title={value}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The log of what Jarvis reads and writes: a mono row per tool call, its dot grey once done, blue while it runs. */
export function ToolRows({ items, cwd, max = 40, className }: { items: ChatItem[]; cwd: string; max?: number; className?: string }): React.JSX.Element {
  const lines = items
    .flatMap((i) => (i.kind === 'tools' ? i.calls : []))
    .filter((c) => !c.name.startsWith('mcp__') && !['Skill', 'ToolSearch', 'TodoWrite', 'TaskCreate', 'TaskUpdate'].includes(c.name))
    .slice(-max)
  const box = useRef<HTMLDivElement>(null)
  // The newest at the bottom, kept in sight.
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [lines.length])
  if (lines.length === 0) return <span className={cn('text-small text-[var(--bureau-ink-faint)]', className)}>{t('assistant.logEmpty')}</span>
  return (
    <div ref={box} className={cn('flex max-h-[220px] flex-col overflow-y-auto', className)}>
      {lines.map((c) => (
        <span key={c.id} className="flex h-[22px] min-w-0 shrink-0 items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
          <Dot state={c.status === 'running' ? 'active' : c.status === 'error' ? 'danger' : 'neutral'} />
          <span className="shrink-0">{verbOf(c.name)}</span>
          <span className={cn('min-w-0 truncate', c.status === 'running' && 'text-[var(--reading-foreground)]')}>{targetOf(c, cwd)}</span>
        </span>
      ))}
    </div>
  )
}

/** Jarvis's mark at a size: the glider on its 3 × 3 grid, in the logo's square. */
export function LogoSquare({ size = 48 }: { size?: number }): React.JSX.Element {
  const cell = Math.round(size / 5)
  return (
    <span className="bureau-carre grid shrink-0 place-items-center" data-logo="" style={{ width: size, height: size }} aria-hidden>
      <span className="grid grid-cols-3" style={{ gap: Math.max(1, Math.round(cell / 4)) }}>
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ width: cell, height: cell }} className={LOGO.some(([r, c]) => r * 3 + c === i) ? 'bg-[image:var(--bureau-logo)]' : 'bg-transparent'} />
        ))}
      </span>
    </span>
  )
}
