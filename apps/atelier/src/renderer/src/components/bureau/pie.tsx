/**
 * XP's pie, the one of a disk's « Propriétés » (docs/design/references-xp.md): a tilted disc with its thickness, a slice
 * per share, its colour from the palette of the era (blue, magenta, then the others), the side darker than the top. A
 * share list goes with it (its colour square, its name, its figures), as XP put « Espace utilisé » and « Espace libre ».
 */

/** The era's chart colours: the disk's blue and magenta first. */
export const PIE_COLOURS = ['#2b38d6', '#e324e0', '#f2c80f', '#2ea84a', '#16a3c9', '#ef7a1a', '#8a4fd8', '#9aa5b1']

const darker = (hex: string, k = 0.62): string => {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k))
  return `rgb(${c.join(' ')})`
}

export function Pie3D({ values, colours = PIE_COLOURS, width = 140 }: { values: number[]; colours?: string[]; width?: number }): React.JSX.Element {
  const total = values.reduce((a, b) => a + b, 0) || 1
  const rx = width / 2 - 2
  const ry = rx * 0.48
  const depth = rx * 0.22
  const cx = width / 2
  const cy = ry + 2
  const h = cy + ry + depth + 2
  const at = (a: number, dy = 0): [number, number] => [cx + rx * Math.cos(a), cy + ry * Math.sin(a) + dy]
  // Slices clockwise from the top, as XP drew them.
  let a = -Math.PI / 2
  const slices = values.map((v, i) => {
    const from = a
    a += (2 * Math.PI * v) / total
    return { from, to: a, colour: colours[i % colours.length] }
  })
  const arc = (from: number, to: number, dy = 0): string => {
    const [x0, y0] = at(from, dy)
    const [x1, y1] = at(to, dy)
    return `M ${x0} ${y0} A ${rx} ${ry} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x1} ${y1}`
  }
  // The side shows where the slice is in front: its angles between 0 and π (below the centre), clipped to that half.
  const side = (from: number, to: number): string | null => {
    const lo = Math.max(from, 0)
    const hi = Math.min(to, Math.PI)
    // A slice crossing the right edge again after a full turn (angles past 2π).
    const lo2 = Math.max(from, 2 * Math.PI)
    const hi2 = Math.min(to, 3 * Math.PI)
    const one = (l: number, r: number): string => {
      const [x1, y1] = at(r)
      const [x0b, y0b] = at(l, depth)
      return `${arc(l, r)} L ${x1} ${y1 + depth} A ${rx} ${ry} 0 0 0 ${x0b} ${y0b} Z`
    }
    const parts = [hi > lo ? one(lo, hi) : '', hi2 > lo2 ? one(lo2, hi2) : ''].filter(Boolean)
    return parts.length ? parts.join(' ') : null
  }
  return (
    <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} aria-hidden className="shrink-0">
      {/* The rim under everything, so no gap shows between two sides. */}
      <path d={`${arc(0, Math.PI)} L ${cx - rx} ${cy + depth} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy + depth} Z`} fill="#555" />
      {slices.map((s, i) => {
        const d = side(s.from, s.to)
        return d ? <path key={`s${i}`} d={d} fill={darker(s.colour)} stroke={darker(s.colour, 0.45)} strokeWidth="0.6" /> : null
      })}
      {slices.map((s, i) =>
        s.to - s.from >= 2 * Math.PI - 1e-6 ? (
          <ellipse key={`t${i}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={s.colour} stroke={darker(s.colour, 0.45)} strokeWidth="0.6" />
        ) : (
          <path key={`t${i}`} d={`M ${cx} ${cy} L ${at(s.from).join(' ')} ${arc(s.from, s.to).replace(/^M [^A]+/, '')} Z`} fill={s.colour} stroke={darker(s.colour, 0.45)} strokeWidth="0.6" strokeLinejoin="round" />
        ),
      )}
    </svg>
  )
}
