// The field under a question's choices, one per answer form (questionForms.mjs).
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { AnswerForm } from '../../../../shared/questionForms.mjs'
import { t, type MessageKey } from '../../../../shared/i18n'
import { withFiles } from '@/components/conversation/attachments'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { FileText, Plus, X } from '@/components/ui/icons'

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
}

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

/**
 * Files and images dropped or pasted into a field (Theo, 2026-11-05: « dans la popup de réponse, glisser une image pour
 * illustrer mon propos »): a file from the Finder by its path; a capture pasted, with no file of its own, kept first in
 * Jarvis's folder. The pane's own drop (the composer's) is left out while over the field.
 */
function useJoined(): { joined: Joined[]; remove: (path: string) => void; take: (list: Iterable<File>) => void; dropProps: React.HTMLAttributes<HTMLElement> } {
  const [joined, setJoined] = useState<Joined[]>([])
  const add = (j: Joined): void => setJoined((x) => (x.some((y) => y.path === j.path) ? x : [...x, j]))
  const take = (list: Iterable<File>): void => {
    for (const f of list) {
      const path = window.atelier.pathForFile(f)
      const image = /^image\/(png|jpeg|gif|webp)$/.test(f.type)
      if (path && !image) add({ name: f.name, path })
      else if (image) {
        const reader = new FileReader()
        reader.onload = () => {
          const url = String(reader.result)
          if (path) return add({ name: f.name, path, url })
          void window.atelier.keepAnswerImage(url.split(',')[1] ?? '', f.type).then((kept) => kept && add({ name: f.name || kept.split('/').pop() || '', path: kept, url }))
        }
        reader.readAsDataURL(f)
      }
    }
  }
  const files = (e: React.DragEvent): boolean => [...e.dataTransfer.types].includes('Files')
  const dropProps: React.HTMLAttributes<HTMLElement> = {
    onDragEnter: (e) => files(e) && e.stopPropagation(),
    onDragLeave: (e) => files(e) && e.stopPropagation(),
    onDragOver: (e) => {
      if (!files(e)) return
      e.preventDefault()
      e.stopPropagation()
    },
    onDrop: (e) => {
      if (!files(e)) return
      e.preventDefault()
      e.stopPropagation()
      take(e.dataTransfer.files)
    },
  }
  return { joined, remove: (path) => setJoined((x) => x.filter((y) => y.path !== path)), take, dropProps }
}

/** What is joined, under the field: the images as small pictures, the files by name, each with its ×. */
function JoinedRow({ joined, onRemove }: { joined: Joined[]; onRemove: (path: string) => void }): React.JSX.Element | null {
  if (joined.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {joined.map((j) => (
        <span key={j.path} title={j.path} className="flex h-10 min-w-0 items-center gap-2 rounded-control border border-muted bg-input pr-1 pl-1 text-sm text-default">
          {j.url ? <img src={j.url} alt="" className="size-8 shrink-0 rounded-cell object-cover" /> : <FileText className="ml-1.5 size-4 shrink-0 text-faint" />}
          <span className="max-w-48 min-w-0 truncate font-mono text-xs">{j.name}</span>
          <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => onRemove(j.path)} className="text-faint">
            <X className="size-3" />
          </Button>
        </span>
      ))}
    </div>
  )
}

/** One's own words: a line beside the choices, a box when it is the whole answer. ↵ sends, ⇧↵ goes to the line; an
 *  image or a file dropped or pasted joins it, its path under the heading the AI reads (`withFiles`). */
function Words({ placeholder, alone, onChange, onSubmit, onFocus }: FieldProps): React.JSX.Element {
  const [own, setOwn] = useState('')
  const { joined, remove, take, dropProps } = useJoined()
  const value = (text: string, list: Joined[]): string => withFiles(text.trim(), list.map((j) => j.path)).trim()
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) return void (firstRender.current = false)
    onChange(value(own, joined))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined])
  return (
    <div className="flex flex-col gap-2">
      <textarea
        data-own=""
        value={own}
        onChange={(e) => {
          setOwn(e.target.value)
          onChange(value(e.target.value, joined))
        }}
        onFocus={onFocus}
        onPaste={(e) => {
          const pasted = [...e.clipboardData.files]
          if (pasted.length === 0) return
          e.preventDefault()
          take(pasted)
        }}
        {...dropProps}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (own.trim() || joined.length > 0)) {
            e.preventDefault()
            onSubmit(value(own, joined))
          }
        }}
        rows={1}
        placeholder={placeholder}
        className={cn(fieldClass, 'max-h-40 resize-none [field-sizing:content]', alone ? 'min-h-24' : 'min-h-10')}
      />
      <JoinedRow joined={joined} onRemove={remove} />
    </div>
  )
}

/** Links, one per line, another line offered once the last is filled; they go as lines. */
function Links({ placeholder, onChange, onSubmit, onFocus }: FieldProps): React.JSX.Element {
  const [links, setLinks] = useState<string[]>([''])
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
function Files({ placeholder, onChange, onFocus }: FieldProps): React.JSX.Element {
  const [files, setFiles] = useState<{ name: string; path: string }[]>([])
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
