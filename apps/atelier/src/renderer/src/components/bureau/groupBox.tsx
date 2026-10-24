import { cn } from 'cn'

/**
 * A group box of the era (docs/design/references-xp.md): a thin frame, its name in blue set on the frame's top edge.
 * The pages of the setup assistant group their content in them, as XP's dialogs did.
 */
export function GroupBox({ title, children, className }: { title: React.ReactNode; children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-2 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-bord-gris)] px-3 pt-1 pb-3', className)}>
      <legend className="px-1 text-[12px] text-[var(--bureau-encre-xp)]">{title}</legend>
      {children}
    </fieldset>
  )
}
