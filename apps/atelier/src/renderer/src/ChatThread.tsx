import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents, langOfFile, useTokens } from '@/components/design/code'
import { FileMenu } from '@/components/design/openWith'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import {
  ArrowDown,
  Check,
  ArrowRight,
  ChevronRight,
  Copy,
  FileText,
  X,
} from '@/components/design/icons'
import type { Ask } from '../../shared/entities'
import { chatOf, messagesOf, stepState, stepsOf, type Block, type ChatItem, type ChatState, type ToolCall } from '../../shared/chat'
import { useChat } from './useChat'
import { replyInOneLine } from '../../shared/reply'
import { formatDuration, formatTokens } from '../../shared/format'
import { useNow } from './useSessionThread'
import { errorLineOf, outcomeOf } from './LiveTrail'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import QuestionCard from './QuestionCard'
import { DiscussionUsage } from './SessionUsage'
import { cardClass } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Textarea } from '@/components/ui/textarea'
import { refsPlugin, useRefs, type Refs } from './refs'
import { PrHover, TicketHover } from './Peek'
import { TitleMark } from '@/components/bureau/window'
import { Og, type OgName } from '@/components/bureau/og'

/**
 * Jarvis in a chat (decision 024), the way Claude Desktop shows a conversation: what you said,
 * what it says as it writes, what it did gathered in one line you open, its subagents as cards,
 * its questions as cards in the thread, its task list. The same session as the terminal, read
 * from its transcript, then live.
 */

export default function ChatThread({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  onOpenInside,
  onShowAgent,
}: {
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
  /** a mission's: its agents shown elsewhere (« En direct »), each one a line here that opens it there */
  onShowAgent?: (callId: string) => void
}): React.JSX.Element {
  const { s, known, loads } = useChat(chatKey, project)
  // Its Claude session, for what it consumed under the box — every chat, not the discussion's alone
  // (Theo, 2026-10-19: « partout où il y en a »). None before the first message: asked again until there is.
  const [session, setSession] = useState('')
  useEffect(() => {
    setSession('')
    let alive = true
    const read = (): void => void window.atelier.chat.session?.(chatKey).then((x) => alive && setSession(x))
    read()
    const timer = setInterval(read, 5000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [chatKey])
  const [busySince, setBusySince] = useState<number | null>(null)
  useEffect(() => setBusySince(s.busy ? (busySince ?? Date.now()) : null), [s.busy])

  // Stuck to the bottom until you scroll up to read. What arrives pushes the conversation up
  // smoothly (Theo, 2026-10-14, after Factory's chat): each frame covers part of the way left, so a
  // new message slides into place instead of the thread jumping. Opening a conversation goes
  // straight to its end.
  const scroller = useRef<HTMLDivElement>(null)
  const stuck = useRef(true)
  const jumped = useRef(false)
  // A fresh reading opens at its end.
  useEffect(() => {
    jumped.current = false
  }, [loads])
  const following = useRef(0)
  // Scrolled up to read: a way back down to the last message (Theo, 2026-10-21).
  const [away, setAway] = useState(false)
  const toEnd = (): void => {
    const z = scroller.current
    if (!z) return
    stuck.current = true
    setAway(false)
    z.scrollTo({ top: z.scrollHeight, behavior: 'smooth' })
  }
  // Before the frame is painted: opening a conversation shows its end at once, never its top then a jump
  // (Theo, 2026-10-21: « à l'ouverture d'un ticket l'affichage est très brut »).
  useLayoutEffect(() => {
    const z = scroller.current
    if (!z || !stuck.current || jumped.current) return
    z.scrollTop = z.scrollHeight
    if (s.items.length > 0) jumped.current = true
  })
  useEffect(() => {
    const z = scroller.current
    if (!z || !stuck.current || !jumped.current) return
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
  })
  useEffect(() => () => cancelAnimationFrame(following.current), [])

  const send = (text: string, images: Pasted[]): void => {
    stuck.current = true
    // A question waits: the session hears nothing else until it's answered — a message would wait
    // behind it, read too late. Your words go in its place (Theo, 2026-10-17: « couper la phase de
    // question pour apporter des précisions »): an answer, a precision or a question of yours — never
    // taken for every answer (Theo, 2026-10-19: « je suis obligé de skip toutes les questions »).
    if (ask && text && images.length === 0) {
      const asked = ask.questions.map((x) => `${x.header ? `${x.header} — ` : ''}${x.question}`).join('\n')
      void window.atelier.replyAsk(
        folder,
        ask.qid,
        `The person didn't pick answers to:\n${asked}\n\nThey wrote instead: « ${text} »\n\nIf it answers some questions, take it for those only. If it's a question or a precision, answer it first. Then ask again what is still open; never settle a question they didn't answer.`,
      )
      return
    }
    void window.atelier.chat.send(chatKey, text, images.map((i) => ({ mediaType: i.mediaType, data: i.data })))
  }
  // When it last spoke to you, for the window's status bar.
  const lastSaid = [...s.items].reverse().find((x): x is Extract<ChatItem, { kind: 'ai' }> => x.kind === 'ai' && !!x.at)?.at
  const links = useLinks(onOpenInside)
  const refs = useRefs(project)
  const ctx: Ctx = { cwd, links, chatKey, project, openInside: onOpenInside, refs }
  const composer = (
    <>
      {away && (
        <div className="pointer-events-none relative z-30 flex justify-center">
          <button
            type="button"
            onClick={toEnd}
            title={t('chatView.toLast')}
            className="anim-arrive pointer-events-auto absolute -top-12 flex h-8 items-center gap-1.5 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-fenetre-bord)] bg-[image:var(--bureau-ctl)] px-3.5 text-[12px] text-[var(--bureau-encre)] shadow-[var(--bureau-ombre-flottant)] hover:border-[var(--bureau-bord-survol)]"
          >
            <ArrowDown className="size-3.5" />
            {t('chatView.toLast')}
          </button>
        </div>
      )}
      {/* In a mission each agent is one line of the conversation, already at work there: no strip as well. */}
      {!onShowAgent && <AgentStrip agents={[...s.agents.values()].filter((a) => a.call.status === 'running' || a.working === true)} ctx={ctx} />}
      <Composer draftKey={`${chatKey}:${session}`} busy={s.busy} onSend={send} onStop={() => void window.atelier.chat.stop(chatKey)} asking={ask !== null} extra={<MsnWizz chatKey={chatKey} />} />
      {/* The window's status bar, as Messenger's: when it last spoke, and what the conversation consumed. */}
      <div className="bureau-statut flex h-[22px] shrink-0 items-center gap-3 px-3 text-[11px] text-[var(--bureau-encre-douce)]">
        {s.busy && !ask ? <MsnTyping since={busySince} /> : <span className="truncate">{lastSaid ? t('chatView.msnLast', { at: saidAt(lastSaid) }) : ''}</span>}
        <span className="flex-1" />
        {session && <DiscussionUsage session={session} />}
      </div>
    </>
  )

  // Its own subagent blocks (AgentRegistry): one map per conversation.
  const [agents] = useState(() => new Map<string, () => void>())
  const onScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    // Our own glide down isn't the person scrolling: only a move away from the end unsticks.
    if (following.current) return
    const z = e.currentTarget
    stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
    setAway(z.scrollHeight - z.scrollTop - z.clientHeight > 240)
  }
  const onWheel = (e: React.WheelEvent): void => {
    if (e.deltaY < 0) {
      stuck.current = false
      cancelAnimationFrame(following.current)
      following.current = 0
    }
  }

  return (
    <ShowAgent.Provider value={onShowAgent ?? null}>
    <AgentRegistry.Provider value={agents}>
    <div className={cn('flex h-full min-h-0 flex-col', !onShowAgent && 'bg-surface-travail')}>
      <div
        ref={scroller}
        onScroll={onScroll}
        onWheel={onWheel}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-6 pt-6 pb-4">
          {/* Messenger opened a conversation with a line of its own, grey, before anyone spoke. */}
          {s.items.length === 0 && !s.streaming && !ask && (
            <p className="flex items-start gap-2 text-[12px] text-[var(--bureau-encre-pale)]">
              <Og name="information" size={14} className="mt-[1px] opacity-80" />
              {t('chatView.msnIntro')}
            </p>
          )}
          {/* One conversation for a mission and a discussion alike (Theo, 2026-10-24: « le chat n'est pas le même entre une
              discussion et le chat d'une mission »): your words under « Tu dis : », each word of Jarvis a message with what
              it did folded under it, a rule between two. Each exchange apart — your words, then what Jarvis answered —, your
              words staying at the top while its answer scrolls by, until your next ones take their place (Theo, 2026-10-24:
              « afficher le dernier message du user en haut, sticky, dans le chat »). */}
          {exchangesOf(messagesOf(stepsOf(s.items))).map((x, k) => (
              <section key={x.you?.id ?? `debut-${k}`} className={cn('flex min-w-0 flex-col gap-4', k > 0 && 'border-t border-[var(--bureau-filet-message)] pt-4', x.you && '[&>*:nth-child(2)]:border-t-0 [&>*:nth-child(2)]:pt-0')}>
                {x.you && x.you.kind === 'item' && x.you.item.kind === 'you' && (
                  <div className={cn('sticky top-0 z-10 rounded-[var(--bureau-r-carte)] border border-[var(--bureau-bord-message)] bg-[image:var(--bureau-message-tete)] px-3 py-2 shadow-[var(--bureau-ombre-collant)]', !known.has(x.you.id) && 'anim-arrive')}>
                    <MsnGroup who="you" at={x.you.item.at}>
                      <p
                        title={x.you.item.text}
                        className={cn('line-clamp-4 whitespace-pre-wrap text-[length:var(--texte-conversation)] leading-[1.6] text-[var(--bureau-encre-vous)]', x.you.item.pending && 'text-foreground/50 italic')}
                      >
                        {x.you.item.text}
                      </p>
                      {x.you.item.images.length > 0 && <Thumbnails images={x.you.item.images} />}
                    </MsnGroup>
                  </div>
                )}
                {x.rest.map((b) =>
                  b.kind === 'step' ? (
                    <Step key={b.id} block={b} ctx={ctx} fresh={(id) => !known.has(id)} />
                  ) : (
                    <div key={b.id} className={cn('flex min-w-0 max-w-[68ch] flex-col pl-5', !known.has(b.id) && 'anim-arrive')}>
                      <Item item={b.item} ctx={ctx} />
                    </div>
                  ),
                )}
              </section>
            ))}
          {s.streaming && <Prose text={s.streaming} links={links} refs={refs} />}
          {ask && <QuestionCard key={ask.qid} ask={ask} folderId={folder} />}
          {s.busy && !ask && <XpThinking />}
        </div>
      </div>
      {composer}
    </div>
    </AgentRegistry.Provider>
    </ShowAgent.Provider>
  )
}

export type Ctx = {
  cwd: string
  links: Components
  chatKey: string
  project: string
  /** a web link: in Jarvis's browser */
  openInside?: (url: string) => void
  /** the tickets and PRs of the board it names, made links (refs.ts) */
  refs?: Refs
}

/** A conversation's subagent blocks, by their call: a « terminé » line opens its block through it. */
const AgentRegistry = createContext(new Map<string, () => void>())

/**
 * In a mission, its agents' work is the « En direct » tab's: here, each agent is one line that leads there,
 * and the brain's own small steps fold into one (Theo, 2026-10-22: « un aperçu des agents qui tournent dans
 * cette section, plutôt que d'encombrer la discussion »). Null: everything shows here, as in a discussion.
 */
const ShowAgent = createContext<((callId: string) => void) | null>(null)

/** The thread in exchanges: each of your messages with what follows it, until the next one. */
function exchangesOf(blocks: Block[]): { you: Block | null; rest: Block[] }[] {
  const out: { you: Block | null; rest: Block[] }[] = []
  for (const b of blocks) {
    if (b.kind === 'item' && b.item.kind === 'you') out.push({ you: b, rest: [] })
    else if (out.length) out[out.length - 1].rest.push(b)
    else out.push({ you: null, rest: [b] })
  }
  return out
}

/**
 * The conversation as Messenger drew it (langage.md, « Le bureau »; Theo, 2026-10-23: « reprendre les codes du tchat à
 * la MSN, avec un bon équilibre de la lisibilité »): everything left-aligned, no bubbles — « Tu dis : », « Jarvis dit : »
 * once per message, the words on a reading measure; « Jarvis est en train d'écrire… »; the toolbar over the box, its
 * Wizz asking the brain where it stands. Inside a subagent's own work, its words are its, not Jarvis's: said plainly.
 */
const AgentVoice = createContext(false)

/** One run of messages by one side, as Messenger grouped them: who speaks, once, then what they said. */
function MsnGroup({ who, at, children }: { who: 'you' | 'jarvis'; at?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="group/msn flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[12px] text-[var(--bureau-encre-pale)]">
        {who === 'jarvis' ? (
          <TitleMark />
        ) : (
          <span className="grid size-3.5 place-items-center rounded-[var(--bureau-r-item)] bg-[image:var(--bureau-vignette-actif)] text-[8px] font-bold text-[var(--bureau-sur-couleur)]">✎</span>
        )}
        <span>
          <b className="font-semibold text-[var(--bureau-encre-bandeau)]">{who === 'jarvis' ? 'Jarvis' : t('chatView.msnYou')}</b> {who === 'jarvis' ? t('chatView.msnSays') : t('chatView.msnYouSay')}
        </span>
        {at && <span className="ml-auto opacity-0 transition-opacity group-hover/msn:opacity-100">{saidAt(at)}</span>}
      </span>
      <div className="flex min-w-0 max-w-[68ch] flex-col gap-2.5 pl-5">{children}</div>
    </div>
  )
}

/**
 * The links of what Jarvis writes: a ticket opens in Jarvis, a web page in its browser (⌘: outside). The
 * same component across renders: a new one each time would remount the link and replay its words'
 * animation forever — the words of a link stayed invisible (2026-10-17).
 */
function useLinks(onOpenInside: (url: string) => void): Components {
  const openInside = useRef(onOpenInside)
  openInside.current = onOpenInside
  return useMemo<Components>(() => ({
    a: ({ href, children }) => {
      const link = (
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault()
            if (!href) return
            // A web link is LinkChooser's (App): Jarvis's browser or the Mac's, asked where it was clicked.
            if (href.startsWith('jarvis://ticket/')) window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: href.slice(16) }))
          }}
          title={href?.startsWith('jarvis://') || PR_URL.test(href ?? '') ? undefined : href}
        >
          {children}
        </a>
      )
      // A ticket or a PR: what it is, on hover (Peek.tsx).
      if (href?.startsWith('jarvis://ticket/')) return <TicketHover id={href.slice(16)}>{link}</TicketHover>
      if (href && PR_URL.test(href)) return <PrHover url={href}>{link}</PrHover>
      return link
    },
  }), [])
}

