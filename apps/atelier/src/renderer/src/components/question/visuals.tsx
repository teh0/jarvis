// A question about something visual: each choice shows its pictures first (Theo, 2026-11-18: « aucun lien entre la conv
// et les ressources pour lesquelles on demande mon avis »), and the question links to where they live on the canvas.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { CanvasFrame } from '../../../../shared/canvas'
import { isMark, isPhone, visualPaths, type QuestionVisual, type QuestionVisuals } from '../../../../shared/questionVisuals'
import { Inline, splitCost, type AskQuestion } from '@/components/question/ask'
import { FrameBody } from '@/components/canvas/canvasFrame'
import { useSnapshots } from '@/components/canvas/useSnapshots'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Pressable } from '@/components/ui/pressable'
import { ChevronRight, ImageIcon, Maximize2 } from '@/components/ui/icons'
import { useGitWatch } from '@/lib/gitWatch'
import { focusDesign } from '@/lib/designFocus'
import { navigation } from '@/lib/navigation'

type Option = AskQuestion['options'][number]

/** Where the question was asked: its project, the session's folder — what its pictures are read in. */
export const QuestionWhere = createContext<{ project: string; cwd: string } | null>(null)

/**
 * The question's pictures, read in its project (main/questionVisuals.ts) and again as the project's files move; null
 * when it has none or nowhere to read them, undefined while they come.
 */
