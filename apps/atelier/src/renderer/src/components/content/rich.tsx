import { useState } from 'react'
import type { Components, Options } from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { t } from '../../../../shared/i18n'
import { codeComponents } from './code'
import { InfoIcon, TriangleAlert, Idea } from '../ui/icons'
import { Diagram } from '@/components/content/diagram'
import { Chart } from '@/components/content/chart'
import { cardClass } from '@/components/ui/card'
import { ThreadImage } from '@/components/content/keep'
import { MediaViewer } from '@/components/ui/media-viewer'
import { MEDIA_CAP, MEDIA_HEIGHT } from '@/components/content/figure'
import { cn } from 'cn'

/**
 * What the AI draws in its Markdown, as ChatGPT and Claude do (Theo, 2026-10-26: it should draw charts
 * and diagrams) — no tool, a block in its text that the screen draws: a ```mermaid diagram, a ```chart of numbers,
 * $math$, a callout (`> [!NOTE]`). It streams with the reply, stays in the transcript and the export, and reads as
 * text in a terminal. Until a block parses (a diagram still being written), it shows as code.
 */

// ── Callouts (`> [!NOTE]`, GitHub's) ──────────────────────────────────────

const CALLOUT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i
type Tone = 'note' | 'tip' | 'important' | 'warning' | 'caution'

type MdNode = { type: string; value?: string; children?: MdNode[]; data?: { hProperties?: Record<string, string> } }

/** A quote that opens on `[!NOTE]` (and its kin) becomes a callout: the marker leaves the text, its tone goes on the quote. */
function remarkCallouts() {
  const walk = (n: MdNode): void => {
    if (n.type === 'blockquote') {
      const p = n.children?.[0]
      const first = p?.type === 'paragraph' ? p.children?.[0] : undefined
      const m = first?.type === 'text' && first.value ? CALLOUT.exec(first.value) : null
      if (m && first) {
        first.value = (first.value ?? '').slice(m[0].length)
        n.data = { ...n.data, hProperties: { ...n.data?.hProperties, 'data-callout': m[1].toLowerCase() } }
      }
    }
    n.children?.forEach(walk)
  }
  return (tree: MdNode): void => walk(tree)
}

const TONE_ICON: Record<Tone, typeof InfoIcon> = { note: InfoIcon, tip: Idea, important: InfoIcon, warning: TriangleAlert, caution: TriangleAlert }

// ── What Markdown readers plug in ──────────────────────────────────────────

export const richRemark: NonNullable<Options['remarkPlugins']> = [[remarkMath, { singleDollarTextMath: true }], remarkCallouts]
export const richRehype: NonNullable<Options['rehypePlugins']> = [[rehypeKatex, { throwOnError: false, strict: false }]]

/** The code blocks as code, a diagram or a chart; a callout as one. Spread over `codeComponents`' place. */
export const richComponents: Components = {
  img: ({ src, alt }) => <ProseImage src={typeof src === 'string' ? src : ''} alt={alt ?? ''} />,
  pre: (props) => {
    const el = props.node?.children[0] as { properties?: { className?: string[] }; children?: { value?: string }[] } | undefined
    const lang = (el?.properties?.className ?? []).find((c) => c.startsWith('language-'))?.slice(9) ?? ''
    const text = (el?.children ?? []).map((c) => c.value ?? '').join('').replace(/\n$/, '')
    if (lang === 'mermaid') return <Diagram code={text} />
    if (lang === 'chart') return <Chart source={text} />
    const Pre = codeComponents.pre as (p: typeof props) => React.JSX.Element
    return <Pre {...props} />
  },
  blockquote: ({ children, ...rest }) => {
    const tone = (rest as Record<string, unknown>)['data-callout'] as Tone | undefined
    if (!tone) return <blockquote>{children}</blockquote>
    const Icon = TONE_ICON[tone]
    return (
      <div className={`rich-callout not-prose px-3.5 py-2.5 ${cardClass('top')}`} data-tone={tone}>
        <span className="rich-callout-head">
          <Icon className="size-3.5" />
          {t(`rich.callout.${tone}`)}
        </span>
        <div className="rich-callout-body">{children}</div>
      </div>
    )
  },
}

/** A picture in a message, a media's measure at most, opened in large on a click. */
function ProseImage({ src, alt }: { src: string; alt: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <span className={cn('block', MEDIA_CAP)}>
        <ThreadImage src={src} alt={alt} title={alt || t('gallery.kind.image')} onOpen={() => setOpen(true)} className={cn('w-auto', MEDIA_HEIGHT)} />
      </span>
      <MediaViewer items={[{ kind: 'image', src, alt: alt || t('chatView.imageN', { n: 1 }), caption: alt || undefined }]} index={open ? 0 : null} onIndex={(k) => setOpen(k !== null)} />
    </>
  )
}
