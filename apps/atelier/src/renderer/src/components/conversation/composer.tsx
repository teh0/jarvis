// The thread's composer: its box, its pasted images and its drafts kept per conversation.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { withFiles } from './attachments'
import { quoteParts } from './quote'
import { ArrowUp, FileText, Notification, Plus, Quotes, Stop, X } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { clip } from '../../../../shared/format'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Textarea } from '@/components/ui/textarea'
import { InputFrame } from '@/components/ui/input'
import { Pill } from '@/components/ui/pill'
import { CommandMenu, commandsFor, useFlowCommands } from './commandMenu'

// ── The message box ────────────────────────────────────────────────────────

export type Pasted = { mediaType: string; data: string; url: string }

/**
 * What you started writing in a conversation, kept while you go elsewhere (Theo, 2026-10-21: switching to another
 * screen must not lose the message): per conversation, its text and files kept across a reload too, its images
 * (too heavy to store) while Jarvis stays open.
 */
type Draft = { text: string; images: Pasted[]; files: { name: string; path: string }[] }
const DRAFTS = 'jarvis.drafts'
const drafts = new Map<string, Draft>()
const storedDrafts = (): Record<string, Omit<Draft, 'images'>> => {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Omit<Draft, 'images'>>
  } catch {
    return {}
  }
}
const draftOf = (key: string): Draft | null => {
  const stored = storedDrafts()[key]
  return drafts.get(key) ?? (stored ? { ...stored, images: [] } : null)
}
const keepDraft = (key: string, d: Draft): void => {
  const empty = d.text.trim() === '' && d.images.length === 0 && d.files.length === 0
  if (empty) drafts.delete(key)
  else drafts.set(key, d)
  try {
    const all = storedDrafts()
    if (empty || (d.text.trim() === '' && d.files.length === 0)) delete all[key]
    else all[key] = { text: d.text, files: d.files }
    localStorage.setItem(DRAFTS, JSON.stringify(all))
  } catch {
    /* private window: kept while Jarvis stays open */
  }
}

/**
 * The box, as Discord's (GLOSSARY.md, 'Message'): one rounded bar at the bottom — the '+' that joins a file at
 * its left, what you write, 'Send a message in #channel', then the Wizz, the context and the model, the send —;
 * a quote waiting above it, joined to it, until it goes with your next message.
 */
