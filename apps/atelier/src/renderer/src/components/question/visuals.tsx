// A question about something visual: each choice shows its pictures first (Theo, 2026-11-18: « aucun lien entre la conv
// et les ressources pour lesquelles on demande mon avis »), what it asks a verdict on shows above them (Theo,
// 2026-12-04: « un truc qu'il ne me montre même pas »), and the question links to where they live on the canvas.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { CanvasFrame } from '../../../../shared/canvas'
import { isMark, isPhone, shownPaths, visualPaths, type QuestionVisual, type QuestionVisuals } from '../../../../shared/questionVisuals'
import { Inline, splitCost, type AskQuestion } from '@/components/question/ask'
import { FrameBody } from '@/components/canvas/canvasFrame'
import { useSnapshots } from '@/components/canvas/useSnapshots'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { FileReaderSheet } from '@/components/project/fileReaderSheet'
import { langOfFile, useTokens } from '@/components/content/code'
import type { FileContent } from '../../../../shared/types'
import { Pressable } from '@/components/ui/pressable'
import { ChevronRight, ImageIcon, Maximize2 } from '@/components/ui/icons'
import { onGitChange, useGitWatch } from '@/lib/gitWatch'
import { focusDesign } from '@/lib/designFocus'
import { navigation } from '@/lib/navigation'

type Option = AskQuestion['options'][number]

/** Where the question was asked: its project, the session's folder — what its pictures are read in. */
export const QuestionWhere = createContext<{ project: string; cwd: string } | null>(null)

/**
 * The question's pictures, read in its project (main/questionVisuals.ts) and again as the project's files move — and
 * where it lives on the canvas, when it names it; null when it has neither or nowhere to read them, undefined while
 * they come.
 */
