// The field under a question's choices, one per answer form (questionForms.mjs).
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { AnswerForm } from '../../../../shared/questionForms.mjs'
import { t, type MessageKey } from '../../../../shared/i18n'
import { withFiles } from '@/components/conversation/attachments'
import { imageTag, withoutImage } from '../../../../shared/inlineImages'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Attachment, FileText, Plus, X } from '@/components/ui/icons'
import { useHeld } from '@/components/conversation/drafts'

export type FieldProps = {
  /** what goes in, in a few words: the question's own, else the form's */
  placeholder: string
  /** no choices above it: the field is the whole answer, drawn larger */
  alone: boolean
  /** what the field holds now, as it goes to the AI ('' while empty) */
  onChange: (value: string) => void
  /** ↵ in the field, with something in it */
  onSubmit: (value: string) => void
  onFocus: () => void
  /** where what it holds is kept while you are elsewhere (drafts.ts, `useHeld`); empty, not kept */
  kept: string
}

/** A field's own key under the question's. */
const under = (kept: string, name: string): string => (kept ? `${kept}:${name}` : '')

const fieldClass =
  'w-full rounded-control border border-muted bg-input px-3 py-2.5 text-sm text-default outline-none transition-colors duration-120 placeholder:text-muted focus:border-active'

/**
 * Each answer form, its field: the words one writes beside a choice (`one`, `many`), a text, links, files. Adding a
 * form is adding its line here, its line in ANSWERS and its example in the kit; `questionForms.test.ts` checks all three.
 * The field marked `data-own` takes the cursor when the question has no choice.
 */
export const ANSWER_FIELDS: Record<AnswerForm, { Field: (p: FieldProps) => React.JSX.Element; placeholder: MessageKey }> = {
  one: { Field: Words, placeholder: 'questionCard.otherThing' },
  many: { Field: Words, placeholder: 'questionCard.otherThing' },
  text: { Field: Words, placeholder: 'questionCard.otherThing' },
  link: { Field: Links, placeholder: 'questionCard.link' },
  file: { Field: Files, placeholder: 'questionCard.file' },
}

/** A file joined to an answer: its path for the AI, its name, an image's picture. */
type Joined = { name: string; path: string; url?: string }

/** Whether a drag carries files (not a text, nor a link dragged from a page). */
const carriesFiles = (e: React.DragEvent): boolean => [...e.dataTransfer.types].includes('Files')

/**
 * One's own words: a line beside the choices, a box when it is the whole answer. ↵ sends, ⇧↵ goes to the line. An image
 * dropped or pasted joins it as the composer's do (Theo, 2026-11-05: « glisser une image pour illustrer mon propos »,
 * « le même comportement de numéroter les images dans le texte ») — its tag `[Image N]` where the caret is, its
 * picture under the field, enlarged on a click —; a file from the Finder joins by its name. A capture pasted, with no
 * file of its own, is kept first in Jarvis's folder. Their paths go under the heading the AI reads (`withFiles`), the
 * images first in their tags' order. The pane's own drop (the composer's) is left out while over the field.
 */
function Words({ placeholder, alone, onChange, onSubmit, onFocus, kept }: FieldProps): React.JSX.Element {
  const [own, setOwn] = useHeld(under(kept, 'own'), '')
  const [images, setImages] = useHeld<Joined[]>(under(kept, 'images'), [])
  const [files, setFiles] = useHeld<Joined[]>(under(kept, 'files'), [])
  const [enlarged, setEnlarged] = useState<number | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  // Counted here, not in the state's updater, which may run twice.
  const count = useRef(0)
  useEffect(() => {
    count.current = images.length
  }, [images])
  const value = (text: string): string => withFiles(text.trim(), [...images, ...files].map((j) => j.path)).trim()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    onChange(value(own))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, files, own])
  const placeImage = (j: Joined): void => {
    count.current += 1
    const tag = imageTag(count.current)
    const at = box.current?.selectionStart ?? null
    setOwn((t0) => {
      const pos = at === null ? t0.length : Math.min(at, t0.length)
      const before = t0.slice(0, pos)
      return `${before}${before && !/\s$/.test(before) ? ' ' : ''}${tag} ${t0.slice(pos).replace(/^ /, '')}`
    })
    setImages((x) => [...x, j])
  }
  const dropImage = (k: number): void => {
    setImages((x) => x.filter((_, n) => n !== k))
    setOwn((t0) => withoutImage(t0, k + 1))
  }
  const take = (list: Iterable<File>): void => {
    for (const f of list) {
      const path = window.atelier.pathForFile(f)
      if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) {
        if (path) setFiles((x) => (x.some((y) => y.path === path) ? x : [...x, { name: f.name, path }]))
        continue
      }
      const reader = new FileReader()
      reader.onload = () => {
        const url = String(reader.result)
        if (path) return placeImage({ name: f.name, path, url })
        void window.atelier.keepAnswerImage(url.split(',')[1] ?? '', f.type).then((kept) => kept && placeImage({ name: kept.split('/').pop() ?? '', path: kept, url }))
      }
      reader.readAsDataURL(f)
    }
  }
  const media: Media[] = images.map((j, k) => ({ kind: 'image', src: j.url ?? '', alt: t('chatView.imageN', { n: k + 1 }) }))
  return (
    <div className="flex flex-col gap-2">
      <MediaViewer items={media} index={enlarged} onIndex={setEnlarged} />
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          take(e.target.files ?? [])
          e.target.value = ''
          box.current?.focus()
        }}
      />
      <textarea
        ref={box}
        data-own=""
        value={own}
        onChange={(e) => setOwn(e.target.value)}
        onFocus={onFocus}
        onPaste={(e) => {
          const pasted = [...e.clipboardData.files]
          if (pasted.length === 0) return
          e.preventDefault()
          take(pasted)
        }}
        onDragEnter={(e) => carriesFiles(e) && e.stopPropagation()}
        onDragLeave={(e) => carriesFiles(e) && e.stopPropagation()}
        onDragOver={(e) => {
          if (!carriesFiles(e)) return
          e.preventDefault()
          e.stopPropagation()
        }}
        onDrop={(e) => {
          if (!carriesFiles(e)) return
          e.preventDefault()
          e.stopPropagation()
          take(e.dataTransfer.files)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (own.trim() || images.length + files.length > 0)) {
            e.preventDefault()
            onSubmit(value(own))
          }
        }}
        rows={1}
        placeholder={placeholder}
        className={cn(fieldClass, 'max-h-40 resize-none [field-sizing:content]', alone ? 'min-h-24' : 'min-h-10')}
      />
      {/* What is joined, and the way to join without a drag (Theo, 2026-11-05: « un bouton pour ajouter des médias si
          j'ai la flemme de faire un drag and drop »). */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="quiet" size="xs" type="button" onClick={() => picker.current?.click()} className="text-muted">
          <Attachment />
          {t('conversation.attach')}
        </Button>
          {images.map((j, k) => (
            <span key={j.path} title={j.path} className="flex h-10 min-w-0 items-center gap-2 rounded-control border border-muted bg-input pr-1 pl-1 text-sm text-default">
              <Pressable onClick={() => setEnlarged(k)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
                <img src={j.url} alt={t('chatView.imageN', { n: k + 1 })} className="size-8 rounded-cell object-cover" />
              </Pressable>
              <span className="shrink-0 font-mono text-xs text-muted">{imageTag(k + 1)}</span>
              <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => dropImage(k)} className="text-faint">
                <X className="size-3" />
              </Button>
            </span>
          ))}
          {files.map((j) => (
            <span key={j.path} title={j.path} className="flex h-10 min-w-0 items-center gap-2 rounded-control border border-muted bg-input pr-1 pl-3 text-sm text-default">
              <FileText className="size-4 shrink-0 text-faint" />
              <span className="max-w-48 min-w-0 truncate font-mono text-xs">{j.name}</span>
              <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => setFiles((x) => x.filter((y) => y.path !== j.path))} className="text-faint">
                <X className="size-3" />
              </Button>
            </span>
          ))}
      </div>
    </div>
  )
}