export function useQuestionVisuals(q: AskQuestion): QuestionVisuals | null | undefined {
  const where = useContext(QuestionWhere)
  const paths = useMemo(() => visualPaths(q), [q])
  const key = paths.join('\n')
  const [got, setGot] = useState<{ key: string; v: QuestionVisuals | null } | null>(null)
  const read = (): void => {
    if (!where?.project || paths.length === 0) return
    void window.atelier
      .questionVisuals(where.project, where.cwd, paths, q.canvas)
      .catch(() => null)
      .then((v) => setGot({ key, v }))
  }
  useEffect(read, [where?.project, where?.cwd, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useGitWatch(where?.project ?? '', read)
  if (!where?.project || paths.length === 0) return null
  return got?.key === key ? got.v : undefined
}

/** The pictures of one choice, as given: those read, the rest said missing. */
const picturesOf = (o: Option, v: QuestionVisuals | null | undefined): QuestionVisual[] =>
  (o.visuals ?? []).map((p) => v?.visuals[p.trim()] ?? { path: p, frame: null, url: '', problem: v === undefined ? undefined : 'missing' })

/**
 * « Voir sur le canevas › Logo › Le logo »: the project's Design page opens beside the conversation on that section, the
 * pictures asked about ringed; the question stays open.
 */
export function CanvasLink({ visuals }: { visuals: QuestionVisuals | null | undefined }): React.JSX.Element | null {
  const where = useContext(QuestionWhere)
  const place = visuals?.place
  if (!where?.project || !place) return null
  const open = (): void => {
    focusDesign({ project: where.project, deliverable: place.deliverable, section: place.section, frames: place.frames })
    navigation.current?.openDesign?.(where.project)
  }
  return (
    <Pressable onClick={open} className="group/link -mt-1 flex w-fit min-w-0 items-center gap-1.5 text-sm text-muted transition-colors duration-120 hover:text-default">
      <ImageIcon aria-hidden className="size-3.5 shrink-0" />
      <span className="shrink-0">{t('questionCard.visual.onCanvas')}</span>
      <ChevronRight aria-hidden className="size-3 shrink-0 text-faint" />
      <span className="truncate text-default">{place.name}</span>
      {place.section && (
        <>
          <ChevronRight aria-hidden className="size-3 shrink-0 text-faint" />
          <span className="truncate text-default">{place.section}</span>
        </>
      )}
    </Pressable>
  )
}

/**
 * The choices as cards side by side, each its pictures first — big enough to judge: a mark large and at the sizes it
 * will live at, screens as phones side by side —, its name and one line under them; its why and cost behind « Lire le
 * détail » under the row. A click on a picture shows it whole (the app's viewer, ← → between them, Esc); a click on
 * the name picks it, a double click answers. `row` draws a choice's words (view.tsx), the same as a list's.
 */
export function VisualChoices({
  q,
  visuals,
  row,
}: {
  q: AskQuestion
  visuals: QuestionVisuals | null | undefined
  row: (k: number, picture: React.ReactNode) => React.ReactNode
}): React.JSX.Element {
  const slug = visuals?.slug ?? ''
  const pictures = q.options.map((o) => picturesOf(o, visuals))
  const frames = useMemo(() => pictures.flat().flatMap((p) => (p.frame && p.frame.kind === 'html' ? [p.frame] : [])), [visuals]) // eslint-disable-line react-hooks/exhaustive-deps
  const shots = useSnapshots(slug, frames)
  // Every picture of every choice, in order, for the viewer: ← → go from one to the next.
  const shown = pictures.flatMap((list, k) => list.flatMap((p) => (p.frame ? [{ k, p }] : [])))
  const [at, setAt] = useState<number | null>(null)
  const media: Media[] = shown.map(({ k, p }) => mediaOf(q.options[k], p))
  const count = q.options.length
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="presentation" className={cn('grid min-w-0 gap-3', count === 1 ? 'grid-cols-1' : count === 2 || count === 4 ? 'grid-cols-2' : 'grid-cols-3')}>
        {q.options.map((o, k) =>
          row(
            k,
            <Pictures
              key={k}
              list={pictures[k]}
              slug={slug}
              shots={shots}
              name={o.label}
              onOpen={(p) => setAt(shown.findIndex((x) => x.p === p))}
            />,
          ),
        )}
      </div>
      <Detail options={q.options} />
      <MediaViewer items={media} index={at} onIndex={setAt} />
    </div>
  )
}

/** A picture large, in the app's viewer: a page live at its own size, a mark on its paper, an image as it is. */
function mediaOf(o: Option, p: QuestionVisual): Media {
  const f = p.frame!
  const title = o.label
  const caption = o.why?.trim() || splitCost(o.description ?? '').why || undefined
  if (f.kind === 'html')
    return { kind: 'drawing', alt: title, title, caption, node: <iframe src={p.url} title={title} className="block" style={{ width: f.width, height: f.height }} sandbox="allow-scripts allow-same-origin" /> }
  if (isMark(p.path))
    return { kind: 'drawing', alt: title, title, caption, node: <span className="question-paper block p-12"><img src={p.url} alt={title} className="size-96 object-contain" /></span> }
  return { kind: 'image', alt: title, title, caption, src: p.url }
}

/** A choice's pictures: one mark on its paper with its small sizes, else each picture side by side, scaled to the same height. */
function Pictures({ list, slug, shots, name, onOpen }: { list: QuestionVisual[]; slug: string; shots: Record<string, string | null>; name: string; onOpen: (p: QuestionVisual) => void }): React.JSX.Element {
  const enlarge = (p: QuestionVisual): React.ReactNode =>
    p.frame && (
      <Pressable onClick={() => onOpen(p)} aria-label={t('questionCard.visual.enlarge', { name })} title={t('questionCard.visual.enlarge', { name })} className="absolute inset-0 z-10 cursor-zoom-in">
        <Maximize2 aria-hidden className="absolute top-2 right-2 size-4 text-muted opacity-0 transition-opacity duration-120 group-hover/picture:opacity-100" />
      </Pressable>
    )
  if (list.length === 1 && list[0].frame && isMark(list[0].path)) {
    const p = list[0]
    return (
      <div className="group/picture relative flex flex-col">
        <div className="question-paper flex h-44 items-center justify-center p-6">
          <img src={p.url} alt={name} draggable={false} className="size-full object-contain" />
        </div>
        {/* The sizes it will live at: an app's icon, a tab's, on the light paper and on the night. */}
        <div className="flex items-center gap-3 border-t border-subtle bg-base-lowest px-3 py-2">
          {(['size-8', 'size-6', 'size-4'] as const).map((s) => (
            <img key={s} src={p.url} alt="" draggable={false} className={cn('question-paper object-contain p-0.5', s)} />
          ))}
          <span className="flex-1" />
          {(['size-8', 'size-4'] as const).map((s) => (
            <img key={s} src={p.url} alt="" draggable={false} className={cn('question-night object-contain', s)} />
          ))}
        </div>
        {enlarge(p)}
      </div>
    )
  }
  return (
    <div className="flex h-56 items-stretch justify-center gap-2 bg-base-lowest p-2">
      {list.map((p) => (
        <div key={p.path} className={cn('group/picture relative flex h-full justify-center', p.frame ? 'shrink-0' : 'min-w-0')}>
          {p.frame ? <Scaled frame={p.frame} slug={slug} url={p.url} snapshot={shots[p.frame.id]} /> : <Missing p={p} phone={list.some((x) => x.frame && isPhone(x.frame))} />}
          {enlarge(p)}
        </div>
      ))}
    </div>
  )
}

/** A frame drawn as the canvas draws it, at its own size, scaled to the height it is given. */
function Scaled({ frame: f, slug, url, snapshot }: { frame: CanvasFrame; slug: string; url: string; snapshot: string | null | undefined }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => setScale(el.clientHeight / f.height)
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    return () => seen.disconnect()
  }, [f.height])
  return (
    <div ref={box} className={cn('relative h-full overflow-hidden bg-surface-high', isPhone(f) && 'rounded-control')} style={{ aspectRatio: `${f.width} / ${f.height}` }}>
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: f.width, height: f.height, transform: `scale(${scale})`, visibility: scale ? undefined : 'hidden' }}>
        <FrameBody frame={f} slug={slug} url={url} snapshot={snapshot} live={false} />
      </div>
    </div>
  )
}

