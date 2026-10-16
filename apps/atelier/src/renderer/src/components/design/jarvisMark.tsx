import { cn } from 'cn'

/**
 * Jarvis's logo (Theo, 2026-10-16): the Game of Life's glider, in the phase that reads as a J — the
 * hackers' emblem, and Jarvis's own letter. Its five cells alone, no grid; in the text's ink.
 */
const J: [number, number][] = [
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 1],
  [2, 2],
]

export function JarvisMark({ size = 16, className }: { size?: number; className?: string }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden className={cn('shrink-0', className)}>
      {J.map(([r, c]) => (
        <rect key={`${r}${c}`} x={c * 5} y={r * 5} width="4" height="4" rx="0.8" fill="currentColor" />
      ))}
    </svg>
  )
}
