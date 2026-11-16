// A mermaid diagram drawn in a message, in the theme's colours.
import { useEffect, useId, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { CodeBlock, CopyButton } from '@/components/content/code'
import { Code, Maximize2 } from '@/components/ui/icons'
import { MediaViewer } from '@/components/ui/media-viewer'
import { Figure, HeadButton } from '@/components/content/figure'
import { Pressable } from '@/components/ui/pressable'
import { diagramTitle, KeepButton, keyOf, type KeptMedia } from '@/components/content/keep'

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

/** Mermaid, loaded once, in the window's colours: boxes on the raised surface, lines in the muted ink, the text face. */
export function mermaidReady(): Promise<typeof import('mermaid').default> {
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

/** A Mermaid source drawn as SVG, once it parses (a beat after the last change, so a diagram being written isn't redrawn on each word): '' until then, `failed` when it doesn't. */
export function useMermaid(code: string): { svg: string; failed: boolean } {
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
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
  return { svg, failed }
}

/** A drawn diagram, whole: its own width and ratio, read in its viewBox, for the media's frame to scale it down (index.css, `.rich-diagram`). */
export function Drawing({ svg }: { svg: string }): React.JSX.Element {
  const box = /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(svg)
  const [w, h] = [Number(box?.[1] ?? 0), Number(box?.[2] ?? 0)]
  const size = w && h ? ({ '--w': `${Math.round(w)}px`, '--ratio': w / h } as React.CSSProperties) : undefined
  return <div className="rich-diagram" style={size} dangerouslySetInnerHTML={{ __html: svg }} />
}

/** A ```mermaid block: drawn once it parses, at most a media's size in the thread, its real size in the viewer. */
export function Diagram({ code }: { code: string }): React.JSX.Element {
  const { svg, failed } = useMermaid(code)
  const [source, setSource] = useState(false)
  const [big, setBig] = useState(false)
  if (!svg) return <CodeBlock code={code} lang={failed ? 'mermaid' : ''} />
  const drawing = <Drawing svg={svg} />
  const media: KeptMedia = { kind: 'diagram', title: diagramTitle(code), source: code }
  const anchor = keyOf(media)
  return (
    <Figure
      kind={t('rich.diagram')}
      media={anchor}
      actions={
        <>
          <HeadButton on={source} onClick={() => setSource((x) => !x)} icon={Code} label={t('rich.code')} />
          <HeadButton onClick={() => setBig(true)} icon={Maximize2} label={t('rich.enlarge')} />
          <KeepButton media={media} anchor={anchor} head />
          <CopyButton text={code} label={false} />
        </>
      }
    >
      {source ? (
        <CodeBlock code={code} lang="" />
      ) : (
        <Pressable onClick={() => setBig(true)} title={t('rich.enlarge')} className="block w-full cursor-zoom-in px-4 py-5">
          {drawing}
        </Pressable>
      )}
      <MediaViewer items={[{ kind: 'drawing', node: <div className="rich-enlarged">{drawing}</div>, alt: t('rich.diagram') }]} index={big ? 0 : null} onIndex={(k) => setBig(k !== null)} />
    </Figure>
  )
}