/** A picture that can't be shown: why, and the path given, in the shape of those beside it; never a broken card. */
function Missing({ p, phone }: { p: QuestionVisual; phone: boolean }): React.JSX.Element {
  return (
    <div className={cn('flex h-full max-w-full', phone ? 'aspect-[390/844]' : 'aspect-square', 'flex-col items-center justify-center gap-1.5 border border-dashed border-normal p-3 text-center')}>
      <ImageIcon aria-hidden className="size-5 text-faint" />
      {p.problem && <span className="text-xs text-muted">{t(`questionCard.visual.${p.problem}`)}</span>}
      <code className="max-w-full font-mono text-xs break-all text-faint">{p.path.split('/').pop()}</code>
    </div>
  )
}

/** « Lire le détail »: each choice's why and what it costs, under the row of pictures. */
function Detail({ options }: { options: Option[] }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const said = options.map((o) => {
    const parsed = splitCost(o.description ?? '')
    return { label: o.label, why: o.why?.trim() || parsed.why, cost: o.cost?.trim() || parsed.cost }
  })
  if (!said.some((s) => s.why || s.cost)) return null
  return (
    <div className="flex flex-col gap-3">
      <Pressable onClick={() => setOpen((x) => !x)} className="-ml-1 flex w-fit items-center gap-1 px-1 text-xs text-subtle transition-colors duration-120 hover:text-default">
        <ChevronRight aria-hidden className={cn('size-3.5 transition-transform duration-120', open && 'rotate-90')} />
        {t(open ? 'questionDialog.lessDetail' : 'questionDialog.moreDetail')}
      </Pressable>
      {open && (
        <dl className="flex flex-col gap-3">
          {said.map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5">
              <dt className="text-sm font-medium text-default">
                <Inline text={s.label} />
              </dt>
              {s.why && (
                <dd className="text-sm text-subtle">
                  <Inline text={s.why} />
                </dd>
              )}
              {s.cost && (
                <dd className="text-xs text-subtle">
                  <span className="font-medium text-default">{t('questionDialog.cost')}</span> <Inline text={s.cost} />
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
