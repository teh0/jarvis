import { useState } from 'react'
import { cn } from 'cn'
import { PLATE_CORNER } from '@/components/ui/jarvis-mark'

/** A GitHub account's picture, at twice the largest size it shows. */
export const githubPicture = (account: string | null): string | undefined => (account ? `https://github.com/${account}.png?size=64` : undefined)

/**
 * The kit's face, a rounded square as every face in Jarvis (Theo, 2026-10-28: « que des carrés »), its corners the
 * logo's plate's for its size: a picture when there is one (and it loads), else the initial of its name — on the selected
 * ground in the default ink, or on its own colour (an agent's role, a colour role) in the dark ink, sized to the face.
 * 32 px by default.
 */
export function Avatar({ name, src, color, size = 32, className }: { name: string; src?: string; color?: string; size?: number; className?: string }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  const picture = src && !failed
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, borderRadius: size * PLATE_CORNER, ...(color && !picture ? { background: color, fontSize: Math.round(size * 0.42) } : {}) }}
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden font-semibold select-none',
        color && !picture ? 'leading-none text-bg-base-lowest' : 'bg-selected text-sm text-default',
        className,
      )}
    >
      {picture ? <img src={src} alt="" draggable={false} className="size-full object-cover" onError={() => setFailed(true)} /> : name.charAt(0).toUpperCase()}
    </span>
  )
}
