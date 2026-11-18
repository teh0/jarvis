// The three pictures of the add-project scene (kindScene.tsx): what each path will do, drawn in code, in the app's inks.
// Each loops on CSS animations (kindScene.css), slow at rest; the card speeds them up under the pointer (useLiveArt).
import type { CSSProperties } from 'react'

export type Kind = 'import' | 'create' | 'copycat'

const BOX = '0 0 240 150'
const vars = (v: Record<string, number | string>): CSSProperties => v as CSSProperties

/** The code on the sheet: each line's indent and width, a file's rhythm (imports, a block, its body, a blank). */
const CODE: [number, number][] = [
  [0, 46], [0, 58], [0, 0], [0, 34], [8, 52], [8, 40], [16, 30], [8, 18], [0, 10], [0, 0], [0, 50], [8, 36],
]
const ROW = 9
/** One pass of the sheet: the code once; it scrolls by this much and starts over, the copy under it taking its place. */
const PASS = CODE.length * ROW
/** Where Jarvis reads, in the sheet's own coordinates (its window shows y 0 → 80). */
const BAND = 38

/**
 * 'Import a project': a folder; a sheet of code stands in it and scrolls, each line lighting up as it crosses the band
 * where Jarvis reads, then staying lit, read. Under the pointer the folder opens and the sheet rises out of it.
 */
function ImportArt(): React.JSX.Element {
  const lines = [0, 1].flatMap((copy) =>
    CODE.map(([x, w], i) => {
      const y = i * ROW + copy * PASS
      // Its phase: how far through the loop it is when it crosses the band — every line reads in turn.
      const phase = (((BAND - i * ROW) / PASS + 0.02) % 1 + 1) % 1
      return w > 0 ? <rect key={`${copy}:${i}`} className="ka-code" x={10 + x} y={y} width={w} height={3.4} rx={1.7} style={vars({ '--p': phase })} /> : null
    }),
  )
  return (
    <svg viewBox={BOX} className="kind-art ka-import" aria-hidden>
      <defs>
        <clipPath id="ka-sheet-window">
          <rect x="0" y="6" width="92" height="74" />
        </clipPath>
      </defs>
      <path className="ka-folder-back" d="M58 44a6 6 0 0 1 6-6h28l8 8h76a6 6 0 0 1 6 6v74a6 6 0 0 1-6 6H64a6 6 0 0 1-6-6z" />
      <g className="ka-sheet">
        <g transform="translate(74 24)">
          <rect className="ka-paper" width="92" height="84" rx="5" />
          <rect className="ka-band" x="4" y={BAND - 3} width="84" height="9" rx="3" />
          <g clipPath="url(#ka-sheet-window)">
            <g className="ka-scroll" style={vars({ '--pass': `${-PASS}px` })}>
              {lines}
            </g>
          </g>
        </g>
      </g>
      <path className="ka-folder-front" d="M54 70a6 6 0 0 1 6-6h120a6 6 0 0 1 6 6l-4 56a6 6 0 0 1-6 6H64a6 6 0 0 1-6-6z" />
      <rect className="ka-folder-tab" x="104" y="96" width="32" height="4" rx="2" />
    </svg>
  )
}

/** The skeleton of an app, block by block: its bar, its column, its header, its main button, two cards, a list. */
const BLOCKS: { x: number; y: number; w: number; h: number; strong?: boolean }[] = [
  { x: 52, y: 34, w: 136, h: 9 },
  { x: 52, y: 49, w: 32, h: 73 },
  { x: 90, y: 49, w: 98, h: 26 },
  { x: 150, y: 80, w: 38, h: 9, strong: true },
  { x: 90, y: 80, w: 54, h: 3 },
  { x: 90, y: 86, w: 40, h: 3 },
  { x: 90, y: 95, w: 47, h: 27 },
  { x: 141, y: 95, w: 47, h: 27 },
]

/**
 * 'Create a project': a blank page on a grid of dots, where an app's skeleton builds itself block by block — a pointer
 * placing each one (kindScene.css, `ka-place`, follows this list's corners) —, then goes.
 */