/** Links, one per line, another line offered once the last is filled; they go as lines. */
function Links({ placeholder, onChange, onSubmit, onFocus, kept }: FieldProps): React.JSX.Element {
  const [links, setLinks] = useHeld<string[]>(under(kept, 'links'), [''])
  const said = (all: string[]): string => all.map((l) => l.trim()).filter(Boolean).join('\n')
  return (
    <div className="flex flex-col gap-2">
      {links.map((l, k) => (
        <input
          key={k}
          data-own={k === 0 ? '' : undefined}
          autoFocus={k === links.length - 1 && k > 0}
          value={l}
          onChange={(e) => {
            const all = links.map((x, i) => (i === k ? e.target.value : x))
            setLinks(all)
            onChange(said(all))
          }}
          onFocus={onFocus}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && said(links)) {
              e.preventDefault()
              onSubmit(said(links))
            }
          }}
          placeholder={placeholder}
          className={cn(fieldClass, 'h-10 py-0 font-mono text-sm placeholder:font-sans')}
        />
      ))}
      {links[links.length - 1].trim() && (
        <Button variant="link" size="inline" type="button" onClick={() => setLinks((all) => [...all, ''])} className="flex h-7 w-fit items-center gap-1.5 text-xs text-subtle">
          <Plus className="size-3.5" />
          {t('questionCard.addLink')}
        </Button>
      )}
    </div>
  )
}

/** Files, dropped on the zone or chosen: their paths go under the heading the AI knows (`withFiles`), it reads them. */
function Files({ placeholder, onChange, onFocus, kept }: FieldProps): React.JSX.Element {
  const [files, setFiles] = useHeld<{ name: string; path: string }[]>(under(kept, 'files'), [])
  const [over, setOver] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const set = (all: { name: string; path: string }[]): void => {
    setFiles(all)
    onChange(withFiles('', all.map((f) => f.path)).trim())
  }
  const add = (list: Iterable<File>): void => {
    const more = [...list].map((f) => ({ name: f.name, path: window.atelier.pathForFile(f) })).filter((f) => f.path && !files.some((x) => x.path === f.path))
    if (more.length > 0) set([...files, ...more])
  }
  return (
    <div className="flex flex-col gap-2">
      <input ref={picker} type="file" multiple hidden onChange={(e) => (add(e.target.files ?? []), (e.target.value = ''))} />
      {files.map((f) => (
        <span key={f.path} title={f.path} className="flex h-9 min-w-0 items-center gap-2 rounded-control border border-muted bg-input pr-1 pl-3 text-sm text-default">
          <FileText className="size-4 shrink-0 text-faint" />
          <span className="min-w-0 flex-1 truncate font-mono">{f.name}</span>
          <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => set(files.filter((x) => x.path !== f.path))} className="text-faint">
            <X className="size-3" />
          </Button>
        </span>
      ))}
      <Pressable
        data-own=""
        onFocus={onFocus}
        onClick={() => picker.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          add(e.dataTransfer.files)
        }}
        className={cn(fieldClass, 'flex min-h-16 cursor-pointer items-center justify-center gap-2 border-dashed text-muted', over && 'border-active text-default')}
      >
        <Plus className="size-4" />
        {placeholder}
      </Pressable>
    </div>
  )
}