/**
 * A step (shared/chat.ts `stepsOf`): a dot in the margin — at work while one of its tools runs, at rest once done —
 * what Jarvis said, and the work it did for it set in under it (Theo, 2026-10-14, after Factory).
 */
function Step({ block, ctx, fresh }: { block: Extract<Block, { kind: 'step' }>; ctx: Ctx; fresh: (id: string) => boolean }): React.JSX.Element {
  const state = stepState(block)
  // A message reads as one block (Theo, 2026-10-24: « j'ai encore beaucoup de mal à comprendre la séparation des
  // messages dans le chat »): a rule above it, and once it's done, its thinking and commands fold into the one line
  // under its words — they were set in at the same height as the next message, and read as its. While it works,
  // every line shows.
  const folded = block.work.filter((w) => FOLDABLE.includes(w.kind))
  const fold = state !== 'active' && folded.some((w) => w.kind === 'tools')
  const voice = useContext(AgentVoice)
  const work = (
    <>
      {fold && <WorkFold items={folded} ctx={ctx} />}
      {block.work
        .filter((w) => !fold || !FOLDABLE.includes(w.kind))
        .map((w) => (
          <div key={w.id} className={cn('flex min-w-0 flex-col', fresh(w.id) && 'anim-arrive')}>
            <Item item={w} ctx={ctx} />
          </div>
        ))}
    </>
  )
  // What I said, as a message card of the era — Outlook Express's, the one XP read long messages in (Theo, 2026-10-24:
  // « plus lisible »): who and when in its band, the words on white in their frame, what I did for them at its foot.
  // A long answer keeps its frame while it scrolls by, and the next one starts in a frame of its own.
  if (block.text && !voice)
    return (
      <article className={cn('group/msg min-w-0 overflow-hidden rounded-[var(--bureau-r-carte)] border border-[var(--bureau-bord-message)] bg-[var(--bureau-fenetre)] shadow-[var(--bureau-ombre-carte)]', fresh(block.id) && 'anim-arrive')}>
        <header className="bureau-bandeau flex h-7 items-center gap-2 px-3 text-[12px] text-[var(--bureau-encre-pale)]">
          <StateIcon state={state} size={11} />
          <TitleMark />
          <span>
            <b className="font-semibold text-[var(--bureau-encre-xp)]">Jarvis</b> {t('chatView.msnSaysBare')}
            {block.text.at && <span> ({saidAt(block.text.at)})</span>} :
          </span>
          <span className="ml-auto opacity-0 transition-opacity group-hover/msg:opacity-100">
            <MessageActions text={block.text.text} at={undefined} />
          </span>
        </header>
        <div className="bureau-lettre max-w-[74ch] px-4 py-3">
          <Prose text={block.text.text} links={ctx.links} refs={ctx.refs} />
        </div>
        {block.work.length > 0 && <footer className="flex min-w-0 flex-col gap-2 border-t border-[var(--bureau-filet-pale)] bg-[var(--bureau-panneau-message)] px-3 py-1.5">{work}</footer>}
      </article>
    )
  return (
    <div className={cn('relative min-w-0 pl-5', fresh(block.id) && 'anim-arrive')}>
      {/* Its state, centred on its first line: a message's, or a tool line's. */}
      <StateIcon state={state} size={11} className={cn('absolute left-0', block.text ? 'top-[6px]' : 'top-[-2px]')} />
      {block.text && <Said text={block.text.text} at={block.text.at} links={ctx.links} refs={ctx.refs} />}
      {/* Its work, set in under what it said: it belongs to it. */}
      <div className={cn('flex min-w-0 flex-col gap-2', block.text && 'pl-5', block.text && block.work.length > 0 && 'mt-2')}>{work}</div>
    </div>
  )
}