function CreateArt(): React.JSX.Element {
  return (
    <svg viewBox={BOX} className="kind-art ka-create" aria-hidden>
      <defs>
        <pattern id="ka-dots" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle className="ka-dot" cx="1" cy="1" r="0.8" />
        </pattern>
      </defs>
      <rect className="ka-page" x="44" y="16" width="152" height="114" rx="8" />
      <rect x="44" y="26" width="152" height="104" fill="url(#ka-dots)" className="ka-grid" />
      <g className="ka-page-dots">
        <circle cx="52" cy="21" r="1.6" />
        <circle cx="58" cy="21" r="1.6" />
        <circle cx="64" cy="21" r="1.6" />
      </g>
      {BLOCKS.map((b, i) => (
        <rect key={i} className={b.strong ? 'ka-block ka-block-strong' : 'ka-block'} x={b.x} y={b.y} width={b.w} height={b.h} rx={b.h > 6 ? 3 : 1.5} style={vars({ '--i': i })} />
      ))}
      <path className="ka-cursor" d="M0 0v10l2.8-2.6 2 4.2 1.7-.8-2-4.1h3.9z" />
    </svg>
  )
}

/** A phone's screen, drawn at 0,0 in its 52 × 104: a header, a picture, lines, a button; `better`, the cleaner one. */
function Screen({ y, better = false }: { y: number; better?: boolean }): React.JSX.Element {
  const c = better ? 'ka-ui-better' : 'ka-ui'
  return (
    <g transform={`translate(0 ${y})`}>
      <rect className={c} x="6" y="12" width="24" height="3" rx="1.5" />
      <rect className={`${c} ka-ui-soft`} x="6" y="20" width="40" height="30" rx={better ? 5 : 2} />
      <rect className={c} x="6" y="56" width="34" height="2.5" rx="1.25" />
      <rect className={c} x="6" y="62" width="26" height="2.5" rx="1.25" />
      <rect className={`${c} ka-ui-soft`} x="6" y="70" width="19" height="16" rx={better ? 4 : 2} />
      <rect className={`${c} ka-ui-soft`} x="27" y="70" width="19" height="16" rx={better ? 4 : 2} />
      <rect className={better ? 'ka-ui-cta' : c} x="6" y="91" width="40" height="7" rx="3.5" />
    </g>
  )
}

/** 'Remake an app': an iPhone whose screens scroll by, then a better version slides over it, stays, and goes. */
function CopycatArt(): React.JSX.Element {
  return (
    <svg viewBox={BOX} className="kind-art ka-copycat" aria-hidden>
      <defs>
        <clipPath id="ka-phone-screen">
          <rect width="52" height="104" rx="8" />
        </clipPath>
      </defs>
      <g className="ka-phone-old" transform="translate(82 18)">
        <rect className="ka-phone" x="-4" y="-4" width="60" height="114" rx="12" />
        <g clipPath="url(#ka-phone-screen)">
          <rect className="ka-screen" width="52" height="104" />
          <g className="ka-screens">
            {[0, 1, 2, 3].map((k) => (
              <Screen key={k} y={k * 104} />
            ))}
          </g>
        </g>
        <rect className="ka-notch" x="18" y="3" width="16" height="4" rx="2" />
      </g>
      <g transform="translate(116 22)">
        <g className="ka-phone-new">
          <rect className="ka-phone ka-phone-lit" x="-4" y="-4" width="60" height="114" rx="12" />
          <g clipPath="url(#ka-phone-screen)">
            <rect className="ka-screen" width="52" height="104" />
            <Screen y={0} better />
          </g>
          <rect className="ka-notch" x="18" y="3" width="16" height="4" rx="2" />
        </g>
      </g>
    </svg>
  )
}

/** Each path's picture. */
export const ART: Record<Kind, () => React.JSX.Element> = { import: ImportArt, create: CreateArt, copycat: CopycatArt }
