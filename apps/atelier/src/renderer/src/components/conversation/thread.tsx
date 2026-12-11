import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Quotes } from '@/components/ui/icons'
import type { Ask, MissionView } from '../../../../shared/entities'
import type { ChatItem } from '../../../../shared/chat'
import { useChat } from './useChat'
import { useActed } from '@/lib/acted'
import { wroteInstead } from '../../../../shared/reply'
import { t } from '../../../../shared/i18n'
import { clip } from '../../../../shared/format'
import { Pressable } from '@/components/ui/pressable'
import { chatText, exportName, saveText } from './chatExport'
import { SecretBlocks } from '@/components/question/secretRequests'
import { McpLoginBlocks } from '@/components/question/mcpLoginRequests'
import { ElicitationBlocks } from '@/components/question/elicitations'
import { McpAlerts } from '@/components/conversation/mcpAlerts'
import QuestionCard from '../question/card'
import { QuestionWhere } from '@/components/question/visuals'
import { ComposerTools } from './composerTools'
import { useRefs } from './refs'
import { verbOf, targetOf } from '@/components/conversation/tools'
import { readSeen, writeSeen, QuoteTo, MissionOf, COLUMN, type FeedMark, INDENT, TEAM_INDENT, type Ctx, useLinks } from '@/components/conversation/blocks'
import { Stream } from '@/components/conversation/stream'
import { BackToPresent, PAGE, YouAbove } from '@/components/conversation/older'
import { type Pasted, Composer, Wizz } from '@/components/conversation/composer'
import { AgentsAtWork } from '@/components/conversation/agentsAtWork'
import { sendNow, Waiting } from '@/components/conversation/waiting'
import { FileLinksHost } from '@/components/conversation/fileLinks'
import { DropOverlay } from '@/components/ui/drop-overlay'
import { TeamStream, useTeamJump } from './teamView'
import { TeamNow, TeamToggle } from './teamNow'
import { Classic, LayoutToggle, useClassicLayout } from './layout'
import { usePoll, useSteady } from '@/lib/poll'

/**
 * Jarvis in a chat (decision 024), with Discord's codes (GLOSSARY.md, 'Message', 2026-10-27): every message on the
 * left under its author — you, Jarvis, each subagent as a member of the team —, a message's lines grouped under one
 * head while the same author goes on, a line between two days, 'New' where you stopped reading. My technical
 * work folds into one sentence inside my message, the call running on one line under it; a subagent is one live line
 * under the message that sent it, its thread in the right panel; what a turn produced, a card. The same session as the
 * terminal, read from its transcript, then live.
 */

