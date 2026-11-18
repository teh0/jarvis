import { createContext, useContext } from 'react'
import { cn } from 'cn'
import type { LucideIcon } from '@/components/ui/icons'
import { Row } from '@/components/ui/row'

/**
 * A section of a settings page (langage.md, 'Settings'): its name in the strong ink, a grey lead under it when
 * it needs one, an action at its right ('Add…'); then its rows. No frame, no coloured title, no rule after it:
 * the text makes the hierarchy. With an icon it is the pane's head — the icon at 20 px in the soft ink, the name in
 * `heading-lg` at 500, the lead in `text-sm` — the same head as a project's tool (pane.tsx `PaneHead`); without,
 * a section's title in `heading-md` at 500.
 */
/**
 * The settings' page a section sits in (the modal, GLOSSARY.md 'The screen'), by its title: there a section's title is
 * bigger, a hairline separates two sections, and a section named as its page doesn't repeat the page's title.
 */
export const SettingsPage = createContext<string | null>(null)

export function SettingsSection({
  id,
  icon: _icon,
  title,
  lead,
  action,
  children,
  className,
}: {
  /** where a sub-entry of the settings' column scrolls to */
  id?: string
  /** the section's icon, 16 px before its name */
  icon?: LucideIcon
  title: string
  /** one grey line of what the section holds */
  lead?: React.ReactNode
  /** a section action, right of the title ('Add…') */
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  // As on 2026-10-22: the section's name at 15 px and 600, no icon, its lead in one grey line; its rows in a frame.
  const page = useContext(SettingsPage)
  if (page !== null)
    return (
      <section id={id && `settings-${id}`} className={cn('flex scroll-mt-4 flex-col gap-4 border-t border-muted py-8 first:border-t-0 first:pt-0', className)}>
        <header className="flex flex-col gap-1.5">
          {(title !== page || action) && (
            <span className="flex min-h-7 items-center gap-3">
              {title !== page && <h2 className="min-w-0 flex-1 heading-lg text-strong">{title}</h2>}
              {action}
            </span>
          )}
          {lead && <p className="max-w-[70ch] text-sm text-muted">{lead}</p>}
        </header>
        {children}
      </section>
    )
  return (
    <section id={id && `settings-${id}`} className={cn('mb-8 flex flex-col gap-3 last:mb-0', className)}>
      <header className="flex flex-col gap-1">
        <span className="flex min-h-7 items-center gap-3">
          <h2 className="min-w-0 flex-1 heading-md text-strong">{title}</h2>
          {action}
        </span>
        {lead && <p className="max-w-[70ch] text-xs text-muted">{lead}</p>}
      </header>
      {children}
    </section>
  )
}

/**
 * The rows of a section in one frame, as the scenes' panels (the welcome's tools): the card's corner and its 1 px rule,
 * a fine rule between two rows, its rule a step brighter under the pointer; a row inside is square, lit edge to edge.
 */
export function RowGroup({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col divide-y divide-subtle overflow-hidden rounded-card border border-subtle bg-base-low transition-colors duration-200 hover:border-normal [&>[data-slot=row]]:rounded-none',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * One row of settings (the kit's pane Row): 40 px, 44 on two lines — an icon of its kind at 16 px in the soft ink when it
 * has one, the label at 500 in the strong ink, a short grey description under it, the control at the right; lit under
 * the pointer, nothing else. `mono` for a label that comes from the machine: a path, a skill name.
 */
export function SettingsRow({
  icon: Icon,
  before,
  label,
  description,
  children,
  mono = false,
  className,
}: {
  /** the row's kind, 16 px before the label */
  icon?: LucideIcon
  /** drawn before the label instead of an icon: an account's square, a service's mark */
  before?: React.ReactNode
  label: React.ReactNode
  description?: React.ReactNode
  /** the control, on the right */
  children?: React.ReactNode
  /** the label comes from the machine: a path, a skill name */
  mono?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <Row
      variant="pane"
      as="div"
      icon={Icon}
      mark={before}
      detail={description}
      trailing={children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
      className={className}
    >
      {description ? (
        mono ? <span className="font-mono text-xs font-normal">{label}</span> : label
      ) : (
        <div className={cn('min-w-0 flex-1 truncate', mono ? 'font-mono text-xs text-default' : 'text-sm font-medium text-default')}>{label}</div>
      )}
    </Row>
  )
}

/**
 * An account's square, 28 px at 6 px of radius on the panel surface with a rule: its initial at 500 in the strong ink
 * — before its name on a row of the settings (a Claude account, a Figma account, the GitHub one).
 */
export function AccountSquare({ name, className }: { name: string; className?: string }): React.JSX.Element {
  const initial = (name.trim().match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase()
  return (
    <span aria-hidden className={cn('flex size-7 shrink-0 items-center justify-center rounded-sm border border-normal bg-base-low text-xs font-medium text-default', className)}>
      {initial}
    </span>
  )
}