export function useQuestionVisuals(q: AskQuestion): QuestionVisuals | null | undefined {
  const where = useContext(QuestionWhere)
  const paths = useMemo(() => visualPaths(q), [q])
  const key = `${paths.join('\n')}\n${JSON.stringify(q.canvas ?? null)}`
  const asks = paths.length > 0 || !!q.canvas
  const [got, setGot] = useState<{ key: string; v: QuestionVisuals | null } | null>(null)
  const read = (): void => {
    if (!where?.project || !asks) return
    void window.atelier
      .questionVisuals(where.project, where.cwd, paths, q.canvas)
      .catch(() => null)
      .then((v) => setGot({ key, v }))
  }
  useEffect(read, [where?.project, where?.cwd, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useGitWatch(where?.project ?? '', read)
  if (!where?.project || !asks) return null
  return got?.key === key ? got.v : undefined
}

/** The pages among pictures, drawn by a snapshot (useSnapshots). */
const pageFrames = (list: QuestionVisual[]): CanvasFrame[] => list.flatMap((p) => (p.frame && (p.frame.kind === 'html' || p.frame.kind === 'tokens') ? [p.frame] : []))

/** A file as given: read, else said missing — once read (undefined while it comes). */
const visualOf = (path: string, v: QuestionVisuals | null | undefined): QuestionVisual =>
  v?.visuals[path.trim()] ?? { path, frame: null, url: '', problem: v === undefined ? undefined : 'missing' }

/** The pictures of one choice, as given: those read, the rest said missing; a text file is no choice's picture. */
const picturesOf = (o: Option, v: QuestionVisuals | null | undefined): QuestionVisual[] =>
  (o.visuals ?? []).map((path) => {
    const p = visualOf(path, v)
    return p.file ? { ...p, problem: 'kind' } : p
  })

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
 * What the question asks about, above its choices (`shows`): each thing large enough to judge, side by side — a page
 * or a frame as the canvas draws it, an image, a text file's first lines scrolled in place —, its name under it. A
 * click shows it whole: a picture in the app's viewer (← → between them, Esc), a file in the wide reader.
 */
export function AskedAbout({ q, visuals }: { q: AskQuestion; visuals: QuestionVisuals | null | undefined }): React.JSX.Element | null {
  const where = useContext(QuestionWhere)
  const slug = visuals?.slug ?? ''
  const list = shownPaths(q).map((path) => visualOf(path, visuals))
  const frames = useMemo(() => pageFrames(list), [visuals]) // eslint-disable-line react-hooks/exhaustive-deps
  const shots = useSnapshots(slug, frames)
  const pictures = list.filter((p) => p.frame)
  const [at, setAt] = useState<number | null>(null)
  const [file, setFile] = useState<string | null>(null)
  if (list.length === 0) return null
  const nameOf = (p: QuestionVisual): string => p.path.split('/').pop() ?? p.path
  const open = (p: QuestionVisual): void => (p.frame ? setAt(pictures.indexOf(p)) : p.file ? setFile(p.path) : undefined)
  return (
    <div role="group" aria-label={t('questionCard.visual.shown')} className={cn('grid min-w-0 gap-3', list.length === 1 ? 'grid-cols-1' : list.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
      {list.map((p) => (
        <figure key={p.path} className="group/picture relative flex min-w-0 flex-col overflow-hidden border border-subtle bg-base-lowest">
          {p.frame ? (
            <div className={cn('flex min-w-0 items-center justify-center p-2', list.length === 1 ? 'h-80' : 'h-60')}>
              <div className="flex size-full items-center justify-center">
                <Scaled frame={p.frame} slug={slug} url={p.url} snapshot={shots[p.frame.id]} fit />
              </div>
            </div>
          ) : p.file && where?.project ? (
            <TextPeek cwd={where.project} path={p.path} tall={list.length === 1} />
          ) : (
            <div className="h-40 p-2">
              <Missing p={p} phone={false} />
            </div>
          )}
          <figcaption className="truncate border-t border-subtle px-3 py-1.5 font-mono text-xs text-muted" title={p.path}>
            {nameOf(p)}
          </figcaption>
          {(p.frame || p.file) && (
            <Pressable onClick={() => open(p)} aria-label={t('questionCard.visual.enlarge', { name: nameOf(p) })} title={t('questionCard.visual.enlarge', { name: nameOf(p) })} className="absolute inset-0 z-10 cursor-zoom-in">
              <Maximize2 aria-hidden className="absolute top-2 right-2 size-4 text-muted opacity-0 transition-opacity duration-120 group-hover/picture:opacity-100" />
            </Pressable>
          )}
        </figure>
      ))}
      <MediaViewer items={pictures.map((p) => mediaOf(p, nameOf(p)))} index={at} onIndex={setAt} />
      {where?.project && <FileReaderSheet cwd={where.project} file={file ? { path: file, against: 'worktree', view: 'content' } : null} onClose={() => setFile(null)} />}
    </div>
  )
}

/** How many lines of a file the card shows; the reader opened on a click has them all. */
const PEEK_LINES = 80

/** A text file's first lines, coloured and numbered, scrolled in place; read again as the project's files move. */
function TextPeek({ cwd, path, tall }: { cwd: string; path: string; tall: boolean }): React.JSX.Element {
  const [content, setContent] = useState<FileContent | null>(null)
  useEffect(() => {
    const read = (): void => void window.atelier.repoFileContent(cwd, path).then(setContent).catch(() => setContent({ kind: 'missing' }))
    read()
    return onGitChange(cwd, read)
  }, [cwd, path])
  const lines = content?.kind === 'text' ? content.text.split('\n').slice(0, PEEK_LINES) : []
  const tokens = useTokens(lines.join('\n'), langOfFile(path))
  return (
    <div className={cn('overflow-auto py-1.5 font-mono text-xs leading-5', tall ? 'h-80' : 'h-60')}>
      {content?.kind === 'text' ? (
        lines.map((text, i) => (
          <div key={i} className="flex">
            <span className="w-9 shrink-0 pr-3 text-right text-muted/45 select-none">{i + 1}</span>
            <span className="pr-3 whitespace-pre">{tokens?.[i] ? tokens[i].map((x, k) => <span key={k} className="tok" style={x.style}>{x.content}</span>) : text || ' '}</span>
          </div>
        ))
      ) : (
        <p className="px-3 text-muted">{!content ? t('setupView.reading') : content.kind === 'image' ? t('fileReader.binary') : t(`fileReader.${content.kind}`)}</p>
      )}
    </div>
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
  const frames = useMemo(() => pageFrames(pictures.flat()), [visuals]) // eslint-disable-line react-hooks/exhaustive-deps
  const shots = useSnapshots(slug, frames)
  // Every picture of every choice, in order, for the viewer: ← → go from one to the next.
  const shown = pictures.flatMap((list, k) => list.flatMap((p) => (p.frame ? [{ k, p }] : [])))
  const [at, setAt] = useState<number | null>(null)
  const media: Media[] = shown.map(({ k, p }) => mediaOf(p, q.options[k].label, q.options[k].why?.trim() || splitCost(q.options[k].description ?? '').why || undefined))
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
function mediaOf(p: QuestionVisual, title: string, caption?: string): Media {
  const f = p.frame!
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

/**
 * A frame drawn as the canvas draws it, at its own size, scaled to the height it is given — or, `fit`, to fit whole in
 * the box that holds it.
 */
function Scaled({ frame: f, slug, url, snapshot, fit = false }: { frame: CanvasFrame; slug: string; url: string; snapshot: string | null | undefined; fit?: boolean }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useLayoutEffect(() => {
    const el = fit ? box.current?.parentElement : box.current
    if (!el) return
    const measure = (): void => setScale(fit ? Math.min(el.clientHeight / f.height, el.clientWidth / f.width) : el.clientHeight / f.height)
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    return () => seen.disconnect()
  }, [f.height, f.width, fit])
  return (
    <div
      ref={box}
      className={cn('relative overflow-hidden bg-surface-high', !fit && 'h-full', isPhone(f) && 'rounded-control')}
      style={fit ? { width: f.width * scale, height: f.height * scale } : { aspectRatio: `${f.width} / ${f.height}` }}
    >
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
