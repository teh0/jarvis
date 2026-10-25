import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Components } from 'react-markdown'
import type { SkillNode } from '../../shared/skillMap'
import { Canvas } from '@/components/design/canvas'
import { Prose } from '@/components/design/prose'
import { ArrowLeft } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { t } from '../../shared/i18n'

/**
 * Jarvis's skills as a tree to move around in (Theo, 2026-10-15): brain on the left, the skills it
 * names in a column, and to the right of each the skills it holds — on the same board as a
 * release's journey (Canvas). A click opens the skill, whole, on the left; ← goes back.
 */
const NODE = { w: 200, h: 34 }
const ROW = 46
const COL = [0, 300, 600]

type Placed = { node: SkillNode; x: number; y: number; depth: number }

/** Each first-layer skill takes as many rows as it holds (one at least), its children beside it. */
function layout(root: SkillNode): { placed: Placed[]; edges: [Placed, Placed][]; width: number; height: number } {
  const placed: Placed[] = []
  const edges: [Placed, Placed][] = []
  let row = 0
  const firsts: Placed[] = []
  for (const n of root.children) {
    const rows = Math.max(1, n.children.length)
    const top = row * ROW
    const me: Placed = { node: n, x: COL[1], y: top + ((rows - 1) * ROW) / 2, depth: 1 }
    firsts.push(me)
    placed.push(me)
    n.children.forEach((c, i) => {
      const child: Placed = { node: c, x: COL[2], y: top + i * ROW, depth: 2 }
      placed.push(child)
      edges.push([me, child])
    })
    row += rows
  }
  const height = Math.max(1, row) * ROW - (ROW - NODE.h)
  const brain: Placed = { node: root, x: COL[0], y: (height - NODE.h) / 2, depth: 0 }
  placed.unshift(brain)
  firsts.forEach((f) => edges.unshift([brain, f]))
  return { placed, edges, width: COL[2] + NODE.w, height }
}

const curve = (a: Placed, b: Placed): string => {
  const x1 = a.x + NODE.w
  const y1 = a.y + NODE.h / 2
  const x2 = b.x
  const y2 = b.y + NODE.h / 2
  const dx = (x2 - x1) * 0.5
  return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

export default function SkillTree({ root }: { root: SkillNode }): React.JSX.Element {
  const { placed, edges, width, height } = layout(root)
  // What's read on the left, and the way back: a history, like a browser's.
  const [trail, setTrail] = useState<SkillNode[]>([root])
  const picked = trail[trail.length - 1] ?? root
  const open = (n: SkillNode): void => setTrail((t) => (t[t.length - 1]?.name === n.name ? t : [...t, n]))
  const back = (): void => setTrail((t) => (t.length > 1 ? t.slice(0, -1) : t))
  const [text, setText] = useState<string | null>(null)
  // Every skill of the tree, by name: a skill named in another's text opens on a click.
  const all = new Map<string, SkillNode>()
  const walk = (n: SkillNode): void => {
    all.set(n.name, n)
    n.children.forEach(walk)
  }
  walk(root)
  const links: Components = {
    code: ({ children }) => {
      const said = String(children)
      const target = all.get(said.replace(/^jarvis:/, ''))
      if (!target) return <code>{children}</code>
      return (
        <button
          type="button"
          onClick={() => open(target)}
          className="rounded-none bg-muted px-1 py-0.5 font-mono text-note text-foreground underline decoration-muted-foreground/60 decoration-dotted underline-offset-2 hover:decoration-foreground"
        >
          {said}
        </button>
      )
    },
  }
  useEffect(() => {
    setText(null)
    void window.atelier.skillText(picked.name).then((x) => setText(x ?? ''))
  }, [picked.name])
  return (
    <div className="flex min-h-0 flex-1">
      {/* The skill being read, on the left; ← goes back to the one before. */}
      <section className="flex w-[min(560px,46%)] shrink-0 flex-col border-r">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]">
          <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" disabled={trail.length < 2} onClick={back} aria-label={t('settings.skills.back')}>
            <ArrowLeft className="size-4" />
          </Button>
          <span className="font-mono text-ui font-semibold">{picked.name}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="mb-4 text-note text-muted-foreground">{picked.description}</p>
          {text === null ? <p className="text-ui text-muted-foreground">…</p> : <Prose text={text} components={links} wrapped />}
        </div>
      </section>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface-panneau">
        <Canvas width={width} height={height} className="min-h-0 flex-1">
          <div className="relative" style={{ width, height }}>
            <svg width={width} height={height} className="absolute inset-0 overflow-visible">
              {edges.map(([a, b]) => (
                <path key={`${a.node.name}>${b.node.name}`} d={curve(a, b)} fill="none" className="stroke-border" strokeWidth={1.5} />
              ))}
            </svg>
            {placed.map((p) => (
              <button
                key={`${p.depth}:${p.node.name}`}
                type="button"
                onClick={() => open(p.node)}
                title={p.node.description}
                style={{ left: p.x, top: p.y, width: NODE.w, height: NODE.h }}
                className={cn(
                  'absolute flex items-center rounded-none border px-3 text-left text-ui transition-colors hover:border-foreground/40',
                  p.depth === 0 && 'bg-foreground font-semibold text-background',
                  p.depth === 1 && (p.node.children.length ? 'bg-card font-semibold' : 'bg-card font-medium'),
                  p.depth === 2 && 'bg-surface-travail text-foreground/85',
                  picked.name === p.node.name && 'ring-2 ring-foreground/40',
                )}
              >
                <span className="truncate">{p.node.name}</span>
                {p.node.children.length > 0 && p.depth === 1 && <span className="ml-auto font-mono text-note text-muted-foreground">{p.node.children.length}</span>}
              </button>
            ))}
          </div>
        </Canvas>
      </div>
    </div>
  )
}
