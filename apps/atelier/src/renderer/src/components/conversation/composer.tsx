// The thread's composer: its box and its pasted images; its drafts are kept per conversation (drafts.ts).
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { withFiles } from './attachments'
import { quoteParts } from './quote'
import { Notification, Plus, Quotes, X } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { clip } from '../../../../shared/format'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Textarea } from '@/components/ui/textarea'
import { draftOf, keepDraft } from './drafts'
import { InputFrame } from '@/components/ui/input'
import { Pill } from '@/components/ui/pill'
import { DeviceShot, useScreenshotOffer } from './deviceShot'
import { COMPOSE, CommandMenu, commandsFor, useFlowCommands, useSkillCommands, type Offer } from './commandMenu'
import { imageTag, withoutImage } from '../../../../shared/inlineImages'
import { Attached } from './composerAttachments'
import { SendButton } from './composerSend'
import './composer.css'
import { useClassic } from '@/components/conversation/layout'

// ── The message box ────────────────────────────────────────────────────────

export type Pasted = { mediaType: string; data: string; url: string }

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
  onBackground,
  onSendNow,
  asking = false,
  extra,
  tools,
  channel = '',
  quote = '',
  onQuote,
  attach,
  write,
  placeholder,
  className,
}: {
  /** filled with how it joins files, for a drop anywhere on its pane (`DropOverlay`) */
  attach?: React.RefObject<((files: File[]) => void) | null>
  /** filled with how words are written in it from outside (a suggestion under it), the caret after them */
  write?: React.RefObject<((text: string) => void) | null>
  /** its own invitation, in place of the channel's */
  placeholder?: string
  className?: string
  /** the channel's name, in the placeholder */
  channel?: string
  /** a passage quoted, sent at the head of the next message */
  quote?: string
  onQuote?: (text: string) => void
  /** buttons of its own on the toolbar (the Wizz) */
  extra?: React.ReactNode
  /** what it says of the conversation, at the right of the bar before the send: its context, its model */
  tools?: React.ReactNode
  /**
   * the conversation the draft belongs to, never its Claude session: read late, ended and started again under the same
   * conversation, a session moved the key under what was being written, and the draft was lost or came back stale
   */
  draftKey: string
  busy: boolean
  onSend: (text: string, images: Pasted[]) => void
  onStop: () => void
  /** ⌃B while I work: what the turn waits on goes to the background */
  onBackground?: () => void
  /** ⌘↵ while I work: what was just sent, read now (waiting.tsx, `sendNow`) */
  onSendNow?: () => void
  /** a question waits: what you write answers it */
  asking?: boolean
}): React.JSX.Element {
  const [text, setText] = useState(() => draftOf(draftKey)?.text ?? '')
  const [images, setImages] = useState<Pasted[]>(() => draftOf(draftKey)?.images ?? [])
  // The other files joined (a PDF, a CSV, some code): their path goes with the message, the AI reads them.
  const [files, setFiles] = useState<{ name: string; path: string }[]>(() => draftOf(draftKey)?.files ?? [])
  // Another conversation: its own draft.
  const shownKey = useRef(draftKey)
  useEffect(() => {
    if (shownKey.current === draftKey) return
    shownKey.current = draftKey
    const d = draftOf(draftKey)
    setText(d?.text ?? '')
    setImages(d?.images ?? [])
    setFiles(d?.files ?? [])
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
  // An image joined goes where the caret is, as its tag (`[Image 2]`, shared/inlineImages.ts; Theo, 2026-11-04), and is
  // sent right there. Counted here, not in the state's updater, which may run twice.
  const count = useRef(images.length)
  useEffect(() => {
    count.current = images.length
  }, [images])
  const placeImage = (img: Pasted): void => {
    count.current += 1
    const tag = imageTag(count.current)
    const at = box.current?.selectionStart ?? null
    setText((t0) => {
      const pos = at === null ? t0.length : Math.min(at, t0.length)
      const before = t0.slice(0, pos)
      return `${before}${before && !/\s$/.test(before) ? ' ' : ''}${tag} ${t0.slice(pos).replace(/^ /, '')}`
    })
    setImages((x) => [...x, img])
  }
  const dropImage = (k: number): void => {
    setImages((x) => x.filter((_, n) => n !== k))
    setText((t0) => withoutImage(t0, k + 1))
  }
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

  const { offer, settle } = useScreenshotOffer()
  // Images looked at in full: the capture offered, or those already attached from the one clicked.
  const [enlarged, setEnlarged] = useState<{ items: Media[]; index: number } | null>(null)
  const large = (urls: string[], index: number): void =>
    setEnlarged({ items: urls.map((src, k) => ({ kind: 'image', src, alt: t('chatView.imageN', { n: k + 1 }) })), index })
  const takeOffer = (): void => {
    if (!offer) return
    placeImage(offer)
    settle()
    box.current?.focus()
  }

  // A workflow's command, offered while the message starts with `@`, a skill with `/` (commandMenu.tsx); Escape puts the offer away.
  const commands = useFlowCommands()
  const skills = useSkillCommands(draftKey)
  const offered = commandsFor(text, commands, skills)
  const [lit, setLit] = useState(0)
  const [hush, setHush] = useState('')
  const menu = offered.length > 0 && hush !== text
  useEffect(() => setLit(0), [text])
  const pickCommand = (c: Offer): void => {
    setText(`${c.sigil}${c.name} `)
    box.current?.focus()
  }
  // A command clicked in a message of this thread (commandMenu.tsx, `CommandLink`): at the head of what you write.
  useEffect(() => {
    const thread = box.current?.closest('[data-thread]')
    const take = (e: Event): void => {
      const name = (e as CustomEvent<string>).detail
      setText((t0) => (t0.startsWith(`@${name}`) ? t0 : `@${name} ${t0}`))
      box.current?.focus()
    }
    thread?.addEventListener(COMPOSE, take)
    return () => thread?.removeEventListener(COMPOSE, take)
  }, [])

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
        placeImage({ mediaType: f.type, data: url.split(',')[1] ?? '', url })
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
  useEffect(() => {
    if (!write) return
    write.current = (words) => {
      setText(words)
      requestAnimationFrame(() => {
        box.current?.focus()
        box.current?.setSelectionRange(words.length, words.length)
      })
    }
    return () => {
      write.current = null
    }
  })

  // What's joined, on one row above the words: the files as labels, the images as thumbnails (composerAttachments.tsx).
  const attached = (images.length > 0 || files.length > 0) && (
    <Attached files={files} images={images} onRemoveFile={(path) => setFiles((x) => x.filter((y) => y.path !== path))} onRemoveImage={dropImage} onEnlarge={(k) => large(images.map((x) => x.url), k)} />
  )
  const classic = useClassic()
  // Join a file, or the device's screen: in the box, or under it in the classic layout.
  const plus = (
    <span className="flex h-10 shrink-0 items-center">
      <Button variant="link" size="icon-sm" type="button" title={t('conversation.attach')} aria-label={t('conversation.attach')} onClick={() => picker.current?.click()} className="group/plus">
        <span className="grid size-6 place-items-center rounded-full bg-text-muted text-bg-frame transition-colors duration-120 group-hover/plus:bg-text-default">
          <Plus className="size-5" />
        </span>
      </Button>
      <DeviceShot onShot={placeImage} />
    </span>
  )
  return (
    <div className={cn('chat-composer flex shrink-0 flex-col gap-1 px-4 pb-4', className)}>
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
          <Button variant="ghost" size="icon-xs" onClick={settle} aria-label={t('common.close')} className="text-faint">
            <X className="size-3" />
          </Button>
        </div>
      )}
      <div className="relative flex min-w-0 flex-col">
        {menu && <CommandMenu commands={offered} lit={lit} onLight={setLit} onPick={pickCommand} />}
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
        <InputFrame className={cn('composer-frame flex min-w-0 flex-col', quote && 'rounded-t-none')}>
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
              so a growing text never takes them down with it. Too narrow for both, the buttons go under it, right. */}
          <div className="flex min-w-0 flex-wrap items-start gap-1 px-2.5 py-2">
            {/* The '+' at the left, as Discord's: join a file. In the classic layout, it goes under the box with the rest. */}
            {!classic && plus}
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
                  if (offer?.copied) settle()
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
                  pickCommand(offered[Math.min(lit, offered.length - 1)])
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
                  // ⌘↵ while I work, as Claude Code's « send now »: what I wait on goes on in the background, I read you at once.
                  if ((e.metaKey || e.ctrlKey) && busy && ready) onSendNow?.()
                }
                if (e.key === 'Escape' && busy) onStop()
                // Claude Code's Ctrl+B: what the turn waits on goes to the background, I take the hand back.
                if (e.key === 'b' && e.ctrlKey && !e.metaKey && busy && onBackground) {
                  e.preventDefault()
                  onBackground()
                }
              }}
              placeholder={asking ? t('chatView.placeholderAsk') : (placeholder ?? (channel ? t('conversation.placeholder', { channel: clip(channel, 48) }) : t('chatView.placeholder')))}
              className="block max-h-60 min-h-10 min-w-48 flex-1 basis-48 px-1.5 py-2 text-md text-default placeholder:truncate placeholder:text-muted"
            />
            <span className="ml-auto flex h-10 shrink-0 items-center gap-1">
              {!classic && extra}
              {!classic && tools}
              <SendButton busy={busy} ready={ready} onSend={go} onStop={onStop} />
            </span>
          </div>
        </InputFrame>
        {/* Classic (Theo, 2026-12-11, after Claude's: « pas mal d'icônes en dessous pour alléger le chat »): the box holds
            the words and the send alone, its tools on a quiet row under it. */}
        {classic && (
          <div className="flex min-w-0 items-center gap-1 px-1 pt-1 [&_.h-10]:h-8">
            {plus}
            {extra}
            <span className="flex-1" />
            {tools}
          </div>
        )}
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