export function Composer({
  draftKey,
  busy,
  onSend,
  onStop,
  asking = false,
  extra,
  tools,
  channel = '',
  quote = '',
  onQuote,
  attach,
}: {
  /** filled with how it joins files, for a drop anywhere on its pane (`DropOverlay`) */
  attach?: React.RefObject<((files: File[]) => void) | null>
  /** the channel's name, in the placeholder */
  channel?: string
  /** a passage quoted, sent at the head of the next message */
  quote?: string
  onQuote?: (text: string) => void
  /** buttons of its own on the toolbar (the Wizz) */
  extra?: React.ReactNode
  /** what it says of the conversation, at the right of the bar before the send: its context, its model */
  tools?: React.ReactNode
  /** the conversation the draft belongs to: its key and its Claude session (empty before the first message) */
  draftKey: string
  busy: boolean
  onSend: (text: string, images: Pasted[]) => void
  onStop: () => void
  /** a question waits: what you write answers it */
  asking?: boolean
}): React.JSX.Element {
  const [text, setText] = useState(() => draftOf(draftKey)?.text ?? '')
  const [images, setImages] = useState<Pasted[]>(() => draftOf(draftKey)?.images ?? [])
  // The other files joined (a PDF, a CSV, some code): their path goes with the message, the AI reads them.
  const [files, setFiles] = useState<{ name: string; path: string }[]>(() => draftOf(draftKey)?.files ?? [])
  // Another conversation: its own draft. One whose session wasn't known yet (written in the first instants, or a
  // fresh discussion getting its id) brings what was written along.
  const shownKey = useRef(draftKey)
  useEffect(() => {
    if (shownKey.current === draftKey) return
    const from = shownKey.current
    shownKey.current = draftKey
    const d = draftOf(draftKey)
    if (!d && from.endsWith(':')) return keepDraft(draftKey, { text, images, files })
    setText(d?.text ?? '')
    setImages(d?.images ?? [])
    setFiles(d?.files ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey])
  // Kept as you write; the render that switched conversation still holds the old one's words, so it saves nothing.
  const savedKey = useRef(draftKey)
  useEffect(() => {
    if (savedKey.current !== draftKey) {
      savedKey.current = draftKey
      return
    }
    keepDraft(draftKey, { text, images, files })
  }, [text, images, files, draftKey])
  const picker = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => box.current?.focus(), [])
  // The box grows with what you write, up to a third of the screen — measured again when its width changes: measured
  // while its panel was still opening, narrow, it kept a wrapped placeholder's height (Theo, 2026-10-22: the chat box
  // had grown huge).
  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = (): void => {
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight, 240)}px`
    }
    fit()
    let width = el.clientWidth
    const seen = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [text])

  // A capture just taken, offered above the box (Theo, 2026-10-14): one click attaches it, or it
  // goes away by itself after a minute.
  const [offer, setOffer] = useState<(Pasted & { copied?: boolean }) | null>(null)
  useEffect(
    () =>
      window.atelier.onScreenshot?.((s) =>
        setOffer({ mediaType: s.mediaType, data: s.data, url: `data:${s.mediaType};base64,${s.data}`, copied: s.copied }),
      ),
    [],
  )
  useEffect(() => {
    if (!offer) return
    const timer = setTimeout(() => setOffer(null), 60_000)
    return () => clearTimeout(timer)
  }, [offer])
  // Images looked at in full: the capture offered, or those already attached from the one clicked.
  const [enlarged, setEnlarged] = useState<{ items: Media[]; index: number } | null>(null)
  const large = (urls: string[], index: number): void =>
    setEnlarged({ items: urls.map((src, k) => ({ kind: 'image', src, alt: t('chatView.imageN', { n: k + 1 }) })), index })
  const takeOffer = (): void => {
    if (!offer) return
    setImages((x) => [...x, offer])
    setOffer(null)
    box.current?.focus()
  }

  // A workflow's command, offered while the message starts with `@` (commandMenu.tsx); Escape puts the offer away.
  const commands = useFlowCommands()
  const offered = commandsFor(text, commands)
  const [lit, setLit] = useState(0)
  const [hush, setHush] = useState('')
  const menu = offered.length > 0 && hush !== text
  useEffect(() => setLit(0), [text])
  const pickCommand = (name: string): void => {
    setText(`@${name} `)
    box.current?.focus()
  }

  const ready = text.trim() !== '' || images.length > 0 || files.length > 0
  // A quote chosen: the box takes the focus, to write what goes with it.
  useEffect(() => {
    if (quote) box.current?.focus()
  }, [quote])
  const go = (): void => {
    if (!ready) return
    const quoted = quote ? `${quote.split('\n').map((l) => `> ${l}`).join('\n')}\n\n` : ''
    onSend(withFiles(`${quoted}${text.trim()}`, files.map((f) => f.path)).trim(), images)
    setText('')
    setImages([])
    setFiles([])
    onQuote?.('')
  }
  const addFiles = (list: Iterable<File>): void => {
    for (const f of list) {
      if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) {
        const path = window.atelier.pathForFile(f)
        if (path) setFiles((x) => (x.some((y) => y.path === path) ? x : [...x, { name: f.name, path }]))
        continue
      }
      const reader = new FileReader()
      reader.onload = () => {
        const url = String(reader.result)
        setImages((x) => [...x, { mediaType: f.type, data: url.split(',')[1] ?? '', url }])
      }
      reader.readAsDataURL(f)
    }
  }
  // The pane's drop goes through the same joining; handed over once drawn, taken back when the composer goes.
  useEffect(() => {
    if (!attach) return
    attach.current = addFiles
    return () => {
      attach.current = null
    }
  })

  // What's joined, on one row above the words: the files as labels, the images as thumbnails.
  const attached = (images.length > 0 || files.length > 0) && (
    <div className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
      {files.map((f) => (
        <span key={f.path} title={f.path} className="flex h-6 max-w-65 items-center gap-1.5 rounded-md border border-strong pr-0.5 pl-2 font-mono text-xs text-default">
          <FileText className="size-3 shrink-0 text-faint" />
          <span className="truncate">{f.name}</span>
          <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => setFiles((x) => x.filter((y) => y.path !== f.path))} className="size-5 text-faint">
            <X className="size-3" />
          </Button>
        </span>
      ))}
      {images.map((img, k) => (
        <div key={k} className="relative">
          <Pressable onClick={() => large(images.map((x) => x.url), k)} title={t('chatView.enlarge')} className="cursor-zoom-in">
            <img src={img.url} alt="" className="size-14 rounded-md border border-strong object-cover" />
          </Pressable>
          <Button variant="secondary" size="icon-xs" type="button" title={t('chatView.removeImage')} onClick={() => setImages((x) => x.filter((_, n) => n !== k))} className="absolute -top-1.5 -right-1.5 size-4 bg-surface-high text-faint">
            <X className="size-2.5" />
          </Button>
        </div>
      ))}
    </div>
  )
  return (
    <div className="flex shrink-0 flex-col gap-1 px-4 pb-4">
      <MediaViewer items={enlarged?.items ?? []} index={enlarged?.index ?? null} onIndex={(index) => setEnlarged((e) => (e && index !== null ? { ...e, index } : null))} />
      {offer && (
        <div className="anim-appear flex items-center gap-2 rounded-control border border-warning/50 bg-warning/12 px-2 py-1.5 text-xs">
          <Pressable onClick={() => large([offer.url], 0)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
            <img src={offer.url} alt="" className="h-9 w-14 rounded-sm border border-strong object-cover" />
          </Pressable>
          <span className="min-w-0 flex-1">
            <b className="font-medium text-default">{t(offer.copied ? 'chatView.copiedTitle' : 'chatView.screenshotTitle')}</b>
            <span className="block text-xs text-muted">{t(offer.copied ? 'chatView.copiedHint' : 'chatView.screenshotHint')}</span>
          </span>
          <Button variant="secondary" size="xs" onClick={takeOffer}>
            {t('chatView.screenshotAdd')}
          </Button>
          <Button variant="ghost" size="icon-xs" onClick={() => setOffer(null)} aria-label={t('common.close')} className="text-faint">
            <X className="size-3" />
          </Button>
        </div>
      )}
      <div className="relative flex min-w-0 flex-col">
        {menu && <CommandMenu commands={offered} lit={lit} onLight={setLit} onPick={(c) => pickCommand(c.name)} />}
        {/* The quote waiting, joined to the top of the bar as Discord's 'Replying to …'. */}
        {quote && (
          <div className="flex min-w-0 items-start gap-2.5 rounded-t-control bg-input py-2 pr-2 pl-2.5">
            <Pill tone="plain" className="gap-1 px-2">
              <Quotes />
              {t('conversation.quote')}
            </Pill>
            <QuotePreview quote={quote} />
            <Button variant="quiet" size="icon-xs" type="button" onClick={() => onQuote?.('')} title={t('conversation.removeQuote')} aria-label={t('conversation.removeQuote')} className="rounded-full">
              <X className="size-3.5" />
            </Button>
          </div>
        )}
        <InputFrame className={cn('flex min-w-0 flex-col', quote && 'rounded-t-none')}>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files ?? [])
              e.target.value = ''
              box.current?.focus()
            }}
          />
          {attached}
          {/* Its buttons on the first line of text, as Discord's: each side a box as tall as one line (the box's min-h-10),
              so a growing text never takes them down with it. */}
          <div className="flex min-w-0 items-start gap-1 px-2.5 py-2">
            {/* The '+' at the left, as Discord's: join a file. */}
            <span className="flex h-10 shrink-0 items-center">
              <Button variant="link" size="icon-sm" type="button" title={t('conversation.attach')} aria-label={t('conversation.attach')} onClick={() => picker.current?.click()} className="group/plus">
                <span className="grid size-6 place-items-center rounded-full bg-text-muted text-bg-frame transition-colors duration-120 group-hover/plus:bg-text-default">
                  <Plus className="size-5" />
                </span>
              </Button>
            </span>
            <Textarea
              variant="bare"
              ref={box}
              data-composer
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onPaste={(e) => {
                const files = [...e.clipboardData.files]
                if (files.some((f) => f.type.startsWith('image/'))) {
                  e.preventDefault()
                  addFiles(files)
                  // Pasted by hand: the offer of the same image has no more reason to be.
                  if (offer?.copied) setOffer(null)
                }
              }}
              onKeyDown={(e) => {
                if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                  e.preventDefault()
                  setLit((k) => (k + (e.key === 'ArrowDown' ? 1 : offered.length - 1)) % offered.length)
                  return
                }
                if (menu && (e.key === 'Enter' || e.key === 'Tab') && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  pickCommand(offered[Math.min(lit, offered.length - 1)].name)
                  return
                }
                if (menu && e.key === 'Escape') {
                  e.preventDefault()
                  setHush(text)
                  return
                }
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  go()
                }
                if (e.key === 'Escape' && busy) onStop()
              }}
              placeholder={asking ? t('chatView.placeholderAsk') : channel ? t('conversation.placeholder', { channel: clip(channel, 48) }) : t('chatView.placeholder')}
              className="block max-h-60 min-h-10 flex-1 px-1.5 py-2 text-md text-default placeholder:truncate placeholder:text-muted"
            />
            <span className="flex h-10 shrink-0 items-center gap-1">
              {extra}
              {tools}
              {busy && !ready ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  title={`${t('chatView.stop')} (Esc)`}
                  aria-label={t('chatView.stop')}
                  onClick={onStop}
                >
                  <Stop className="size-4" />
                </Button>
              ) : (
                <Button
                  variant={ready ? 'primary' : 'quiet'}
                  size="icon-sm"
                  type="button"
                  title={`${t('chatView.send')} (↵)`}
                  aria-label={t('chatView.send')}
                  disabled={!ready}
                  onClick={go}
                >
                  <ArrowUp className="size-4" />
                </Button>
              )}
            </span>
          </div>
        </InputFrame>
      </div>
    </div>
  )
}

/** The Wizz, on the box's toolbar: it asks the brain, right now, where it stands — in two lines, what it does and what it waits for. */
export function Wizz({ chatKey }: { chatKey: string }): React.JSX.Element {
  return (
    <Button variant="quiet" size="icon-sm" type="button" title={t('chatView.msnWizzTitle')} aria-label={t('chatView.msnWizz')} onClick={() => chatKey && void window.atelier.chat.send(chatKey, t('chatView.msnWizzMessage'))}>
      <Notification />
    </Button>
  )
}

/** A quote waiting above the box: its images as small thumbnails, then its words in plain text, on two lines at most. */
function QuotePreview({ quote }: { quote: string }): React.JSX.Element {
  const { images, text } = quoteParts(quote)
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      {images.slice(0, 3).map((i) => (
        <img key={i.src} src={i.src} alt={i.alt} draggable={false} className="size-10 shrink-0 rounded-md border border-muted object-cover" />
      ))}
      <span className="line-clamp-2 min-w-0 flex-1 text-sm text-muted">{text}</span>
    </span>
  )
}
