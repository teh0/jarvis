import { cn } from 'cn'

/**
 * The pieces an agent's figure is built of (ui/agent-figure.tsx). The figure is drawn in a box of 84 × 62 whose top is
 * at -6 (the prototype's), but not as one SVG: each piece that moves as a whole is its own element over the others, so
 * its move — a transform, an opacity — runs on the compositor without painting anything again, and the face, its glow
 * and its shadow, is painted once (a move inside one SVG would paint the whole SVG, filters included, every frame).
 * Only an arm whose stroke bends (`Reach`) and a tick being drawn are painted as they move.
 */
export const BOX = { width: 84, height: 62, top: -6 } as const

/** A point of the box as CSS: the box's element starts at its top (-6), not at 0. */
const origin = (at: readonly [number, number] | undefined): React.CSSProperties | undefined =>
  at && { transformOrigin: `${at[0]}px ${at[1] - BOX.top}px` }

/**
 * A piece: a drawing in the figure's box, laid over what comes before it. `at`: the point its move turns or scales
 * round, in the box's coordinates; `style`: what its move reads (a confetti's way, its delay).
 */
export function Part({ name, at, style, children }: { name?: string; at?: readonly [number, number]; style?: React.CSSProperties; children: React.ReactNode }): React.JSX.Element {
  return (
    <svg viewBox={`0 ${BOX.top} ${BOX.width} ${BOX.height}`} className={cn('fig-part', name && `fig-${name}`)} style={{ ...origin(at), ...style }}>
      {children}
    </svg>
  )
}

/** Pieces that move together (the body with its face and gear, a rocket with its rider), turning round `at`. */
export function Group({ name, at, children }: { name: string; at?: readonly [number, number]; children: React.ReactNode }): React.JSX.Element {
  return (
    <span className={cn('fig-group', `fig-${name}`)} style={origin(at)}>
      {children}
    </span>
  )
}

/** An arm: a stroke out of the body's side at `at`, turning round that point as its state moves it. */
export function Arm({ name, d, at }: { name?: string; d: string; at: readonly [number, number] }): React.JSX.Element {
  return (
    <Part name={name} at={at}>
      <path className="fig-limb" d={d} />
    </Part>
  )
}

/** An arm whose stroke itself bends (agent-figure-acts.css changes its `d`): it reaches, carries, pulls — painted as it moves. */
export function Reach({ name, d }: { name: string; d: string }): React.JSX.Element {
  return (
    <Part>
      <path className={`fig-limb fig-${name}`} d={d} />
    </Part>
  )
}