// ── What the thread shows ──────────────────────────────────────────────────

function Item({ item, ctx }: { item: ChatItem; ctx: Ctx }): React.JSX.Element | null {
  switch (item.kind) {
    case 'you':
      return (
        <div className="group/msg ml-16 flex flex-col self-end">
          <div className={cn(cardClass, 'whitespace-pre-wrap px-3.5 py-2.5 text-[length:var(--texte-conversation)] leading-[1.6]', item.pending && 'border-dashed text-foreground/60')}>
            {item.images.length > 0 && (
              <div className={cn(item.text && 'mb-2')}>
                <Thumbnails images={item.images} />
              </div>
            )}
            {item.text}
          </div>
          {item.pending ? (
            <span className="mt-1 flex items-center justify-end gap-2 text-note text-muted-foreground">
              {t('chatView.pending')}
              <button type="button" onClick={() => void window.atelier.chat.stop(ctx.chatKey)} className="text-foreground/80 hover:text-foreground hover:underline">
                {t('chatView.interruptToSay')}
              </button>
            </span>
          ) : (
            <MessageActions text={item.text} at={item.at} end />
          )}
        </div>
      )
    case 'ai':
      return <Said text={item.text} at={item.at} links={ctx.links} refs={ctx.refs} />
    case 'thinking':
      return <Thinking text={item.text} />
    case 'tools':
      return <Tools calls={item.calls} ctx={ctx} />
    case 'agent':
      return <Agent item={item} ctx={ctx} />
    case 'question':
      return <Asked item={item} />
    case 'todos':
      return <Todos item={item} />
    case 'agentDone':
      return <AgentDone item={item} />
    case 'memory':
      return (
        <MsnEvent icon="brain">
          <b className="font-semibold text-[var(--bureau-encre)]">{t('chatView.remembered')}</b> {item.text}
        </MsnEvent>
      )
    case 'note':
      return (
        <MsnEvent icon={item.tone === 'error' ? 'exclamation' : 'information'} danger={item.tone === 'error'}>
          {item.text === 'interrupted' ? (
            t('chatView.interrupted')
          ) : item.text === 'compacted' ? (
            t('chatView.compacted')
          ) : item.text.startsWith('jarvis:') ? (
            // What Jarvis wrote to the session on its own: a quiet line, its words on hover.
            <span title={item.text.slice(7)}>{t('chatView.fromJarvis')}</span>
          ) : (
            item.text
          )}
        </MsnEvent>
      )
  }
}

/**
 * Something that happened in the conversation, as Messenger wrote « X a rejoint la conversation »: a small line on
 * the window's ground, its icon first — no bubble, nobody speaking.
 */
function MsnEvent({ icon, danger = false, children }: { icon: OgName; danger?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className={cn('flex min-w-0 items-start gap-2 text-[12.5px] leading-[1.5]', danger ? 'text-[var(--bureau-danger)]' : 'text-[var(--bureau-encre-douce)]')}>
      <Og name={icon} size={14} className="mt-[2px]" />
      <span className="min-w-0">{children}</span>
    </div>
  )
}

const PR_URL = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+\/?$/

/** Markdown drops links it doesn't know: Jarvis's own (`jarvis://ticket/…`) are kept. */
const keepJarvisLinks = (url: string): string => (url.startsWith('jarvis://') ? url : defaultUrlTransform(url))

// Memoised, as Words: a message already said isn't parsed again on each frame of the one being written.
const Prose = memo(function Prose({ text, links, refs = null }: { text: string; links: Components; refs?: Refs }): React.JSX.Element {
  return (
    // A readable measure (about 72 characters), air between paragraphs, a slightly taller line: a
    // long answer reads as paragraphs, not as a block (Theo, 2026-10-14). 15 px, as Claude and ChatGPT read
    // (Theo, 2026-10-22: « la police un peu petite »).
    <div className="prose prose-sm min-w-0 max-w-none text-[length:var(--texte-conversation)] leading-[1.65] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-pre:max-w-none prose-pre:overflow-x-auto prose-pre:max-w-full [&_pre_code]:bg-transparent [&_pre_code]:p-0 text-foreground prose-headings:font-semibold prose-h1:text-page prose-h2:text-[1em] prose-h3:text-[1em] prose-p:my-3 prose-li:my-1 prose-ul:my-3 prose-ol:my-3 prose-pre:my-2 prose-pre:rounded-md prose-pre:border prose-pre:bg-muted prose-pre:text-note prose-pre:text-foreground prose-code:rounded-none prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-note prose-code:before:content-none prose-code:after:content-none prose-table:text-ui prose-a:text-foreground prose-a:underline-offset-2 dark:prose-invert">
      <Markdown remarkPlugins={[remarkGfm, [refsPlugin, { refs }]]} components={{ ...links, ...codeComponents }} urlTransform={keepJarvisLinks}>
        {text}
      </Markdown>
    </div>
  )
})

/** What Jarvis said: its text, and « Copier » on hover. */
function Said({ text, at, links, refs }: { text: string; at?: string; links: Components; refs?: Refs }): React.JSX.Element {
  // Each message of mine its own block, as Messenger wrote messages said apart (Theo, 2026-10-24: « rendre plus clair
  // pour dissocier les messages dans le chat »): who and when on top, a blue rule down its side.
  if (!useContext(AgentVoice))
    return (
      <div className="group/msg flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-1.5 text-[12px] text-[var(--bureau-encre-pale)]">
          <TitleMark />
          <span>
            <b className="font-semibold text-[var(--bureau-encre-bandeau)]">Jarvis</b> {t('chatView.msnSaysBare')}
            {at && <span> ({saidAt(at)})</span>} :
          </span>
          <span className="ml-auto opacity-0 transition-opacity group-hover/msg:opacity-100">
            <MessageActions text={text} at={undefined} />
          </span>
        </span>
        <div className="max-w-[68ch] border-l-2 border-[var(--bureau-citation)] pl-3">
          <Prose text={text} links={links} refs={refs} />
        </div>
      </div>
    )
  return (
    <div className="group/msg flex min-w-0 flex-col">
      <Prose text={text} links={links} refs={refs} />
      <MessageActions text={text} at={at} />
    </div>
  )
}

// Made once: a formatter is slow to build, and the thread draws many times a second while I write.
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const FULL = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' })

/** When a message was said: its hour today, its day before (« 20 oct. 14:32 »). */
function saidAt(iso: string): string {
  const d = new Date(iso)
  const hour = HOUR.format(d)
  return d.toDateString() === new Date().toDateString() ? hour : `${DAY.format(d)} ${hour}`
}

/**
 * What one does with a message, under it, as ChatGPT does: copy, as an icon, and when it was said, shown on
 * hover (Theo, 2026-10-21: « un timecode sur les messages »). Its row keeps its room, so it never covers what
 * follows. `end` puts it under your messages, on the right.
 */
const MessageActions = memo(function MessageActions({ text, at, end = false }: { text: string; at?: string; end?: boolean }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <div className={cn('flex h-6 items-center gap-1.5 opacity-0 transition-opacity group-hover/msg:opacity-100', end ? 'justify-end' : '-ml-1')}>
      <Button
        variant="ghost"
        size="icon-xs"
        type="button"
        title={copied ? t('chatView.copied') : t('chatView.copy')}
        aria-label={t('chatView.copy')}
        onClick={() => {
          void navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        }}
        className="text-muted-foreground"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </Button>
      {at && (
        <time dateTime={at} title={FULL.format(new Date(at))} className={cn('text-note tabular-nums text-muted-foreground', end && '-order-1')}>
          {saidAt(at)}
        </time>
      )}
    </div>
  )
})

/** What a finished step folds into one line under its words. */
const FOLDABLE: ChatItem['kind'][] = ['thinking', 'tools']

