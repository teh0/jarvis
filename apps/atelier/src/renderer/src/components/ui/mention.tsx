import { cn } from 'cn'
import './mention.css'

/**
 * A name called out in a message, as Discord's mention: '@Planificateur' at 500 on a faint wash of its colour, round at
 * 4 px, its ink lifted towards white so a dark colour stays readable (mention.css). `you`: the person is the one called
 * — the accent's wash, what waits on them. Without a colour, the accent's too.
 */
export function Mention({ name, color, you = false, className }: { name: string; color?: string; you?: boolean; className?: string }): React.JSX.Element {
  const own = !you && color
  return (
    <span
      data-slot="mention"
      data-you={you ? '' : undefined}
      className={cn('rounded-xs px-0.5 font-medium whitespace-nowrap', own ? 'mention-own' : 'bg-accent/18 text-accent-text', className)}
      style={own ? ({ '--mention': color } as React.CSSProperties) : undefined}
    >
      @{name}
    </span>
  )
}
