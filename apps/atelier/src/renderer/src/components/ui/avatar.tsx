import { useState } from 'react'
import { cn } from 'cn'

/** A GitHub account's picture, at twice the largest size it shows. */
export const githubPicture = (account: string | null): string | undefined => (account ? `https://github.com/${account}.png?size=64` : undefined)

/**
 * The kit's disc, round: a picture when there is one (and it loads), else the initial of its name — on the selected
 * ground in the default ink, or on its own colour (an agent's role, a colour role) in the dark ink, sized to the disc.
 * 32 px by default. `relief`: in the logo's relief, drawn over the picture (you, in the user bar).
 */
export function Avatar({ name, src, color, size = 32, relief = false, className }: { name: string; src?: string; color?: string; size?: number; relief?: boolean; className?: string }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  const picture = src && !failed
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, ...(color && !picture ? { background: color, fontSize: Math.round(size * 0.42) } : {}) }}
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold select-none [&>img]:rounded-full',
        relief ? 'relief-over' : 'overflow-hidden',
        color && !picture ? 'leading-none text-bg-base-lowest' : 'bg-selected text-body text-default',
        className,
      )}
    >
      {picture ? <img src={src} alt="" draggable={false} className="size-full object-cover" onError={() => setFailed(true)} /> : name.charAt(0).toUpperCase()}
    </span>
  )
}