/** A finished step's work in one line — « 4 fichiers lus · 3 commandes · 1 agent » —, unfolded on a click. */
function WorkFold({ items, ctx }: { items: ChatItem[]; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const summary = summaryOf(items)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="-my-1.5">
      <Fold icon={<Og name="hammer-screwdriver" size={14} />} label={summary} open={open} />
      <CollapsibleContent className="bureau-branche ml-[7px] flex flex-col gap-2 py-1 pl-4">
        {items.map((w) => (
          <Item key={w.id} item={w} ctx={ctx} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** « 4 fichiers lus · 3 commandes · 1 agent »: a step's work in a few words. */
function summaryOf(items: ChatItem[]): string {
  const counts = new Map<string, number>()
  for (const w of items) {
    if (w.kind === 'tools') for (const c of w.calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
    if (w.kind === 'agent') counts.set('agent', (counts.get('agent') ?? 0) + 1)
  }
  const failed = items.reduce((n, w) => n + (w.kind === 'tools' ? w.calls.filter((c) => c.status === 'error').length : 0), 0)
  const said = [...counts.entries()].map(([k, n]) => t(`chatView.summary.${k}` as MessageKey, { count: n }))
  if (failed) said.push(t('chatView.summary.failed', { count: failed }))
  return said.join(' · ') || t('chatView.thinking')
}

function Fold({
  icon,
  label,
  detail,
  open,
  state,
}: {
  icon: React.ReactNode
  label: React.ReactNode
  detail?: React.ReactNode
  open: boolean
  state?: 'active' | 'error' | null
}): React.JSX.Element {
  // The trigger of the collapsible its caller wraps it in (shadcn's): the caller holds open / closed.
  return (
    // A node of the Explorer's tree (langage.md, « Le bureau »): its +/− box, its icon, its words; its branch dotted.
    <CollapsibleTrigger className="group/fold flex h-6 w-full min-w-0 items-center gap-1.5 rounded-[var(--bureau-r-item)] px-0.5 text-left text-[12.5px] text-[var(--bureau-encre-douce)] hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-encre)]">
      <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
      {state === 'active' ? <StateIcon state="active" size={14} /> : state === 'error' ? <StateIcon state="error" size={14} /> : icon}
      <span className="shrink-0">{label}</span>
      {detail && <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-[var(--bureau-encre-pale)]">{detail}</span>}
      {!detail && <span className="flex-1" />}
    </CollapsibleTrigger>
  )
}

function Thinking({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Fold icon={<Og name="light-bulb" size={14} />} label={t('chatView.thinking')} open={open} />
      <CollapsibleContent className="bureau-branche ml-[7px] pl-4 text-[12.5px] whitespace-pre-wrap text-[var(--bureau-encre-douce)] italic">{text}</CollapsibleContent>
    </Collapsible>
  )
}

// ── Tool calls ─────────────────────────────────────────────────────────────


export type Category = 'read' | 'edit' | 'bash' | 'search' | 'web' | 'jarvis' | 'other'

const shortName = (name: string): string => name.split('__').pop() ?? name
const isJarvis = (name: string): boolean => name.startsWith('mcp__atelier__')

export function categoryOf(name: string): Category {
  if (name === 'Read') return 'read'
  if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(name)) return 'edit'
  if (['Bash', 'BashOutput', 'KillShell'].includes(name)) return 'bash'
  if (['Grep', 'Glob', 'WebSearch', 'ToolSearch'].includes(name)) return 'search'
  if (name === 'WebFetch') return 'web'
  if (isJarvis(name)) return 'jarvis'
  return 'other'
}

/** Each kind of call's icon (Fugue, components/bureau/og.tsx). */
const ICONS: Record<Category, OgName> = { read: 'document-text', edit: 'document--pencil', bash: 'terminal', search: 'magnifier', web: 'globe', jarvis: 'application-blue', other: 'hammer-screwdriver' }

/** A call's verb, in French when we know it. */
export function verbOf(name: string): string {
  const key = `chatView.tool.${isJarvis(name) ? shortName(name) : name}` as MessageKey
  const v = t(key)
  if (v !== key) return v
  // Another server's tool: « server · tool ».
  const parts = name.split('__')
  return parts.length >= 3 ? `${parts[1]} · ${parts.slice(2).join('__')}` : name
}

/**
 * A command without the agent's own words, made readable (Theo, 2026-10-23: « ces lignes de commande ne sont pas
 * parlantes »): an agent that names no description sends `cd <its folder> && …`, cut on screen before saying
 * anything. The leading `cd` goes, the folder's paths turn relative, the spaces fold.
 */
export function readableCommand(command: string, cwd: string): string {
  let c = command.replace(/\s+/g, ' ').trim()
  const cd = /^cd\s+("[^"]+"|'[^']+'|\S+)\s*(&&|;)\s*/.exec(c)
  if (cd && cd[0].length < c.length) c = c.slice(cd[0].length)
  if (cwd) c = c.split(`${cwd}/`).join('').split(cwd).join('.')
  return c
}

/** What a call worked on, in a few characters. */
export function targetOf(c: ToolCall, cwd: string): string {
  const i = c.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const rel = (p: string): string => (cwd && p.startsWith(`${cwd}/`) ? p.slice(cwd.length + 1) : p)
  switch (c.name) {
    case 'Read':
    case 'Write':
    case 'Edit':
    case 'MultiEdit':
      return rel(s(i.file_path))
    case 'NotebookEdit':
      return rel(s(i.notebook_path))
    case 'Bash':
      return s(i.description) || readableCommand(s(i.command), cwd)
    case 'Grep':
    case 'Glob':
      return s(i.pattern)
    case 'WebFetch':
      return s(i.url)
    case 'WebSearch':
    case 'ToolSearch':
      return s(i.query)
    case 'Skill':
      return s(i.skill) || s(i.command)
  }
  if (isJarvis(c.name)) return s(i.ticket) || s(i.name) || s(i.title) || s(i.state) || s(i.url) || s(i.what)
  const first = Object.values(i).find((v) => typeof v === 'string')
  return typeof first === 'string' ? first : ''
}

/** Tool calls in a row: one line that sums them up (« 3 fichiers lus · 2 commandes »), opened on each. */
/**
 * Tool calls in a row, as what I did (Theo, 2026-10-20): a file I changed shows its change, a command says
 * what it's for and how it went; what I merely read or searched groups itself into one quiet line.
 */
function Tools({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  return <ToolList calls={calls} ctx={ctx} />
}

/** An agent's work shown at a glance (the mission's live pane): only its changes stand, the rest folds into one line. */
const CompactWork = createContext(false)

function ToolList({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const compact = useContext(CompactWork)
  const groups: (ToolCall | ToolCall[])[] = []
  for (const c of calls) {
    const quiet = compact ? !(categoryOf(c.name) === 'edit' && c.name !== 'NotebookEdit') : ['read', 'search', 'web'].includes(categoryOf(c.name))
    const last = groups[groups.length - 1]
    if (quiet && Array.isArray(last)) last.push(c)
    else groups.push(quiet ? [c] : c)
  }
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {groups.map((g) =>
        Array.isArray(g) ? (
          g.length === 1 && !compact ? (
            <CallLine key={g[0].id} call={g[0]} cwd={ctx.cwd} />
          ) : (
            <Quiet key={g[0].id} calls={g} ctx={ctx} />
          )
        ) : categoryOf(g.name) === 'edit' && g.name !== 'NotebookEdit' ? (
          <EditCard key={g.id} call={g} cwd={ctx.cwd} />
        ) : g.name === 'Bash' ? (
          <CommandCard key={g.id} call={g} />
        ) : (
          <CallLine key={g.id} call={g} cwd={ctx.cwd} />
        ),
      )}
    </div>
  )
}

/** What I read or searched, several in a row: one line, « 6 fichiers lus · 2 recherches », opened on a click. */
function Quiet({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const running = calls.some((c) => c.status === 'running')
  const counts = new Map<Category, number>()
  for (const c of calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
  const summary = [...counts.entries()].map(([k, n]) => t(`chatView.summary.${k}` as MessageKey, { count: n })).join(' · ')
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="-my-1">
      <Fold icon={<Og name="documents-stack" size={14} />} label={summary} state={running ? 'active' : null} open={open} />
      <CollapsibleContent className="bureau-branche ml-[7px] flex flex-col pl-4">
        {calls.map((c) => (
          <CallLine key={c.id} call={c} cwd={ctx.cwd} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A file I changed: its name and its count, then the change itself — its first lines, all of them on a click. */
function EditCard({ call, cwd }: { call: ToolCall; cwd: string }): React.JSX.Element {
  const i = call.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const lines =
    call.name === 'Write'
      ? s(i.content).split('\n').slice(0, 400).map((text) => ({ sign: '+' as const, text }))
      : (call.name === 'Edit' ? [i] : Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]) : []).flatMap((e) => editLines(s(e.old_string), s(e.new_string)))
  return <ChangeCard file={targetOf(call, cwd)} path={s(i.file_path)} lines={lines} state={call.status === 'running' ? 'running' : call.status === 'error' ? 'error' : 'done'} error={call.result} />
}

/**
 * A change to a file, as the conversation shows it — and the mission's live files too (Theo, 2026-10-22: « un
 * affichage comme actuellement dans Jarvis »): its name and its count, its first lines coloured, all on a click.
 */
export function ChangeCard({
  file,
  path = '',
  lines,
  state = 'done',
  error = '',
}: {
  /** as shown: relative to the project, or absolute outside it */
  file: string
  /** the real path, for its menu */
  path?: string
  lines: { sign: '+' | '-' | ' '; text: string }[]
  state?: 'running' | 'error' | 'done'
  error?: string
}): React.JSX.Element {
  const [all, setAll] = useState(false)
  const plus = lines.filter((l) => l.sign === '+').length
  const minus = lines.filter((l) => l.sign === '-').length
  // The change with a line of what's around it, not the whole unchanged block it sits in.
  const near = lines.filter((l, k) => l.sign !== ' ' || lines[k - 1]?.sign !== ' ' || lines[k + 1]?.sign !== ' ')
  const SHOWN = 8
  const shown = all ? near : near.slice(0, SHOWN)
  // Coloured as in an editor (Theo, 2026-10-20: « une couleur pour représenter le code »): the lines shown,
  // read together as one piece of their file's language.
  const tokens = useTokens(shown.map((l) => l.text).join('\n'), langOfFile(file))
  // Where it is, short: its folder in the project, or the end of a path outside it.
  const dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : ''
  const where = dir.startsWith('/') ? `…/${dir.split('/').slice(-2).join('/')}` : dir
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex h-7 min-w-0 items-center gap-2 px-1 text-[12.5px]">
        {state === 'running' ? <StateIcon state="active" size={14} /> : state === 'error' ? <StateIcon state="error" size={14} /> : <Og name="document--pencil" size={16} />}
        <FileMenu path={path || file} label={file.startsWith('/') ? `…/${file.split('/').slice(-3).join('/')}` : file} className="min-w-0 truncate font-semibold text-[var(--bureau-lien)] outline-none hover:underline">
          {file.split('/').pop()}
        </FileMenu>
        <span className="font-semibold tabular-nums">
          <span className="text-[var(--bureau-diff-plus)]">+{plus}</span> {minus > 0 && <span className="text-[var(--bureau-danger-texte)]">−{minus}</span>}
        </span>
        <span className="min-w-0 flex-1 truncate text-[11.5px] text-[var(--bureau-encre-pale)]" title={file}>{where}</span>
      </div>
      {shown.length > 0 && (
        <div className="ml-[24px] overflow-x-auto rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet-doux)] bg-[var(--bureau-bloc)] py-1 font-mono text-[12px] leading-5 shadow-[var(--bureau-ombre-creux)]">
          {shown.map((l, n) => (
            <div
              key={n}
              className={cn(
                'whitespace-pre border-l-2 pr-3 pl-2',
                l.sign === '-' ? 'border-diff-retrait-texte/70 bg-diff-retrait-fond' : l.sign === '+' ? 'border-diff-ajout-texte/70 bg-diff-ajout-fond' : 'border-transparent opacity-60',
              )}
            >
              <span className={cn('mr-2 inline-block w-2 select-none', l.sign === '-' ? 'text-diff-retrait-texte' : 'text-diff-ajout-texte')}>{l.sign === ' ' ? ' ' : l.sign}</span>
              {/* A line that goes keeps its colours, crossed faintly: what it was stays readable. */}
              <span className={cn(l.sign === '-' && 'line-through decoration-diff-retrait-texte/50')}>
                {tokens?.[n]
                  ? tokens[n].map((x, k) => (
                      <span key={k} className="tok" style={x.style}>
                        {x.content}
                      </span>
                    ))
                  : l.text || ' '}
              </span>
            </div>
          ))}
          {near.length > SHOWN && (
            <button type="button" onClick={() => setAll((x) => !x)} className="pl-2 font-sans text-[12px] text-[var(--bureau-lien)] hover:underline">
              {all ? t('chatView.lessLines') : t('chatView.moreLines', { count: near.length - SHOWN })}
            </button>
          )}
        </div>
      )}
      {state === 'error' && <div className="ml-[24px] border-l-2 border-[var(--bureau-danger)] pl-2 text-[12px] text-[var(--bureau-danger)]">{error}</div>}
    </div>
  )
}

/** A command, as it speaks (Theo, 2026-10-20: « le terminal qui parle »): what it's for, how it went in words; why, when it failed; the rest on a click. */
function CommandCard({ call }: { call: ToolCall }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const o = outcomeOf({ state: call.status === 'running' ? 'running' : call.status === 'error' ? 'failed' : 'done', output: call.result })
  const why = o.tone === 'ko' ? errorLineOf(call.result) : ''
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
      <CollapsibleTrigger className="group/fold flex h-6 w-full min-w-0 items-center gap-1.5 rounded-[var(--bureau-r-item)] px-0.5 text-left text-[12.5px] hover:bg-[var(--bureau-survol)]">
        <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
        {o.tone === 'running' ? <StateIcon state="active" size={14} /> : <Og name="terminal" size={14} />}
        <span className="min-w-0 flex-1 truncate text-[var(--bureau-encre)]">{s(call.input.description) || s(call.input.command)}</span>
        <span className={cn('flex shrink-0 items-center gap-1 text-[12px]', o.tone === 'ko' ? 'text-[var(--bureau-danger)]' : o.tone === 'ok' ? 'text-[var(--bureau-diff-plus)]' : 'text-[var(--bureau-encre-pale)]')}>
          {o.tone === 'ok' && <Og name="tick" size={12} />}
          {o.tone === 'ko' && <Og name="cross" size={12} />}
          {o.text}
        </span>
      </CollapsibleTrigger>
      {why && !open && <div className="bureau-branche ml-[7px] truncate pl-4 font-mono text-[11.5px] text-[var(--bureau-danger)]">{why}</div>}
      <CollapsibleContent className="bureau-branche ml-[7px] pl-4">
        <Output call={call} />
      </CollapsibleContent>
    </Collapsible>
  )
}

function CallLine({ call, cwd }: { call: ToolCall; cwd: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="anim-arrive">
      <Fold
        icon={<Og name={ICONS[categoryOf(call.name)]} size={14} />}
        label={verbOf(call.name)}
        detail={targetOf(call, cwd)}
        state={call.status === 'running' ? 'active' : call.status === 'error' ? 'error' : null}
        open={open}
       
      />
      <CollapsibleContent className="bureau-branche ml-[7px] pl-4">
        <Output call={call} />
      </CollapsibleContent>
    </Collapsible>
  )
}

/** What a call did: a command and its output, an edit as a diff, else its answer. */
function Output({ call }: { call: ToolCall }): React.JSX.Element {
  const i = call.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  // A command's words in the console of the time; a file's in a white frame.
  const block = cn('max-h-[260px] overflow-auto whitespace-pre-wrap break-all rounded-[var(--bureau-r-controle)] px-2.5 py-2 font-mono text-[11.5px]', call.name === 'Bash' ? 'bureau-console' : 'border border-[var(--bureau-filet-doux)] bg-[var(--bureau-bloc)]')
  if (call.name === 'Edit' || call.name === 'MultiEdit') {
    const edits = call.name === 'Edit' ? [i] : Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]) : []
    return (
      <div className="my-1 flex flex-col gap-1.5">
        {edits.map((e, k) => (
          <div key={k} className={cn(block, 'whitespace-pre')}>
            {editLines(s(e.old_string), s(e.new_string)).map((l, n) => (
              <div
                key={n}
                className={l.sign === '-' ? 'bg-diff-retrait-fond text-diff-retrait-texte' : l.sign === '+' ? 'bg-diff-ajout-fond text-diff-ajout-texte' : 'text-muted-foreground'}
              >
                {l.sign} {l.text}
              </div>
            ))}
          </div>
        ))}
        {call.status === 'error' && <div className={cn(block, 'text-danger')}>{call.result}</div>}
      </div>
    )
  }
  return (
    <div className="my-1 flex flex-col gap-1.5">
      {call.name === 'Bash' && <div className={block}>$ {s(i.command)}</div>}
      {call.name === 'Write' && <div className={block}>{s(i.content).slice(0, 4000)}</div>}
      {call.name !== 'Write' && (
        <div className={cn(block, call.status === 'error' && 'text-danger')}>
          {call.status === 'running' ? '…' : call.result.trim() || t('chatView.noOutput')}
        </div>
      )}
    </div>
  )
}

/** An edit as diff lines: what both sides share at the start and the end stays plain. */
function editLines(before: string, after: string): { sign: ' ' | '-' | '+'; text: string }[] {
  const a = before.split('\n')
  const b = after.split('\n')
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  return [
    ...a.slice(0, head).map((text) => ({ sign: ' ' as const, text })),
    ...a.slice(head, a.length - tail).map((text) => ({ sign: '-' as const, text })),
    ...b.slice(head, b.length - tail).map((text) => ({ sign: '+' as const, text })),
    ...a.slice(a.length - tail).map((text) => ({ sign: ' ' as const, text })),
  ]
}

// ── Subagents, questions, tasks ────────────────────────────────────────────

/**
 * A subagent: its card says what it does right now (its last call, from its own transcript), how
 * many tools it used and for how long; opened, its whole thread as the chat shows any other. Read
 * from its transcript every two seconds while it works: it runs apart, and the chat's stream
 * doesn't carry it.
 */
/** A subagent's own thread, from its transcript: while it works, every two seconds; once done, when `wanted`. */
function useAgentLog(chatKey: string, project: string, callId: string, running: boolean, wanted: boolean): ChatState | null {
  const [log, setLog] = useState<ChatState | null>(null)
  useEffect(() => {
    if (typeof window.atelier.chat.agent !== 'function' || !callId) return
    let alive = true
    const read = (): void =>
      void window.atelier.chat.agent(chatKey, callId, project).then((records) => {
        if (alive && records.length > 0) setLog(chatOf(records))
      })
    if (!running && !wanted) return
    read()
    if (!running) return
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [running, wanted, chatKey, callId])
  return log
}

/** What a subagent does right now, in a few words (« Lit activation.service.ts »): its last call, read as it goes. */
export function useAgentNow(chatKey: string, project: string, cwd: string, callId: string, running: boolean): { text: string; id: string; kind: Category | '' } {
  const log = useAgentLog(chatKey, project, callId, running, false)
  const last = [...(log?.calls.values() ?? [])].at(-1)
  return last ? { text: `${verbOf(last.name)} ${targetOf(last, cwd)}`.trim(), id: last.id, kind: categoryOf(last.name) } : { text: '', id: '', kind: '' }
}

/**
 * A subagent's work as it goes — what it read, ran, wrote, said —, the chat's own rows: in a ticket's
 * Progression, under its phase (Theo, 2026-10-19: « mettre plus en évidence le travail des sous-agents »).
 */
export function SubagentWork({
  chatKey,
  project,
  cwd,
  callId,
  running,
  onOpenInside,
  compact = false,
}: {
  /** at a glance: its reads and commands folded, its words and its changes in sight */
  compact?: boolean
  chatKey: string
  project: string
  cwd: string
  callId: string
  running: boolean
  onOpenInside: (url: string) => void
}): React.JSX.Element {
  const links = useLinks(onOpenInside)
  const log = useAgentLog(chatKey, project, callId, running, true)
  const ctx: Ctx = { cwd, links, chatKey, project }
  // Its brief, folded: the row already says its task, the work is what's looked at.
  const [brief, setBrief] = useState(false)
  if (!log) return <p className="text-note text-muted-foreground">{t('chatView.agentStarting')}</p>
  const [first, ...rest] = log.items
  const briefed = first?.kind === 'you'
  const items = (briefed ? rest : log.items).filter((x) => !compact || x.kind !== 'thinking')
  // At a glance, the tools in a row between two things said make one line: their calls merged.
  const shown: ChatItem[] = []
  for (const x of items) {
    const last = shown.at(-1)
    if (compact && x.kind === 'tools' && last?.kind === 'tools') shown[shown.length - 1] = { ...last, calls: [...last.calls, ...x.calls] }
    else shown.push(x)
  }
  return (
    <AgentVoice.Provider value>
    <CompactWork.Provider value={compact}>
    <div className="flex min-w-0 flex-col gap-3">
      {briefed && (
        <button type="button" onClick={() => setBrief(!brief)} className="flex items-center gap-1.5 self-start text-note text-muted-foreground hover:text-foreground">
          <ChevronRight className={cn('size-3 transition-transform', brief && 'rotate-90')} />
          {t('chatView.agentBrief')}
        </button>
      )}
      {briefed && brief && <Prose text={first.text} links={ctx.links} />}
      {shown.map((x) => (
        <Item key={x.id} item={x} ctx={ctx} />
      ))}
    </div>
    </CompactWork.Provider>
    </AgentVoice.Provider>
  )
}

/**
 * A subagent, in the conversation (Theo, 2026-10-21: « un gros manque de transparence, leur travail ne s'affiche
 * pas dans la fenêtre principale »): while it works, open by itself on its work as it goes — what it changes,
 * runs, says, in the same rows as mine, its last steps with the earlier ones a click away —, its brief folded;
 * done, a line with its result, reopened on a click.
 */
function Agent({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const show = useContext(ShowAgent)
  return show ? <AgentLine item={item} ctx={ctx} show={show} /> : <AgentBlock item={item} ctx={ctx} />
}

/**
 * A mission's agent in its conversation: one line through its whole life (Theo, 2026-10-22: « trop de duplication
 * d'affichage d'agent ») — at work, what it does now, for how long, « Arrêter »; back, its outcome. A click opens
 * it « En direct ».
 */
function AgentLine({ item, ctx, show }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx; show: (callId: string) => void }): React.JSX.Element {
  const c = item.call
  const running = c.status === 'running' || item.working === true
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, c.id, running)
  const tick = useNow(running)
  const outcome = /^\s*Status:\s*(done|failed|asks)\b/im.exec(c.result)?.[1]
  const failed = c.status === 'error' || outcome === 'failed'
  const elapsed = running ? (item.startedAt ? tick - item.startedAt : 0) : (item.progress?.durationMs ?? 0)
  const said = running ? doing.text || t('chatView.agentStarting') : t(failed ? 'chatView.agentLineFailed' : outcome === 'asks' ? 'chatView.agentLineAsks' : 'chatView.agentLineDone')
  const name = s(c.input.description) || 'Agent'
  const state = running ? 'active' : failed ? 'error' : outcome === 'asks' ? 'waitingOnYou' : 'done'
  // A group conversation's guest, as Messenger told it (langage.md, « Le bureau »): an agent « joins the conversation »
  // while it works — what it does now, for how long —, and « leaves » with its outcome. A click opens its work.
  return (
    <div className={cn('bureau-invite group flex w-full min-w-0 items-center gap-2.5 px-2.5 py-1.5', running && 'bureau-invite-actif')}>
      <button type="button" onClick={() => show(c.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <span className="relative shrink-0">
          <Og name="user" size={20} />
          <StateIcon state={state} size={10} className="absolute -right-1 -bottom-1 rounded-full bg-[var(--bureau-fenetre)]" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--bureau-encre-douce)]">
          <b className="font-semibold text-[var(--bureau-encre)]">{name}</b>{' '}
          {running ? t('chatView.msnJoined') : t('chatView.msnLeft')}
          <span className={cn('italic', running && 'bureau-points', failed ? 'text-[var(--bureau-danger)]' : outcome === 'asks' ? 'text-[var(--bureau-attention)]' : '')}> — {said}</span>
        </span>
        {elapsed > 0 && <span className="shrink-0 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{formatDuration(elapsed)}</span>}
        <span className="shrink-0 text-[12px] text-[var(--bureau-lien)] group-hover:underline">{t('chatView.seeLive')}</span>
      </button>
      {running && item.taskId && (
        <Button variant="gel" size="xs" className="h-[20px] px-1.5 text-[11px]" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')}>
          {t('chatView.agentStop')}
        </Button>
      )}
    </div>
  )
}

function AgentBlock({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const c = item.call
  // Running: its call not back yet, or back with it working on in the background (moved there when you spoke).
  const running = c.status === 'running' || item.working === true
  // Open while it works, unless you closed it; once you choose, your choice holds.
  const [chosen, setChosen] = useState<boolean | null>(null)
  const open = chosen ?? running
  // Asked for by its « terminé » line (AgentDone, through this conversation's registry): it opens, shows itself
  // and glows a moment so the eye finds it.
  const [lit, setLit] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const agents = useContext(AgentRegistry)
  useEffect(() => {
    agents.set(c.id, () => {
      setChosen(true)
      setLit(true)
      setTimeout(() => setLit(false), 1400)
      box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    return () => void agents.delete(c.id)
  }, [agents, c.id])
  const [all, setAll] = useState(false)
  const [brief, setBrief] = useState(false)
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const first = c.result.split('\n').find((l) => l.trim()) ?? ''
  const log = useAgentLog(ctx.chatKey, ctx.project, c.id, running, open)
  const items = log?.items ?? item.items
  const [head, ...rest] = items
  const briefed = head?.kind === 'you'
  // Its last words are its report, shown under « Son compte rendu »: not twice.
  const said = briefed ? rest : items
  const last = said.at(-1)
  const work = !running && last?.kind === 'ai' && c.result && last.text.trim() === c.result.trim() ? said.slice(0, -1) : said
  // The last steps in sight, the earlier ones a click away: a subagent can do a hundred things.
  const LAST = 8
  const hidden = all ? 0 : Math.max(0, work.length - LAST)
  // What it does right now: its last call, else its last words.
  const lastCall = [...(log?.calls.values() ?? [])].at(-1)
  const p = item.progress
  const now = lastCall ? `${verbOf(lastCall.name)} ${targetOf(lastCall, ctx.cwd)}`.trim() : p?.lastTool ? verbOf(p.lastTool) : ''
  const figures = p && p.tools > 0 ? [t('chatView.agentTools', { count: p.tools }), p.durationMs > 0 ? formatDuration(p.durationMs) : '', p.tokens > 0 ? t('chatView.agentTokens', { count: formatTokens(p.tokens) }) : ''] : []
  return (
    <div ref={box} className={cn('bureau-invite scroll-mt-16 transition-[border-color,box-shadow] duration-500', running && 'bureau-invite-actif', lit && 'shadow-[var(--bureau-halo-trouve)]')}>
      <button type="button" onClick={() => setChosen(!open)} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left">
        <span className="relative shrink-0">
          <Og name="user" size={20} />
          <StateIcon state={running ? 'active' : c.status === 'error' ? 'error' : 'done'} size={10} className="absolute -right-1 -bottom-1 rounded-full bg-[var(--bureau-fenetre)]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-[13px] font-semibold text-[var(--bureau-encre)]">{s(c.input.description) || 'Agent'}</span>
            <span className="shrink-0 text-[11px] text-[var(--bureau-encre-pale)]">{s(c.input.subagent_type)}</span>
          </span>
          <span className="block truncate text-[12px] text-[var(--bureau-encre-douce)] italic">
            {running ? [now || t('chatView.agentStarting'), ...figures].filter(Boolean).join(' · ') : first}
          </span>
        </span>
        <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="flex flex-col gap-2.5 border-t border-[var(--bureau-filet-doux)] px-3.5 py-3">
          {briefed && (
            <button type="button" onClick={() => setBrief(!brief)} className="flex items-center gap-1.5 self-start text-[12px] text-[var(--bureau-encre-douce)] hover:text-foreground">
              <ChevronRight className={cn('size-3 transition-transform', brief && 'rotate-90')} />
              {t('chatView.agentBrief')}
            </button>
          )}
          {briefed && brief && <Prose text={head.text} links={ctx.links} />}
          {hidden > 0 && (
            <button type="button" onClick={() => setAll(true)} className="self-start text-[12px] text-[var(--bureau-encre-douce)] underline-offset-4 hover:text-foreground hover:underline">
              {t('chatView.agentEarlier', { count: hidden })}
            </button>
          )}
          {work.slice(hidden).map((x) => (
            <div key={x.id} className="anim-arrive flex min-w-0 flex-col">
              <Item item={x} ctx={ctx} />
            </div>
          ))}
          {running && work.length === 0 && <span className="text-[12px] text-[var(--bureau-encre-douce)]">{t('chatView.agentStarting')}</span>}
          {running && <Working since={null} />}
          {c.result && !running && (
            <div className="flex flex-col gap-1 border-t border-[var(--bureau-filet-doux)] pt-2.5">
              <span className="text-[12px] text-[var(--bureau-encre-douce)]">{t('chatView.agentResult')}</span>
              <Prose text={c.result} links={ctx.links} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** A subagent came back while the conversation went on: said here, at that point in time; a click goes to its block. */
function AgentDone({ item }: { item: Extract<ChatItem, { kind: 'agentDone' }> }): React.JSX.Element | null {
  const agents = useContext(AgentRegistry)
  // In a mission, the agent's own line turns to its result: no second line for it.
  if (useContext(ShowAgent)) return null
  return (
    <button
      type="button"
      // Its block opens and shows itself — scrolled to when out of sight, lit a moment when it's already there.
      onClick={() => agents.get(item.callId)?.()}
      className="flex w-full min-w-0 items-center gap-2 text-left text-note text-muted-foreground hover:text-foreground"
    >
      <StateIcon state={item.failed ? 'error' : 'done'} size={10} />
      <span className="shrink-0 whitespace-nowrap text-[var(--texte-fort)]">{t(item.failed ? 'chatView.agentFailed' : 'chatView.agentBack', { name: item.name || 'Agent' })}</span>
      {item.summary && <span className="min-w-0 truncate">· {item.summary}</span>}
      <ArrowRight className="size-3 shrink-0" />
    </button>
  )
}

/**
 * The subagents at work, over the box where you write (Theo, 2026-10-21, after Orca's background strip): one line
 * each — what it does right now, for how long, « Arrêter » —, always in sight while you talk with me; a click
 * unfolds its work there, in the conversation.
 */
function AgentStrip({ agents, ctx }: { agents: Extract<ChatItem, { kind: 'agent' }>[]; ctx: Ctx }): React.JSX.Element | null {
  const [open, setOpen] = useState<string | null>(null)
  if (agents.length === 0) return null
  return (
    <div className="px-6">
      <div className="bureau-invite bureau-invite-actif mx-auto mb-2 flex w-full max-w-[760px] flex-col">
        {open && agents.some((a) => a.id === open) && (
          <div className="max-h-[38vh] overflow-y-auto border-b border-[var(--bureau-invite-trace)] px-3.5 py-3">
            <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={open} running onOpenInside={ctx.openInside ?? (() => {})} />
          </div>
        )}
        {agents.map((a) => (
          <AgentStripRow key={a.id} a={a} ctx={ctx} open={open === a.id} onToggle={() => setOpen(open === a.id ? null : a.id)} />
        ))}
      </div>
    </div>
  )
}

function AgentStripRow({ a, ctx, open, onToggle }: { a: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx; open: boolean; onToggle: () => void }): React.JSX.Element {
  const now = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, a.call.id, true)
  const tick = useNow(true)
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const elapsed = a.startedAt ? tick - a.startedAt : (a.progress?.durationMs ?? 0)
  return (
    <div className="flex h-8 items-center gap-2.5 px-3 text-[12.5px]">
      <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <StateIcon state="active" size={11} />
        <span className="shrink-0 font-semibold text-[var(--bureau-encre)]">{s(a.call.input.description) || 'Agent'}</span>
        <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--bureau-encre-douce)] italic">{now.text || t('chatView.agentStarting')}</span>
        {elapsed > 0 && <span className="shrink-0 text-[11.5px] text-[var(--bureau-encre-pale)] tabular-nums">{formatDuration(elapsed)}</span>}
        <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {a.taskId && (
        <button type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, a.taskId ?? '')} className="bureau-outil shrink-0 px-1.5 py-0.5 text-[11.5px]">
          {t('chatView.agentStop')}
        </button>
      )}
    </div>
  )
}

/** A question asked earlier, and the answer it got. The one that waits is a card at the bottom. */
function Asked({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element | null {
  if (item.call.status === 'running') return null
  // A question gone unanswered — the session closed under it — says so in words, not the connection's error.
  const lost = /connection closed|aborted|interrupted/i.test(item.call.result)
  const reply = lost ? '' : replyInOneLine(item.call.result)
  return (
    // Messenger's invitation once settled: the question, then what became of it (langage.md, « Le bureau »).
    <div className="bureau-invitation bureau-invitation-close flex flex-col text-[13px]">
      {item.questions.map((q, k) => (
        <div key={k} className={cn('flex items-start gap-2 px-3 py-2', k > 0 && 'border-t border-[var(--bureau-ronde-filet)]')}>
          <Og name="balloon" size={14} className="mt-[2px] opacity-70" />
          <span className="min-w-0">
            {q.header && <span className="mr-1.5 text-[var(--bureau-encre-pale)]">{q.header} ·</span>}
            <span className="text-[var(--bureau-encre)]">{q.question}</span>
          </span>
        </div>
      ))}
      <div className="flex items-start gap-2 border-t border-[var(--bureau-ronde-filet)] bg-[var(--bureau-ronde)] px-3 py-1.5 text-[12px]">
        <Og name={reply ? 'tick' : 'clock-history'} size={14} className="mt-[1px]" />
        <span className={cn('min-w-0 whitespace-pre-wrap', reply ? 'text-[var(--bureau-encre)]' : 'text-[var(--bureau-encre-douce)] italic')}>
          {reply ? t('chatView.msnAnswered', { reply }) : t('chatView.msnUnanswered')}
        </span>
      </div>
    </div>
  )
}


/** Its list of tasks, as a small window of its own: each line its icon — done, under way, to do —, a bar of how far. */
function Todos({ item }: { item: Extract<ChatItem, { kind: 'todos' }> }): React.JSX.Element {
  const done = item.todos.filter((x) => x.status === 'completed').length
  return (
    <div className="max-w-[560px] overflow-hidden rounded-[var(--bureau-r-carte)] border border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)] shadow-[var(--bureau-ombre-encart)]">
      <div className="bureau-groupe flex h-7 items-center gap-2 px-2.5 text-[12px] font-semibold">
        <Og name="document-text" size={14} />
        {t('chatView.todos')}
        <span className="flex-1" />
        <span className="font-normal text-[var(--bureau-encre-douce)] tabular-nums">
          {done}/{item.todos.length}
        </span>
        <span className="bureau-progres w-16">
          <i style={{ width: `${(100 * done) / Math.max(1, item.todos.length)}%` }} />
        </span>
      </div>
      <div className="px-2.5 py-1.5">
        {item.todos.map((x, k) => (
          <div key={k} className="flex items-start gap-2 py-0.5 text-[13px]">
            <Og name={x.status === 'completed' ? 'tick' : x.status === 'in_progress' ? 'hourglass' : 'document-text'} size={14} className={cn('mt-[2px]', x.status === 'pending' && 'opacity-40')} />
            <span className={cn(x.status === 'completed' ? 'text-[var(--bureau-encre-pale)] line-through' : x.status === 'in_progress' ? 'font-semibold text-[var(--bureau-encre)]' : 'text-[var(--bureau-encre)]')}>
              {x.status === 'in_progress' && x.activeForm ? x.activeForm : x.content}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Jarvis works: since when. */
function Working({ since }: { since: number | null }): React.JSX.Element {
  const [, setNow] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setNow((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="flex items-center gap-2 text-note text-muted-foreground">
      <StateIcon state="active" muted size={12} />
      {t('chatView.working')}
      {since && <span className="font-mono">{formatDuration(Date.now() - since)}</span>}
    </div>
  )
}

/**
 * Jarvis at work, in the thread (Theo, 2026-10-24: « une icône animée qui montre une réflexion, comme les trois petits
 * points des chats modernes, avec un équivalent dans l'univers Windows XP »): XP's boot bar — three blue blocks gliding
 * through a rounded groove, under the logo —, the era's « patiente, ça travaille ».
 */
export function XpThinking(): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5 pl-5 text-[12px] text-[var(--bureau-encre-pale)]" role="status">
      <TitleMark />
      <span className="italic">{t('chatView.thinkingXp')}</span>
      <span className="bureau-demarrage" aria-hidden>
        <i />
      </span>
    </div>
  )
}

/** « Jarvis est en train d'écrire… », in the window's status bar as Messenger's, while it works: a pencil, how long. */
function MsnTyping({ since }: { since: number | null }): React.JSX.Element {
  const now = useNow(true)
  return (
    <span className="flex min-w-0 items-center gap-1.5 italic">
      <Og name="pencil" size={14} />
      <span className="truncate">{t('chatView.msnTyping')}</span>
      {since && <span className="not-italic tabular-nums">{formatDuration(Math.max(0, now - since))}</span>}
    </span>
  )
}

/** The Wizz, on the box's toolbar: it asks the brain, right now, where it stands — in two lines, what it does and what it waits for. */
function MsnWizz({ chatKey }: { chatKey: string }): React.JSX.Element {
  return (
    <button type="button" className="bureau-outil flex h-6 items-center gap-1.5 px-2 text-[12px]" title={t('chatView.msnWizzTitle')} onClick={() => void window.atelier.chat.send(chatKey, t('chatView.msnWizzMessage'))}>
      <Og name="bell" />
      {t('chatView.msnWizz')}
    </button>
  )
}

// ── The message box ────────────────────────────────────────────────────────

type Pasted = { mediaType: string; data: string; url: string }

/** An image in full, over everything: a click or Escape closes it. */
function Lightbox({ url, onClose }: { url: string; onClose: () => void }): React.JSX.Element {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="anim-apparait fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-[var(--bureau-visionneuse)]/75 p-8" onClick={onClose}>
      <img src={url} alt="" className="max-h-full max-w-full rounded-md ring-1 ring-[var(--bureau-sur-fond)]/25" />
    </div>
  )
}

/**
 * What you started writing in a conversation, kept while you go elsewhere (Theo, 2026-10-21: « je bascule sur un
 * autre écran, je perds mon message »): per conversation, its text and files kept across a reload too, its images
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

function Composer({
  draftKey,
  busy,
  onSend,
  onStop,
  asking = false,
  extra,
}: {
  /** Messenger's box: buttons of its own on its toolbar (the Wizz) */
  extra?: React.ReactNode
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
  // while its panel was still opening, narrow, it kept a wrapped placeholder's height (Theo, 2026-10-22: « la zone de
  // chat est devenue énorme »).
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
  // An image looked at in full: the capture offered, or one already attached.
  const [enlarged, setEnlarged] = useState<string | null>(null)
  const takeOffer = (): void => {
    if (!offer) return
    setImages((x) => [...x, offer])
    setOffer(null)
    box.current?.focus()
  }

  const ready = text.trim() !== '' || images.length > 0 || files.length > 0
  const go = (): void => {
    if (!ready) return
    const joined = files.length > 0 ? `\n\n${t('chatView.filesJoined')}\n${files.map((f) => `- ${f.path}`).join('\n')}` : ''
    onSend(`${text.trim()}${joined}`.trim(), images)
    setText('')
    setImages([])
    setFiles([])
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

  // What's joined, on one row: the files as labels, the images as thumbnails; and the field itself — the same in every box.
  const attached = (
    (images.length > 0 || files.length > 0) && (
  <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
    {files.map((f) => (
      <span key={f.path} title={f.path} className="flex h-7 max-w-[260px] items-center gap-1.5 rounded-md border bg-background/40 pr-1 pl-2 text-ui">
        <FileText className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate font-mono text-note">{f.name}</span>
        <Button
          variant="ghost"
          size="icon-xs"
          type="button"
          title={t('chatView.removeFile')}
          onClick={() => setFiles((x) => x.filter((y) => y.path !== f.path))}
          className="size-5 text-muted-foreground"
        >
          <X className="size-3" />
        </Button>
      </span>
    ))}
    {images.map((img, k) => (
      <div key={k} className="relative">
        <button type="button" onClick={() => setEnlarged(img.url)} title={t('chatView.enlarge')} className="cursor-zoom-in">
          <img src={img.url} alt="" className="size-14 rounded-md border object-cover" />
        </button>
        <Button
          variant="outline"
          size="icon-xs"
          type="button"
          title={t('chatView.removeImage')}
          onClick={() => setImages((x) => x.filter((_, n) => n !== k))}
          className="absolute -top-1.5 -right-1.5 size-4 bg-background text-muted-foreground"
        >
          <X className="size-2.5" />
        </Button>
      </div>
    ))}
  </div>
)
  )
  const field = (
    <Textarea
            variant="bare"
            ref={box}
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
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                go()
              }
              if (e.key === 'Escape' && busy) onStop()
            }}
            placeholder={asking ? t('chatView.placeholderAsk') : busy ? t('chatView.placeholderBusy') : t('chatView.placeholder')}
            className="block max-h-[240px] min-h-[60px] px-2.5 py-2 text-[length:var(--texte-conversation)] leading-[1.5]"
          />
  )
  // Messenger's typing area (2009): its toolbar over the box, the box, a big « Envoyer » beside it.
  return (
    <div className="bureau-zone-saisie shrink-0 px-3 pt-1 pb-2.5">
      {enlarged && <Lightbox url={enlarged} onClose={() => setEnlarged(null)} />}
      {offer && (
        <div className="anim-apparait mb-1.5 flex items-center gap-2 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-ambre-offre-bord)] bg-[image:var(--bureau-ambre-offre)] px-2 py-1.5 text-[12px]">
          <button type="button" onClick={() => setEnlarged(offer.url)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
            <img src={offer.url} alt="" className="h-9 w-14 border border-[var(--bureau-ambre-offre-image)] object-cover" />
          </button>
          <span className="min-w-0 flex-1">
            <b className="font-semibold">{t(offer.copied ? 'chatView.copiedTitle' : 'chatView.screenshotTitle')}</b>
            <span className="block text-[11px] text-[var(--bureau-encre-douce)]">{t(offer.copied ? 'chatView.copiedHint' : 'chatView.screenshotHint')}</span>
          </span>
          <Button variant="gel" size="xs" className="h-[22px] px-2 text-[11px]" onClick={takeOffer}>
            {t('chatView.screenshotAdd')}
          </Button>
          <button type="button" className="bureau-outil grid size-5 place-items-center" onClick={() => setOffer(null)} aria-label={t('common.close')}>
            ×
          </button>
        </div>
      )}
      <div className="mb-1 flex h-7 items-center gap-0.5">
        {extra}
        <button type="button" className="bureau-outil flex h-6 items-center gap-1.5 px-2 text-[12px]" title={t('chatView.attach')} onClick={() => picker.current?.click()}>
          <Og name="paper-clip" />
          {t('chatView.msnAttach')}
        </button>
        <span className="flex-1" />
        <span className="hidden text-[11px] text-[var(--bureau-encre-pale)] @[520px]:inline">{t('chatView.msnKeys')}</span>
      </div>
      <div
        className="flex items-stretch gap-2"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          addFiles(e.dataTransfer.files)
        }}
      >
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
        <div className="bureau-saisie flex min-w-0 flex-1 flex-col">
          {attached}
          {field}
        </div>
        {busy && !ready ? (
          <Button variant="gel" className="h-auto w-[88px] shrink-0 flex-col gap-0.5 text-[12px]" title={`${t('chatView.stop')} (Esc)`} onClick={onStop}>
            <Og name="cross" />
            {t('chatView.stop')}
          </Button>
        ) : (
          <Button variant="gel" className="h-auto w-[88px] shrink-0 flex-col gap-0.5 text-[12px] font-semibold" title={`${t('chatView.send')} (↵)`} disabled={!ready} onClick={go}>
            <Og name="mail-send" />
            {t('chatView.send')}
          </Button>
        )}
      </div>
    </div>
  )
}

/** What you sent, as you saw it (Theo, 2026-10-19: « l'image n'apparaît pas »): its thumbnails. */
function Thumbnails({ images }: { images: string[] }): React.JSX.Element | null {
  if (images.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {images.map((src, k) => (
        <img key={k} src={src} alt={t('chatView.images', { count: 1 })} className="max-h-40 max-w-[240px] border border-border object-contain" />
      ))}
    </div>
  )
}
