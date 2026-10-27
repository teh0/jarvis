// A mermaid diagram drawn in a message, in the theme's colours.
import { useEffect, useId, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { CodeBlock, CopyButton } from '@/components/design/code'
import { Code, Maximize2 } from '@/components/design/icons'
import { Lightbox } from '@/components/ui/dialog'
import { Figure, HeadButton } from '@/components/design/figure'

// ── A diagram (Mermaid) ────────────────────────────────────────────────────

let mermaid: Promise<typeof import('mermaid').default> | null = null

/** A CSS colour as hex, through a pixel: Mermaid computes shades and reads no oklch. */
function hexOf(css: string): string {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d')
  if (!g) return css
  g.fillStyle = css
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return `#${[r, gr, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

/** Mermaid, loaded once, in the window's colours: boxes on the raised surface, lines in the muted ink, Geist. */
function mermaidReady(): Promise<typeof import('mermaid').default> {
  mermaid ??= import('mermaid').then(({ default: m }) => {
    // A role resolved through an element: its value is a mix of variables that a canvas can't read.
    const probe = document.body.appendChild(document.createElement('i'))
    const v = (role: string): string => {
      probe.style.color = `var(${role})`
      return hexOf(getComputedStyle(probe).color)
    }
    const ink = v('--text-strong')
    const reading = v('--text-default')
    const muted = v('--text-muted')
    const box = v('--bg-surface-highest')
    const rule = v('--border-strong')
    const panel = v('--bg-base-low')
    const floor = v('--bg-surface-high')
    probe.remove()
    const font = getComputedStyle(document.body).getPropertyValue('--font-sans').trim() || 'system-ui'
    m.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      fontFamily: font,
      flowchart: { curve: 'basis', padding: 14 },
      themeVariables: {
        darkMode: true,
        background: floor,
        fontFamily: font,
        fontSize: '14px',
        primaryColor: box,
        primaryTextColor: ink,
        primaryBorderColor: rule,
        secondaryColor: panel,
        secondaryTextColor: reading,
        secondaryBorderColor: rule,
        tertiaryColor: panel,
        tertiaryTextColor: reading,
        tertiaryBorderColor: rule,
        lineColor: muted,
        textColor: reading,
        mainBkg: box,
        nodeBorder: rule,
        clusterBkg: panel,
        clusterBorder: rule,
        titleColor: ink,
        edgeLabelBackground: floor,
        noteBkgColor: panel,
        noteTextColor: reading,
        noteBorderColor: rule,
        actorBkg: box,
        actorBorder: rule,
        actorTextColor: ink,
        actorLineColor: muted,
        signalColor: muted,
        signalTextColor: reading,
        labelBoxBkgColor: box,
        labelBoxBorderColor: rule,
        labelTextColor: ink,
        loopTextColor: reading,
        activationBkgColor: panel,
        activationBorderColor: rule,
        sequenceNumberColor: floor,
      },
    })
    return m
  })
  return mermaid
}

let drawn = 0

/** A ```mermaid block: drawn once it parses (a beat after the last change, so a diagram being written isn't redrawn on each word). */
export function Diagram({ code }: { code: string }): React.JSX.Element {
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
  const [source, setSource] = useState(false)
  const [big, setBig] = useState(false)
  const base = useId().replace(/[^a-zA-Z0-9]/g, '')
  useEffect(() => {
    let alive = true
    const wait = setTimeout(() => {
      void mermaidReady()
        .then(async (m) => {
          if (!(await m.parse(code, { suppressErrors: true }))) throw new Error('parse')
          const { svg } = await m.render(`mmd${base}${++drawn}`, code)
          if (alive) {
            setSvg(svg)
            setFailed(false)
          }
        })
        .catch(() => {
          if (alive) setFailed(true)
          // Mermaid leaves its error drawing in the body.
          document.querySelectorAll('body > [id^="dmmd"]').forEach((n) => n.remove())
        })
    }, 250)
    return () => {
      alive = false
      clearTimeout(wait)
    }
  }, [code, base])
  if (!svg) return <CodeBlock code={code} lang={failed ? 'mermaid' : ''} />
  // Fitted to the column, but never under 80 % of its size: a wide diagram scrolls sideways rather than shrinking
  // its words to 8 px (first real run, a left-to-right flow of six boxes).
  const natural = Number(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(svg)?.[1] ?? 0)
  const drawing = <div className="rich-diagram" style={natural ? ({ '--natural': `${Math.round(natural * 0.8)}px` } as React.CSSProperties) : undefined} dangerouslySetInnerHTML={{ __html: svg }} />
  return (
    <Figure
      kind={t('rich.diagram')}
      actions={
        <>
          <HeadButton on={source} onClick={() => setSource((x) => !x)} icon={Code} label={t('rich.code')} />
          <HeadButton onClick={() => setBig(true)} icon={Maximize2} label={t('rich.enlarge')} />
          <CopyButton text={code} label={false} />
        </>
      }
    >
      {source ? <CodeBlock code={code} lang="" /> : <div className="overflow-x-auto px-4 py-5">{drawing}</div>}
      {big && (
        <Lightbox label={t('rich.enlarge')} onClose={() => setBig(false)}>
          <div className="rich-enlarged max-h-full max-w-full overflow-auto rounded-card border border-subtle bg-surface-high p-8">{drawing}</div>
        </Lightbox>
      )}
    </Figure>
  )
}
