// A project's list as a page, one template for its missions and its discussions (Theo, 2026-11-12: « façon Linear »):
// its head with how many and a filter, its rows grouped under small grey words, each row its state, its title, a grey
// line of what it is about, at its right what it waits on and its age.
import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Search, X } from '@/components/ui/icons'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Row } from '@/components/ui/row'
import { RelativeTime } from '@/components/ui/misc'
import { Shortcut } from '@/components/ui/kbd'
import { PageHeader } from '@/components/ui/section-header'
import { Twin } from '@/components/shell/rows'

/** The page: its breadcrumb (the project, the page and how many it holds), its filter and its gesture, then its body scrolling. */
export function ListPage({
  mark,
  title,
  project,
  count,
  filter,
  onFilter,
  action,
  children,
}: {
  mark: React.ReactNode
  title: string
  project: string
  /** how many it holds, before any filter */
  count: number
  filter: string
  onFilter: (query: string) => void
  action?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <>
      <PageHeader
        size="shell"
        mark={mark}
        sub={project}
        title={
          <>
            {title}
            {count > 0 && <span className="ml-2 font-normal text-muted tabular-nums">{count}</span>}
          </>
        }
        right={
          <>
            {count > 0 && <FilterField value={filter} onChange={onFilter} />}
            {action}
          </>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-space-md">{children}</div>
    </>
  )
}

/** The filter, as the sidebar's search: a field on its hairline, its glass, ⌘F to reach it, Escape to empty it. */
function FilterField({ value, onChange }: { value: string; onChange: (query: string) => void }): React.JSX.Element {
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.metaKey || e.shiftKey || e.altKey || e.ctrlKey || e.key.toLowerCase() !== 'f') return
      // Several lists on screen side by side: the first one takes it.
      if (document.querySelector('[data-list-filter]') !== field.current) return
      e.preventDefault()
      field.current?.focus()
      field.current?.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <label className="flex h-7 w-56 items-center gap-2 rounded-control border border-subtle px-2 text-muted transition-colors duration-120 focus-within:border-strong focus-within:text-default hover:border-normal">
      <Search className="size-3.5 shrink-0" />
      <Input
        ref={field}
        data-list-filter=""
        variant="bare"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation()
            onChange('')
          }
        }}
        placeholder={t('lists.filter')}
        aria-label={t('lists.filter')}
        className="min-w-0 flex-1 text-sm text-default"
      />
      {value ? (
        <Button variant="quiet" size="icon-xs" type="button" onClick={() => onChange('')} title={t('lists.clearFilter')} aria-label={t('lists.clearFilter')} className="-mr-1 size-5">
          <X />
        </Button>
      ) : (
        <Shortcut keys="⌘F" />
      )}
    </label>
  )
}

/** A group of rows under its word, small and grey, how many after it. */
export function ListGroup({ label, count, children }: { label: string; count: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <section aria-label={label} className="flex flex-col pt-space-sm">
      <h3 className="flex h-8 items-center gap-2 px-2 text-xs font-medium text-muted select-none">
        {label}
        <span className="font-normal text-faint tabular-nums">{count}</span>
      </h3>
      <div className="flex flex-col gap-px">{children}</div>
    </section>
  )
}

/**
 * A row of the list, the kit's `Row`: its state before it, its title at 500 (and what tells apart its twin), under it a
 * grey line of what it is about — or that line after the title when the row holds one line —, at its right what stands
 * there (a state's pill) and its age. `actions`, the row's gestures, show under the pointer where its age stood.
 */
export function ListRow({
  mark,
  title,
  twin,
  sub,
  detail,
  trailing,
  date,
  actions,
  muted = false,
  onClick,
}: {
  mark: React.ReactNode
  title: string
  twin?: string
  /** a second line under the title, grey */
  sub?: string
  /** on the title's line, after it, grey */
  detail?: string
  trailing?: React.ReactNode
  date?: string
  actions?: React.ReactNode
  /** done, at rest: its title a step quieter */
  muted?: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <div className="group/row relative">
      <Row
        onClick={onClick}
        title={title}
        mark={mark}
        size="xl"
        sub={sub ? <span className="truncate text-muted">{sub}</span> : undefined}
        className="px-2.5 text-sm"
        trailing={
          <span className="flex shrink-0 items-center gap-3">
            {trailing}
            {date && <RelativeTime date={date} className={cn('w-12 text-right', actions && 'group-focus-within/row:invisible group-hover/row:invisible')} />}
          </span>
        }
      >
        <span className="flex min-w-0 items-baseline gap-3">
          <span className={cn('min-w-0 shrink truncate font-medium', muted ? 'text-muted' : 'text-default')}>
            {title}
            <Twin of={twin} />
          </span>
          {detail && <span className="min-w-0 flex-1 truncate text-xs text-muted">{detail}</span>}
        </span>
      </Row>
      {actions && <span className="absolute inset-y-0 right-2 hidden items-center gap-1 group-focus-within/row:flex group-hover/row:flex">{actions}</span>}
    </div>
  )
}