export default function ChatThread({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  onOpenInside,
  title = '',
  seenKey = '',
  marks = [],
  team = false,
  mission = null,
  askWindow = true,
  intro = t('chatView.msnIntro'),
  live,
}: {
  /** above the box, what the host says of the work (a setup's) */ live?: React.ReactNode
  /** what an empty conversation says before the first word ('' says nothing) */
  intro?: string
  /** a question opens its window over the shell (a mission, many things at once); off, it stays a card in the stream */
  askWindow?: boolean
  chatKey: string
  project: string
  /** its working folder: paths are shown relative to it */
  cwd: string
  /** its drafts' folder: where its questions are answered */
  folder: string
  /** the question that waits for the person */
  ask: Ask | null
  /** a web link: in Jarvis's browser, beside the conversation */
  onOpenInside: (url: string) => void
  /** the channel's name, for the composer's 'Send a message in #…' */
  title?: string
  /** where the last message read is kept (its session): none, no 'New' line */
  seenKey?: string
  /** what happened beside the words (a mission's tickets), set in the stream at its time */
  marks?: FeedMark[]
  /** drawn as its team view (teamView.tsx) rather than today's */
  team?: boolean
  /** the mission this conversation is the brain of: its tickets, in the team view */
  mission?: MissionView | null
}): React.JSX.Element {
  const { s, known, loads } = useChat(chatKey, project)
  const [classic] = useClassicLayout()
  // How the composer joins files: a drop anywhere on the pane goes through it.
  const attach = useRef<((files: File[]) => void) | null>(null)
  // What I last wrote live: once whole, its message takes its place without coming in a second time.
  const streamed = useRef('')
  if (s.streaming) streamed.current = s.streaming
  // Its Claude session, for the composer's footer — every chat, not the discussion's alone (Theo, 2026-10-19: wherever
  // there is a chat). None before the first message: asked again until there is.
  const [session, setSession] = useSteady('')
  useEffect(() => setSession(''), [chatKey, setSession])
  // Asked while it shows (lib/poll.ts): the same answer hands React nothing, a thread that doesn't draw piles up no update.
  usePoll((alive) => void window.atelier.chat.session?.(chatKey).then((x) => alive() && setSession(x)), 5000, [chatKey])

  // Where you stopped reading (Theo, 2026-10-27: very important): the first message of someone else newer than the
  // last one you saw, read once when the conversation opens; the 'New' line stays there until you leave.
  const unread = useRef<string | null>(null)
  if (unread.current === null && loads > 0) {
    const last = seenKey ? readSeen(seenKey) : ''
    unread.current = (last && s.items.find((i) => (i.kind === 'ai' || i.kind === 'agent') && !!i.at && i.at > last)?.id) || ''
  }
  const newest = s.items.reduce((n, i) => ('at' in i && i.at && i.at > n ? i.at : n), '')

  // Stuck to the bottom until you scroll up to read. What arrives pushes the conversation up
  // smoothly (Theo, 2026-10-14, after Factory's chat): each frame covers part of the way left, so a
  // new message slides into place instead of the thread jumping. Opening a conversation goes
  // straight to its end — or to the 'New' line, when there is one.
  const scroller = useRef<HTMLDivElement>(null)
  const stuck = useRef(true)
  const acted = useActed()
  const jumped = useRef(false)
  // A fresh reading opens at its end; so does switching between the thread and its team view (another drawing of it).
  useEffect(() => {
    jumped.current = false
    stuck.current = true
    setLimit(PAGE)
  }, [loads, team])
  // The last groups only, the older ones as you scroll up to them (older.tsx): what you read stays where it was.
  const [limit, setLimit] = useState(PAGE)
  const before = useRef<{ height: number; top: number } | null>(null)
  const older = (): void => {
    const z = scroller.current
    if (!z || before.current) return
    before.current = { height: z.scrollHeight, top: z.scrollTop }
    setLimit((l) => l + PAGE)
  }
  useLayoutEffect(() => {
    const z = scroller.current
    if (z && before.current) z.scrollTop = before.current.top + z.scrollHeight - before.current.height
    before.current = null
  }, [limit])
  // Just opened, the thread settles: groups drawn late take their real height (stream.css, `content-visibility`), and
  // the end moves under the eye. Until then it is held at its end at once, never glided to (Theo, 2026-10-29: opening
  // or switching view, the thread went up, bits of charts passing, then came back down).
  const opened = useRef(0)
  const SETTLE = 800
  const following = useRef(0)
  // Scrolled up to read while the stream grew: a pill says so, and leads back down (Theo, 2026-10-21). Far up, the
  // same pill says 'Back to the present', as Discord's.
  const [unseen, setUnseen] = useState(false)
  const [far, setFar] = useState(false)
  useEffect(() => {
    if (!stuck.current && jumped.current) setUnseen(true)
  }, [s.items.length, s.streaming.length])
  // Seen while you're at the end: the newest message is read.
  useEffect(() => {
    if (seenKey && newest && loads > 0 && stuck.current) writeSeen(seenKey, newest)
  }, [newest, loads, seenKey])
  const toEnd = (): void => {
    const z = scroller.current
    if (!z) return
    stuck.current = true
    setUnseen(false)
    setFar(false)
    z.scrollTo({ top: z.scrollHeight, behavior: 'smooth' })
  }
  // Before the frame is painted: opening a conversation shows its end at once, never its top then a jump
  // (Theo, 2026-10-21: a ticket must not open on a raw display).
  useLayoutEffect(() => {
    const z = scroller.current
    if (!z || !stuck.current || jumped.current) return
    const mark = unread.current ? z.querySelector<HTMLElement>('[data-unread]') : null
    if (mark) {
      z.scrollTop = Math.max(0, mark.offsetTop - 56)
      stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
      setFar(z.scrollHeight - z.scrollTop - z.clientHeight > z.clientHeight * 1.5)
      // The groups around the line are drawn only now that they are in view (stream.css, `content-visibility`), at
      // their real height rather than the guessed one: the line moved, aimed again once they are.
      const opened = z.scrollTop
      requestAnimationFrame(() => {
        if (z.scrollTop === opened && mark.isConnected) z.scrollTop = Math.max(0, mark.offsetTop - 56)
      })
    } else z.scrollTop = z.scrollHeight
    if (s.items.length > 0) {
      jumped.current = true
      opened.current = performance.now()
    }
  })
  const follow = (): void => {
    const z = scroller.current
    if (!z || !stuck.current || !jumped.current) return
    // Still settling from the opening: held at the end at once.
    if (performance.now() - opened.current < SETTLE && !unread.current) {
      cancelAnimationFrame(following.current)
      following.current = 0
      z.scrollTop = z.scrollHeight
      return
    }
    if (following.current) return
    const step = (): void => {
      const left = z.scrollHeight - z.clientHeight - z.scrollTop
      if (!stuck.current || left < 1) {
        following.current = 0
        return
      }
      z.scrollTop += Math.max(1, left * 0.2)
      following.current = requestAnimationFrame(step)
    }
    following.current = requestAnimationFrame(step)
  }
  useEffect(follow)
  // What grows without a render of the thread — the box shrinking back once a long message is sent, a block laid out
  // late — follows too (Theo, 2026-10-26: after a long message is sent, the thread must scroll to the bottom).
  useEffect(() => {
    const z = scroller.current
    if (!z) return
    const seen = new ResizeObserver(() => follow())
    seen.observe(z)
    if (z.firstElementChild) for (const c of z.children) seen.observe(c)
    return () => seen.disconnect()
  }, [])
  useEffect(() => () => cancelAnimationFrame(following.current), [])

  // A passage quoted (Theo, 2026-10-27): above the box until sent, then a Markdown quote at the head of the message.
  const [quote, setQuote] = useState('')
  // 'Quote' over a selection in a message.
  const [cite, setCite] = useState<{ text: string; x: number; y: number } | null>(null)
  const thread = useRef<HTMLDivElement>(null)
  // The selection gone (a click elsewhere, a key), its 'Quote' goes with it.
  useEffect(() => {
    const gone = (): void => {
      if (!window.getSelection()?.toString().trim()) setCite(null)
    }
    document.addEventListener('selectionchange', gone)
    return () => document.removeEventListener('selectionchange', gone)
  }, [])
  const onSelect = (): void =>
    void requestAnimationFrame(() => {
      const sel = window.getSelection()
      const text = sel?.toString().trim() ?? ''
      const node = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).commonAncestorContainer : null
      const el = node instanceof Element ? node : node?.parentElement
      if (!sel || !text || !el?.closest('[data-line]') || !scroller.current?.contains(el) || !thread.current) return setCite(null)
      const r = sel.getRangeAt(0).getBoundingClientRect()
      const box = thread.current.getBoundingClientRect()
      setCite({ text, x: r.left + r.width / 2 - box.left, y: r.top - box.top })
    })

  const send = (text: string, images: Pasted[]): void => {
    // Writing is acting in the view: its preview tab is kept (shell/tabs.ts).
    acted()
    stuck.current = true
    setUnseen(false)
    // A question waits: the session hears nothing else until it's answered — a message would wait
    // behind it, read too late. Your words go in its place (Theo, 2026-10-17: you can break into
    // the question phase to add details): an answer, a precision or a question of yours — never
    // taken for every answer (Theo, 2026-10-19: no skipping every question to say something).
    if (ask && text && images.length === 0) {
      void window.atelier.replyAsk(folder, ask.qid, wroteInstead(ask.questions, text))
      return
    }
    void window.atelier.chat.send(chatKey, text, images.map((i) => ({ mediaType: i.mediaType, data: i.data })))
  }
  const links = useLinks(onOpenInside)
  const refs = useRefs(project)
  // The same link opener across renders, whatever the host hands: a new one would draw every line again (stream.tsx, `sameLine`).
  const openInside = useRef(onOpenInside)
  openInside.current = onOpenInside
  // Where its questions' pictures are read: the project, and the session's folder.
  const where = useMemo(() => ({ project, cwd }), [project, cwd])
  const ctx = useMemo<Ctx>(() => ({ cwd, links, chatKey, project, openInside: (url) => openInside.current(url), refs }), [cwd, links, chatKey, project, refs])
  // In the team view, a message the strip over it leads to.
  const [jump, goTo] = useTeamJump()
  // The whole conversation as plain text, saved where you say (conversation/chatExport.ts); named after your first words.
  const exportConversation = (): void => {
    const first = s.items.find((x): x is Extract<ChatItem, { kind: 'you' }> => x.kind === 'you')?.text.trim() ?? ''
    const title = first ? (first.length > 60 ? `${first.slice(0, 60).trimEnd()}…` : first) : t('chatView.conversation')
    saveText(exportName(title), chatText(s.items, title, (c) => `${verbOf(c.name)} ${targetOf(c, cwd)}`.trim()))
  }
  const onScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    setCite(null)
    const z = e.currentTarget
    if (z.scrollTop < z.clientHeight && z.querySelector('[data-older]')) older()
    setFar(z.scrollHeight - z.scrollTop - z.clientHeight > z.clientHeight * 1.5)
    // Our own glide down isn't the person scrolling: only a move away from the end unsticks.
    if (following.current) return
    stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
    if (stuck.current) {
      setUnseen(false)
      if (seenKey && newest) writeSeen(seenKey, newest)
    }
  }
  const onWheel = (e: React.WheelEvent): void => {
    if (e.deltaY < 0) {
      stuck.current = false
      cancelAnimationFrame(following.current)
      following.current = 0
    }
  }

  // Your last message, kept in sight at the top once the thread has scrolled past it (Theo, 2026-10-20: pin a preview
  // of my last message at the top once it's out of sight): what I'm answering stays in mind; a click goes back.
  const lastYou = s.items.findLast((x): x is Extract<ChatItem, { kind: 'you' }> => x.kind === 'you')
  const [youAbove, setYouAbove] = useState(false)
  useEffect(() => {
    const root = scroller.current
    const el = lastYou && root?.querySelector<HTMLElement>(`[data-you="${CSS.escape(lastYou.id)}"]`)
    if (!root || !el) return setYouAbove(false)
    const seen = new IntersectionObserver(([e]) => setYouAbove(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)), { root })
    seen.observe(el)
    return () => seen.disconnect()
  }, [lastYou?.id, s.items.length])

  return (
    <FileLinksHost cwd={cwd}>
      <QuoteTo.Provider value={setQuote}>
        <MissionOf.Provider value={mission}>
          <DropOverlay
            onFiles={(files) => attach.current?.(files)}
            title={t('conversation.drop.title')}
            hint={title ? t('conversation.drop.to', { channel: clip(title, 48) }) : t('conversation.drop.toAny')}
            note={t('conversation.drop.types')}
            className="flex h-full min-h-0 flex-col"
          >
            <Classic.Provider value={classic && !team}>
            <div ref={thread} data-thread data-layout={classic && !team ? 'classic' : undefined} className="relative flex h-full min-h-0 flex-col">
              {team && <TeamNow s={s} mission={mission} asking={ask !== null} ctx={ctx} onJump={goTo} />}
              <div ref={scroller} onScroll={onScroll} onWheel={onWheel} onMouseUp={onSelect} className="relative min-h-0 flex-1 overflow-y-auto">
                {lastYou && youAbove && <YouAbove text={lastYou.text} onClick={() => scroller.current?.querySelector(`[data-you="${CSS.escape(lastYou.id)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })} />}
                <div className={COLUMN}>
                  {/* A conversation not yet begun: one grey line, before anyone spoke. */}
                  {s.items.length === 0 && !s.streaming && !ask && intro && <p className="px-4 text-sm text-muted">{intro}</p>}
                  {team ? (
                    <TeamStream s={s} mission={mission} ctx={ctx} jump={jump} />
                  ) : (
                    <Stream s={s} known={known} ctx={ctx} streamed={streamed.current} unread={unread.current ?? ''} marks={marks} limit={limit} onOlder={older} />
                  )}
                  {ask && (
                    <div className={team ? TEAM_INDENT : INDENT}>
                      <QuestionWhere.Provider value={where}>
                        <QuestionCard key={ask.qid} ask={ask} folderId={folder} window={askWindow} />
                      </QuestionWhere.Provider>
                    </div>
                  )}
                  {/* A secret the session waits for: its form, answered here. */}
                  <SecretBlocks folder={folder} className={team ? TEAM_INDENT : INDENT} />
                  {/* A server it waits to be signed into (mcp_login): its card, signed in from here. */}
                  <McpLoginBlocks folder={folder} className={team ? TEAM_INDENT : INDENT} />
                  {/* A server of its MCP that asks, mid-tool, a confirmation or a form (an elicitation): its card, answered here. */}
                  <ElicitationBlocks chatKey={chatKey} className={team ? TEAM_INDENT : INDENT} />
                  {/* A server of its MCP that Claude could not plug in, or that refused its token: said, with the way to fix it. */}
                  <McpAlerts chatKey={chatKey} project={project} className={team ? TEAM_INDENT : INDENT} />
                </div>
              </div>
              {cite && (
                <Pressable
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQuote(cite.text)
                    setCite(null)
                    window.getSelection()?.removeAllRanges()
                  }}
                  style={{ left: cite.x, top: cite.y }}
                  className="absolute z-30 flex h-8 -translate-x-1/2 -translate-y-[calc(100%+6px)] items-center gap-1.5 rounded-control bg-surface-higher px-2.5 text-sm font-medium text-default shadow-low transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--bg-surface-higher),var(--text-strong)_6%)]"
                >
                  <Quotes className="size-4" />
                  {t('conversation.quote')}
                </Pressable>
              )}
              {(unseen || far) && <BackToPresent onClick={toEnd} fresh={unseen} />}
              {/* What the host says of the work above the box (a setup's); the conversation's own is a line in the thread (live.tsx). */}
              {live}
              {/* The agents at work, at the thread's foot wherever their rows lie (agentsAtWork.tsx); the team view has its strip. */}
              {!team && <AgentsAtWork s={s} ctx={ctx} />}
              {/* What you sent while I work, not read yet: above the box until I read it, then in the thread. */}
              <Waiting s={s} chat={{ key: chatKey, cwd }} />
              <Composer
                draftKey={chatKey}
                busy={s.busy}
                onSend={send}
                onStop={() => void window.atelier.chat.stop(chatKey)}
                onBackground={() => void window.atelier.chat.background(chatKey)}
                onSendNow={() => sendNow(chatKey, s)}
                asking={ask !== null}
                channel={title}
                quote={quote}
                onQuote={setQuote}
                extra={
                  <>
                    <TeamToggle />
                    <LayoutToggle />
                    <Wizz chatKey={chatKey} />
                  </>
                }
                tools={<ComposerTools chatKey={chatKey} session={session} onExport={exportConversation} />}
                attach={attach}
              />
            </div>
            </Classic.Provider>
          </DropOverlay>
        </MissionOf.Provider>
      </QuoteTo.Provider>
    </FileLinksHost>
  )
}
