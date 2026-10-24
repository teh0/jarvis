import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents, langOfFile, useTokens } from '@/components/design/code'
import { FileMenu } from '@/components/design/openWith'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import {
  ArrowUp,
  ArrowDown,
  Play,
  Check,
  ArrowRight,
  ChevronRight,
  Copy,
  FileText,
  Paperclip,
  ImagePlus,
  SquareTerminal,
  X,
  Stop,
} from '@/components/design/icons'
import type { Ask } from '../../shared/entities'
import { chatOf, messagesOf, stepState, stepsOf, type Block, type ChatItem, type ChatState, type ToolCall } from '../../shared/chat'
import { useChat } from './useChat'
import { readReply, replyInOneLine } from '../../shared/reply'
import { formatDuration, formatTokens } from '../../shared/format'
import { useNow } from './useSessionThread'
import { errorLineOf, outcomeOf } from './LiveTrail'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import QuestionCard from './QuestionCard'
import { useFrameShade } from './Shade'
import { DiscussionUsage, useContextWindow } from './SessionUsage'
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
  onToTerminal,
  closed = '',
  footer,
  status,
  kept = [],
  onSend,
  scene = false,
  wide = false,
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
  /** move the session to the terminal; without it, the chat offers no way there */
  onToTerminal?: () => void
  /** the session to read when it is closed (a finished release): its conversation is still there */
  closed?: string
  /** in place of the composer, when the session can't be written to */
  footer?: React.ReactNode
  /** one line above the composer: where the session stands (asleep, say) */
  status?: React.ReactNode
  /** one line under the composer: what the session has spent (a discussion's tokens) */
  /** questions it asked without waiting (ask wait: false): cards at the end; the composer still talks to it */
  kept?: Ask[]
  /** where a message goes instead of the live chat: a session asleep is woken with it */
  onSend?: (text: string) => void
  /** the discussion as a scene (Scene, below): the words very large, the work in a panel on the right */
  scene?: boolean
  /** the whole width of its place (under a mission's dashboard), not a reading column */
  wide?: boolean
  /** a mission's: its agents shown elsewhere (« En direct »), each one a line here that opens it there */
  onShowAgent?: (callId: string) => void
}): React.JSX.Element {
  // A reading column alone on screen; the whole width under a mission's dashboard, as an IDE's terminal
  // (Theo, 2026-10-22: « on peut étendre la width de la discussion »).
  const column = wide ? 'max-w-none' : 'max-w-[760px]'
  const { s, known, loads } = useChat(chatKey, project, closed)
  // Its Claude session, for what it consumed under the box — every chat, not the discussion's alone
  // (Theo, 2026-10-19: « partout où il y en a »). None before the first message: asked again until there is.
  const [session, setSession] = useState('')
  // How full its context is, in the terrain's colour: past half, the cells warm (Shade's `strain`).
  const context = useContextWindow(session)
  useFrameShade({ activity: 0, busy: false, waiting: false, strain: context && context.windowSize > 0 ? (context.baseline + context.conversation) / context.windowSize : 0 })
  useEffect(() => {
    setSession('')
    let alive = true
    const read = (): void => void window.atelier.chat.session?.(chatKey, closed).then((x) => alive && setSession(x))
    read()
    const timer = setInterval(read, 5000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [chatKey, closed])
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
    if (onSend) return onSend(text)
    void window.atelier.chat.send(chatKey, text, images.map((i) => ({ mediaType: i.mediaType, data: i.data })))
  }
  const composer = (big: boolean): React.ReactNode => (
    <>
      {footer ?? (
      <>
        {away && (
          <div className="pointer-events-none relative z-30 flex justify-center">
            <button
              type="button"
              onClick={toEnd}
              title={t('chatView.toLast')}
              className={cn(
                'anim-arrive pointer-events-auto absolute -top-12 flex h-8 items-center gap-1.5 px-3.5',
                msn
                  ? 'rounded-[3px] border border-[#8fb3d9] bg-[linear-gradient(#ffffff,#dde9f6)] text-[12px] text-[var(--bureau-encre)] shadow-[0_3px_10px_rgb(30_70_130/0.3)] hover:border-[#6f9fd4]'
                  : 'rounded-none border border-white/[0.1] bg-[var(--surface-panneau)] text-note text-[var(--texte-lecture)] shadow-[0_6px_24px_rgba(0,0,0,0.4)] hover:border-white/[0.25] hover:text-foreground',
              )}
            >
              <ArrowDown className="size-3.5" />
              {t('chatView.toLast')}
            </button>
          </div>
        )}
        {/* In a mission each agent is one line of the conversation, already at work there: no strip as well. */}
        {!onShowAgent && <AgentStrip agents={[...s.agents.values()].filter((a) => a.call.status === 'running' || a.working === true)} ctx={ctx} big={big} column={column} />}
        {shownStatus && (
          <div className="px-6">
            <div className={cn('mx-auto w-full pb-2 text-ui text-muted-foreground', big ? 'max-w-[880px]' : column)}>{shownStatus}</div>
          </div>
        )}
        <Composer draftKey={`${chatKey}:${session}`} busy={s.busy} onSend={send} onStop={() => void window.atelier.chat.stop(chatKey)} onToTerminal={onToTerminal} asking={ask !== null} scene={big} column={column} extra={msn ? <MsnWizz chatKey={chatKey} /> : undefined} />
      </>
      )}
      {msn ? (
        // The window's status bar, as Messenger's: when it last spoke, and what the conversation consumed.
        <div className="bureau-statut flex h-[22px] shrink-0 items-center gap-3 px-3 text-[11px] text-[var(--bureau-encre-douce)]">
          {s.busy && !ask ? <MsnTyping since={busySince} /> : <span className="truncate">{lastSaid ? t('chatView.msnLast', { at: saidAt(lastSaid) }) : ''}</span>}
          <span className="flex-1" />
          {session && <DiscussionUsage session={session} plain />}
        </div>
      ) : (
        session && (
          <div className={'px-6'}>
            <div className={cn('mx-auto w-full', big ? 'max-w-[880px]' : column)}>
              <DiscussionUsage session={session} />
            </div>
          </div>
        )
      )}
    </>
  )

  const msn = useContext(MessengerStyle)
  // When it last spoke to you, for the window's status bar.
  const lastSaid = [...s.items].reverse().find((x): x is Extract<ChatItem, { kind: 'ai' }> => x.kind === 'ai' && !!x.at)?.at
  const links = useLinks(onOpenInside)
  const refs = useRefs(project)
  const aroundStatus = useContext(ComposerStatus)
  const shownStatus = status ?? aroundStatus
  const ctx: Ctx = { cwd, links, chatKey, project, openInside: onOpenInside, refs }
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

  // Nothing shown before its first reading, then it fades in whole: no empty thread replaced at a stroke.
  const shown = loads > 0
  if (scene)
    return (
      <AgentRegistry.Provider value={agents}>
      <div className={cn('h-full min-h-0 transition-opacity duration-300 ease-out', shown ? 'opacity-100' : 'opacity-0')}>
      <Scene
        s={s}
        known={known}
        ask={ask}
        folder={folder}
        ctx={ctx}
        busySince={busySince}
        scroll={{ ref: scroller, onScroll, onWheel }}
        kept={kept}
        composer={composer(true)}
      />
      </div>
      </AgentRegistry.Provider>
    )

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
        <div className={cn('mx-auto flex w-full flex-col gap-4 px-6 pt-6 pb-4', column)}>
          {s.items.length === 0 && !s.streaming && !ask &&
            (msn ? (
              // Messenger opened a conversation with a line of its own, grey, before anyone spoke.
              <p className="flex items-start gap-2 text-[12px] text-[var(--bureau-encre-pale)]">
                <Og name="information" size={14} className="mt-[1px] opacity-80" />
                {t('chatView.msnIntro')}
              </p>
            ) : (
              <p className="py-10 text-center text-ui text-muted-foreground">{t('chatView.empty')}</p>
            ))}
          {msn ? (
            // In a desktop window, one conversation for a mission and a discussion alike (Theo, 2026-10-24: « le chat
            // n'est pas le même entre une discussion et le chat d'une mission »): your words under « Tu dis : », each
            // word of Jarvis a message with what it did folded under it, a rule between two.
            // Each exchange apart — your words, then what Jarvis answered —, your words staying at the top while its
            // answer scrolls by, until your next ones take their place (Theo, 2026-10-24: « afficher le dernier message
            // du user en haut, sticky, dans le chat »).
            exchangesOf(messagesOf(stepsOf(s.items))).map((x, k) => (
              <section key={x.you?.id ?? `debut-${k}`} className={cn('flex min-w-0 flex-col gap-4', k > 0 && 'border-t border-[#dbe6f2] pt-4', x.you && '[&>*:nth-child(2)]:border-t-0 [&>*:nth-child(2)]:pt-0')}>
                {x.you && x.you.kind === 'item' && x.you.item.kind === 'you' && (
                  <div className={cn('sticky top-0 z-10 -mx-6 bg-[linear-gradient(#ffffff,#f4f8fc)] px-6 py-2 shadow-[0_1px_0_#dbe6f2,0_3px_6px_-3px_rgb(30_70_130/0.18)]', !known.has(x.you.id) && 'anim-arrive')}>
                    <MsnGroup who="you" at={x.you.item.at}>
                      <p
                        title={x.you.item.text}
                        className={cn('line-clamp-4 whitespace-pre-wrap text-[length:var(--texte-conversation)] leading-[1.6] text-[#0b3b8a]', x.you.item.pending && 'text-foreground/50 italic')}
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
            ))
          ) : onShowAgent ? (
            // A mission's conversation, as an exchange: your words, then Jarvis's turn — what it says, its agents
            // as lines, its questions —, its small steps left to the Flux (Theo, 2026-10-22: « une passe sérieuse
            // sur l'UX de la conversation »).
            turnsOf(s.items).map((turn) =>
              turn.you ? (
                <div key={turn.id} className={cn('mt-3 flex min-w-0 flex-col first:mt-0', !known.has(turn.id) && 'anim-arrive')}>
                  <Item item={turn.you} ctx={ctx} />
                </div>
              ) : (
                <Turn key={turn.id} items={turn.items} ctx={ctx} fresh={(id) => !known.has(id)} />
              ),
            )
          ) : (msn ? messagesOf(stepsOf(s.items)) : stepsOf(s.items)).map((b) =>
            b.kind === 'step' ? (
              <Step key={b.id} block={b} ctx={ctx} fresh={(id) => !known.has(id)} />
            ) : (
              <div key={b.id} className={cn('flex min-w-0 flex-col', !known.has(b.id) && 'anim-arrive')}>
                <Item item={b.item} ctx={ctx} />
              </div>
            ),
          )}
          {s.streaming && <Prose text={s.streaming} links={links} refs={refs} />}
          {ask && <QuestionCard key={ask.qid} ask={ask} folderId={folder} />}
          {kept.map((a) => (
            <QuestionCard key={a.qid} ask={a} folderId={folder} />
          ))}
          {s.busy && !ask && (msn ? <XpThinking /> : <Working since={busySince} />)}
        </div>
      </div>
      {composer(false)}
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
 * The conversation as Messenger drew it, in a desktop window (langage.md, « Le bureau »; Theo, 2026-10-23: « reprendre
 * les codes du tchat à la MSN, avec un bon équilibre de la lisibilité »): everything left-aligned, no bubbles — « Tu dis : »,
 * « Jarvis dit : » once per run of messages, the words on a reading measure; « Jarvis est en train d'écrire… »; the
 * toolbar over the box, its Wizz asking the brain where it stands.
 */
export const MessengerStyle = createContext(false)

/** One run of messages by one side, as Messenger grouped them: who speaks, once, then what they said. */
function MsnGroup({ who, at, children }: { who: 'you' | 'jarvis'; at?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="group/msn flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[12px] text-[var(--bureau-encre-pale)]">
        {who === 'jarvis' ? (
          <TitleMark />
        ) : (
          <span className="grid size-3.5 place-items-center rounded-[2px] bg-[linear-gradient(#7fb6f2,#2c6fc4)] text-[8px] font-bold text-white">✎</span>
        )}
        <span>
          <b className="font-semibold text-[#2a4a6e]">{who === 'jarvis' ? 'Jarvis' : t('chatView.msnYou')}</b> {who === 'jarvis' ? t('chatView.msnSays') : t('chatView.msnYouSay')}
        </span>
        {at && <span className="ml-auto opacity-0 transition-opacity group-hover/msn:opacity-100">{saidAt(at)}</span>}
      </span>
      <div className="flex min-w-0 max-w-[68ch] flex-col gap-2.5 pl-5">{children}</div>
    </div>
  )
}

/** What the screen around says over the box, when its conversation is built elsewhere (a ticket's « À toi »). */
export const ComposerStatus = createContext<React.ReactNode>(null)
/**
 * The session was cut (Jarvis restarted while it worked): not a banner (Theo, 2026-10-21: « représenter autrement
 * l'état coupé ») but the conversation itself — a line where it stopped, and the box where you write picks it up:
 * Enter empty resumes where it was, a message resumes with it.
 */
export const SessionCut = createContext<{
  resume: () => void
  /** a message written: resumes with it (a closed session has nothing to send it to otherwise) */
  send?: (text: string) => void
  /** its own words, a release's « session close » rather than a cut */
  line?: string
  placeholder?: string
} | null>(null)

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
 * A step (shared/chat.ts `stepsOf`): a dot in the margin — at work while one of its tools runs, at
 * rest once done — what Jarvis said, and the work it did for it set in under it. No line: the dot
 * and the indent say it (Theo, 2026-10-14, after Factory).
 */
/** Send (or stop): a 40 px square, Jarvis's shape — its metal rim removed (Theo, 2026-10-19, Jarvis at 42 GB). */
const SEND_BUTTON =
  'flex size-10 cursor-pointer items-center justify-center rounded-[2px] border border-border bg-white p-0 text-[#121212] disabled:cursor-not-allowed dark:bg-[#1d1d1d] dark:text-[#f8f8f8]'

/** A conversation as turns: each of your messages, and between them, everything Jarvis did and said. */
function turnsOf(items: readonly ChatItem[]): { id: string; you?: ChatItem; items: ChatItem[] }[] {
  const out: { id: string; you?: ChatItem; items: ChatItem[] }[] = []
  for (const item of items) {
    if (item.kind === 'you') out.push({ id: item.id, you: item, items: [] })
    else if (out.length && !out.at(-1)!.you) out.at(-1)!.items.push(item)
    else out.push({ id: item.id, items: [item] })
  }
  return out
}

/**
 * One turn of Jarvis in a mission's conversation: one state at its side (at work, waiting on you, done), then
 * what it said, its agents and its questions, evenly spaced; its reading, thinking and small commands left out —
 * they are the Flux's.
 */
function Turn({ items, ctx, fresh, msn = false }: { items: ChatItem[]; ctx: Ctx; fresh: (id: string) => boolean; /** Messenger's: each message apart, its events set in under it */ msn?: boolean }): React.JSX.Element | null {
  const shown = items.filter((x) => x.kind !== 'tools' && x.kind !== 'thinking')
  if (shown.length === 0) return null
  return (
    // No mark of its own (Theo, 2026-10-22: « trop de duplication d'affichage », « pareil pour l'icône d'activité »):
    // an agent at work says so on its line, a question waiting on its card, my own work under the conversation.
    <div className={cn('relative mt-3 flex min-w-0 flex-col first:mt-0', msn ? 'gap-5' : 'gap-3')}>
      {shown.map((x) => (
        <div key={x.id} className={cn('flex min-w-0 flex-col', msn && x.kind !== 'ai' && 'max-w-[68ch] pl-5', fresh(x.id) && 'anim-arrive')}>
          <Item item={x} ctx={ctx} />
        </div>
      ))}
    </div>
  )
}

function Step({ block, ctx, fresh }: { block: Extract<Block, { kind: 'step' }>; ctx: Ctx; fresh: (id: string) => boolean }): React.JSX.Element {
  const state = stepState(block)
  // In a desktop window, a message reads as one block (Theo, 2026-10-24: « j'ai encore beaucoup de mal à comprendre la
  // séparation des messages dans le chat »): a rule above it, and once it's done, its commands fold too into the one
  // line under its words — they were set in at the same height as the next message, and read as its.
  const msn = useContext(MessengerStyle)
  const foldable: ChatItem['kind'][] = msn ? ['thinking', 'tools'] : FOLDABLE
  // Once the step stops working, what it did folds into one line: what's left is what it said and
  // what it asks (Theo, 2026-10-14). While it works, every line shows.
  // What it changed and ran stays in sight once it's done (Theo, 2026-10-20: « rendre plus clair la fenêtre
  // de conversation directement »): only its thinking folds, and what it merely read groups itself.
  const folded = block.work.filter((w) => foldable.includes(w.kind))
  const fold = state !== 'active' && (msn ? folded.some((w) => w.kind === 'tools') : folded.length >= 2)
  return (
    <div className={cn('relative min-w-0 pl-5', msn && block.text && 'border-t border-[#dbe6f2] pt-4 first:border-t-0 first:pt-0', fresh(block.id) && 'anim-arrive')}>
      {/* Centred on its first line: a message's, or a tool line's. */}
      {/* Its state in cells, as everywhere: the glider while it works, no glow (2026-10-16). */}
      <StateIcon state={state} size={11} className={cn('absolute left-0', block.text ? (msn ? 'top-[22px] [:first-child>&]:top-[6px]' : 'top-[6px]') : 'top-[-2px]')} />
      {block.text && <Said text={block.text.text} at={block.text.at} links={ctx.links} refs={ctx.refs} />}
      {/* Its work, set in under what it said: it belongs to it. */}
      <div className={cn('flex min-w-0 flex-col gap-2', block.text && 'pl-5', block.text && msn && block.work.length > 0 && 'mt-2')}>
        {fold && <WorkFold items={folded} ctx={ctx} />}
        {block.work
          .filter((w) => !fold || !foldable.includes(w.kind))
          .map((w) => (
            <div key={w.id} className={cn('flex min-w-0 flex-col', fresh(w.id) && 'anim-arrive')}>
              <Item item={w} ctx={ctx} />
            </div>
          ))}
      </div>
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
  // In a desktop window, each message of mine its own block, as Messenger wrote messages said apart (Theo, 2026-10-24:
  // « rendre plus clair pour dissocier les messages dans le chat »): who and when on top, a blue rule down its side.
  if (useContext(MessengerStyle))
    return (
      <div className="group/msg flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-1.5 text-[12px] text-[var(--bureau-encre-pale)]">
          <TitleMark />
          <span>
            <b className="font-semibold text-[#2a4a6e]">Jarvis</b> {t('chatView.msnSaysBare')}
            {at && <span> ({saidAt(at)})</span>} :
          </span>
          <span className="ml-auto opacity-0 transition-opacity group-hover/msg:opacity-100">
            <MessageActions text={text} at={undefined} />
          </span>
        </span>
        <div className="max-w-[68ch] border-l-2 border-[#bcd4ee] pl-3">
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

/** A line you open: its icon, its words, a chevron. */
const FOLDABLE: ChatItem['kind'][] = ['thinking']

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
    <CollapsibleTrigger className="group/fold flex h-6 w-full min-w-0 items-center gap-1.5 rounded-[2px] px-0.5 text-left text-[12.5px] text-[var(--bureau-encre-douce)] hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-encre)]">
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
          <span className="text-[#2e8a1f]">+{plus}</span> {minus > 0 && <span className="text-[#c4381f]">−{minus}</span>}
        </span>
        <span className="min-w-0 flex-1 truncate text-[11.5px] text-[var(--bureau-encre-pale)]" title={file}>{where}</span>
      </div>
      {shown.length > 0 && (
        <div className="ml-[24px] overflow-x-auto rounded-[3px] border border-[#d6e5f5] bg-[#fbfdff] py-1 font-mono text-[12px] leading-5 shadow-[inset_0_1px_2px_rgb(30_70_130/0.06)]">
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
      <CollapsibleTrigger className="group/fold flex h-6 w-full min-w-0 items-center gap-1.5 rounded-[2px] px-0.5 text-left text-[12.5px] hover:bg-[var(--bureau-survol)]">
        <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
        {o.tone === 'running' ? <StateIcon state="active" size={14} /> : <Og name="terminal" size={14} />}
        <span className="min-w-0 flex-1 truncate text-[var(--bureau-encre)]">{s(call.input.description) || s(call.input.command)}</span>
        <span className={cn('flex shrink-0 items-center gap-1 text-[12px]', o.tone === 'ko' ? 'text-[var(--bureau-danger)]' : o.tone === 'ok' ? 'text-[#2e8a1f]' : 'text-[var(--bureau-encre-pale)]')}>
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
  const block = cn('max-h-[260px] overflow-auto whitespace-pre-wrap break-all rounded-[3px] px-2.5 py-2 font-mono text-[11.5px]', call.name === 'Bash' ? 'bureau-console' : 'border border-[#d6e5f5] bg-[#fbfdff]')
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
          <StateIcon state={state} size={10} className="absolute -right-1 -bottom-1 rounded-full bg-white" />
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
    <div ref={box} className={cn('bureau-invite scroll-mt-16 transition-[border-color,box-shadow] duration-500', running && 'bureau-invite-actif', lit && 'shadow-[0_0_0_3px_rgb(61_132_232/0.3)]')}>
      <button type="button" onClick={() => setChosen(!open)} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left">
        <span className="relative shrink-0">
          <Og name="user" size={20} />
          <StateIcon state={running ? 'active' : c.status === 'error' ? 'error' : 'done'} size={10} className="absolute -right-1 -bottom-1 rounded-full bg-white" />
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
        <div className="flex flex-col gap-2.5 border-t border-[#d6e5f5] px-3.5 py-3">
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
            <div className="flex flex-col gap-1 border-t border-[#d6e5f5] pt-2.5">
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
function AgentStrip({ agents, ctx, big, column }: { agents: Extract<ChatItem, { kind: 'agent' }>[]; ctx: Ctx; big: boolean; column: string }): React.JSX.Element | null {
  const [open, setOpen] = useState<string | null>(null)
  if (agents.length === 0) return null
  return (
    <div className="px-6">
      <div className={cn('bureau-invite bureau-invite-actif mx-auto mb-2 flex w-full flex-col', big ? 'max-w-[880px]' : column)}>
        {open && agents.some((a) => a.id === open) && (
          <div className="max-h-[38vh] overflow-y-auto border-b border-[#cfe8c4] px-3.5 py-3">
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
        <div key={k} className={cn('flex items-start gap-2 px-3 py-2', k > 0 && 'border-t border-[#efe6cc]')}>
          <Og name="balloon" size={14} className="mt-[2px] opacity-70" />
          <span className="min-w-0">
            {q.header && <span className="mr-1.5 text-[var(--bureau-encre-pale)]">{q.header} ·</span>}
            <span className="text-[var(--bureau-encre)]">{q.question}</span>
          </span>
        </div>
      ))}
      <div className="flex items-start gap-2 border-t border-[#efe6cc] bg-[#fbf8ef] px-3 py-1.5 text-[12px]">
        <Og name={reply ? 'tick' : 'clock-history'} size={14} className="mt-[1px]" />
        <span className={cn('min-w-0 whitespace-pre-wrap', reply ? 'text-[var(--bureau-encre)]' : 'text-[var(--bureau-encre-douce)] italic')}>
          {reply ? t('chatView.msnAnswered', { reply }) : t('chatView.msnUnanswered')}
        </span>
      </div>
    </div>
  )
}

/**
 * A question I asked and what you answered, together in one quiet block (Theo, 2026-10-21: « l'affichage des
 * réponses quand Jarvis pose une question est assez illisible »): who asked and on what, each question in
 * reading text, your answer under it, marked as yours. The reply is the one Jarvis writes back (« … Réponse :
 * … », QuestionCard), read in order: one answer per question.
 */
function AnsweredQuestion({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element {
  const answers = item.call.result ? readReply(item.call.result) : []
  return (
    <div className={cn(cardClass, 'flex min-w-0 flex-col gap-3', 'px-4 py-3.5')}>
      <span className="flex items-center gap-2 text-note text-muted-foreground">
        <StateIcon state={answers.length ? 'done' : 'waitingOnYou'} size={10} />
        {t('chatView.asked')}
        {item.questions[0]?.header && <span>· {item.questions[0].header}</span>}
      </span>
      {item.questions.map((q, k) => (
        <div key={k} className="flex flex-col gap-1.5">
          {k > 0 && q.header && <span className="text-note text-muted-foreground">{q.header}</span>}
          <p className={cn('leading-[1.6] text-[var(--texte-lecture)]', 'text-[length:var(--texte-conversation)]')}>{q.question}</p>
          {answers[k] !== undefined && (
            <p className={cn('flex items-baseline gap-2 leading-[1.6]', 'text-[length:var(--texte-conversation)]')}>
              <span className="shrink-0 text-note text-muted-foreground">{t('chatView.youAnswered')}</span>
              <span className="min-w-0 font-medium text-[var(--texte-fort)]">{answers[k]}</span>
            </p>
          )}
        </div>
      ))}
      {/* Answered in your own words, not question by question. */}
      {item.call.result && answers.length === 0 && (
        <p className="flex items-baseline gap-2 text-[length:var(--texte-conversation)] leading-[1.6]">
          <span className="shrink-0 text-note text-muted-foreground">{t('chatView.youAnswered')}</span>
          <span className="min-w-0 whitespace-pre-wrap text-[var(--texte-fort)]">{item.call.result.trim()}</span>
        </p>
      )}
    </div>
  )
}


/** Its list of tasks, as a small window of its own: each line its icon — done, under way, to do —, a bar of how far. */
function Todos({ item }: { item: Extract<ChatItem, { kind: 'todos' }> }): React.JSX.Element {
  const done = item.todos.filter((x) => x.status === 'completed').length
  return (
    <div className="max-w-[560px] overflow-hidden rounded-[4px] border border-[#c3d8ee] bg-white shadow-[0_1px_2px_rgb(30_70_130/0.1)]">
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

/** « Jarvis est en train d'écrire… », in the window's status bar as Messenger's, while it works: a pencil, how long. */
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
    <div className="anim-apparait fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/75 p-8" onClick={onClose}>
      <img src={url} alt="" className="max-h-full max-w-full rounded-md ring-1 ring-white/25" />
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
  onToTerminal,
  scene = false,
  asking = false,
  column = 'max-w-[760px]',
  extra,
}: {
  /** Messenger's box: buttons of its own on its toolbar (the Wizz) */
  extra?: React.ReactNode
  /** the conversation's column width (ChatThread) */
  column?: string
  /** the conversation the draft belongs to: its key and its Claude session (empty before the first message) */
  draftKey: string
  busy: boolean
  onSend: (text: string, images: Pasted[]) => void
  onStop: () => void
  onToTerminal?: () => void
  /** the discussion's scene: a line to write on rather than a box */
  scene?: boolean
  /** a question waits: what you write answers it */
  asking?: boolean
}): React.JSX.Element {
  const cut = useContext(SessionCut)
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
    // Cut, and nothing written: it picks up where it was.
    if (!ready && cut) return cut.resume()
    if (!ready) return
    if (cut?.send) {
      cut.send(text.trim())
      setText('')
      return
    }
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

  const msn = useContext(MessengerStyle)
  // What's joined, on one row: the files as labels, the images as thumbnails; and the field itself — the same in every box.
  const attached = (
    (images.length > 0 || files.length > 0) && (
  <div className={cn('flex flex-wrap items-center gap-2', scene ? 'pb-3' : 'px-3 pt-3')}>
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
            placeholder={asking ? t('chatView.placeholderAsk') : cut ? (cut.placeholder ?? t('chatView.placeholderCut')) : busy ? t('chatView.placeholderBusy') : t('chatView.placeholder')}
            className={cn('block max-h-[240px]', scene ? cn('w-full leading-relaxed placeholder:text-muted-foreground/60', 'min-h-[44px] text-[length:var(--texte-conversation)]') : msn ? 'min-h-[60px] px-2.5 py-2 text-[length:var(--texte-conversation)] leading-[1.5]' : 'px-3.5 pt-3 pb-1 text-lecture')}
          />
  )
  // In a desktop window, Messenger's typing area (2009): its toolbar over the box, the box, a big « Envoyer » beside it.
  if (msn)
    return (
      <div className="bureau-zone-saisie shrink-0 px-3 pt-1 pb-2.5">
        {enlarged && <Lightbox url={enlarged} onClose={() => setEnlarged(null)} />}
        {offer && (
          <div className="anim-apparait mb-1.5 flex items-center gap-2 rounded-[3px] border border-[#e6c34a] bg-[linear-gradient(#fffbe6,#fff1b8)] px-2 py-1.5 text-[12px]">
            <button type="button" onClick={() => setEnlarged(offer.url)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
              <img src={offer.url} alt="" className="h-9 w-14 border border-[#c9b25a] object-cover" />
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
          {onToTerminal && (
            <button type="button" className="bureau-outil flex h-6 items-center gap-1.5 px-2 text-[12px]" onClick={onToTerminal}>
              <Og name="terminal" />
              {t('chatView.toTerminal')}
            </button>
          )}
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
  return (
    <div className={cn('shrink-0', 'px-6 pb-4')}>
      {enlarged && <Lightbox url={enlarged} onClose={() => setEnlarged(null)} />}
      {offer && (
        <div className={cn('anim-apparait mx-auto mb-2 flex w-full items-center gap-3 rounded-lg border bg-surface-elevee px-2 py-2 shadow-sm', column)}>
          <button type="button" onClick={() => setEnlarged(offer.url)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
            <img src={offer.url} alt="" className="h-12 w-20 rounded-none border object-cover" />
          </button>
          <span className="min-w-0 flex-1 text-ui">
            <span className="font-medium">{t(offer.copied ? 'chatView.copiedTitle' : 'chatView.screenshotTitle')}</span>
            <span className="block text-note text-muted-foreground">{t(offer.copied ? 'chatView.copiedHint' : 'chatView.screenshotHint')}</span>
          </span>
          <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={takeOffer}>
            <ImagePlus className="size-3.5" />
            {t('chatView.screenshotAdd')}
          </Button>
          <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={() => setOffer(null)} aria-label={t('common.close')}>
            <X className="size-3.5" />
          </Button>
        </div>
      )}
      {/* In the scene, no box (Theo, 2026-10-16: « le bloc pour écrire un message à l'IA » wasn't of
          Jarvis's world): a line to write on, as large as your messages; a cell for a caret, breathing
          while Jarvis works; words rather than icons to send or stop. Elsewhere, the box. */}
      <div
        className={cn(
          'mx-auto w-full',
          scene
            ? cn('max-w-[880px] border border-white/[0.12] bg-white/[0.035] backdrop-blur-md transition-colors focus-within:border-white/[0.28] dark:bg-white/[0.035]', 'rounded-lg px-4 pt-3 pb-2.5')
            : cn(column, 'rounded-xl border bg-surface-elevee shadow-sm focus-within:border-foreground/30'),
        )}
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
        {attached}
        <div>
          {field}
        </div>
        {scene ? (
          // Under the words: the keys on the left, small; send (or stop) on the right, a real button.
          <div className="mt-1.5 flex items-center gap-3">
            <Button variant="ghost" size="icon-sm" className="-ml-1.5 size-7 text-muted-foreground" title={t('chatView.attach')} aria-label={t('chatView.attach')} onClick={() => picker.current?.click()}>
              <Paperclip className="size-3.5" />
            </Button>
            {<span className="font-display text-micro tracking-tight text-muted-foreground/70">{t('chatView.keys')}</span>}
            <span className="flex-1" />
            {cut && !ready ? (
              <button type="button" onClick={go} className="flex h-8 items-center gap-1.5 bg-foreground px-3 text-ui font-medium text-background hover:opacity-90">
                <Play className="size-3" />
                {t('ticketStory.v2.resume')}
                <span className="font-mono text-micro opacity-60">↵</span>
              </button>
            ) : busy && !ready ? (
              <button type="button" className={cn(SEND_BUTTON)} title={`${t('chatView.stop')} (Esc)`} onClick={onStop}>
                <Stop className="size-3" />
              </button>
            ) : (
              <button type="button" className={cn(SEND_BUTTON, 'disabled:opacity-60')} title={`${t('chatView.send')} (↵)`} disabled={!ready} onClick={go}>
                <ArrowUp className="size-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1 px-2 pb-2">
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" title={t('chatView.attach')} aria-label={t('chatView.attach')} onClick={() => picker.current?.click()}>
              <Paperclip className="size-3.5" />
            </Button>
            {onToTerminal && (
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-note text-muted-foreground" onClick={onToTerminal}>
                <SquareTerminal className="size-3.5" />
                {t('chatView.toTerminal')}
              </Button>
            )}
            <span className="flex-1" />
            {busy && !ready ? (
              <Button size="icon" variant="outline" className="size-7" title={`${t('chatView.stop')} (Esc)`} onClick={onStop}>
                <Stop className="size-3" />
              </Button>
            ) : (
              <Button size="icon" className="size-7" title={`${t('chatView.send')} (↵)`} disabled={!ready} onClick={go}>
                <ArrowUp className="size-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── The scene ──────────────────────────────────────────────────────────────

/**
 * A discussion as a scene (Theo, 2026-10-16: « le chat qui s'affiche en très gros comme si on avait
 * une discussion »), on black (« un fond noir avec du texte qui défile et une forme organique en fond,
 * dans la pénombre »), on white in the light theme: behind, a shape in the half-dark that stirs while Jarvis
 * works (Shade.tsx); the words scroll up and fade into the dark at the top. In front, what is said:
 * Jarvis's words in this turn large, word by word as they come — a fade and a slight rise, their size
 * never changing; yours smaller, on the right; what was said before, just the same — a message never
 * changes once said. What Jarvis does
 * folds into one line under what it said, opened in place (a panel for it was tried: removed). When
 * Jarvis asks you something, the words slide left and a window opens on the right to answer in — the
 * one moment you act (Theo, 2026-10-16) —; answered, it closes and the words come back to the centre.
 */
function Scene({
  s,
  known,
  ask,
  folder,
  ctx,
  busySince,
  scroll,
  composer,
  kept,
}: {
  s: ChatState
  known: Set<string>
  ask: Ask | null
  folder: string
  ctx: Ctx
  busySince: number | null
  scroll: { ref: React.RefObject<HTMLDivElement | null>; onScroll: (e: React.UIEvent<HTMLDivElement>) => void; onWheel: (e: React.WheelEvent) => void }
  composer: React.ReactNode
  kept: Ask[]
}): React.JSX.Element {
  // The frame draws the terrain, behind the whole screen and the tool area: the scene feeds it.
  const cut = useContext(SessionCut)
  // 15 px, not 16 (Theo, 2026-10-21: « les textes sont trop gros »): with air between the lines and a short measure,
  // a reading text's size.
  const size = 15
  useFrameShade({ activity: s.calls.size + s.items.length, busy: s.busy, waiting: ask !== null })
  // The turn being lived: from your last message on. Before it, what was said.
  const lastYou = s.items.map((x) => x.kind).lastIndexOf('you')
  const before = lastYou > 0 ? s.items.slice(0, lastYou) : []
  const you = lastYou >= 0 ? (s.items[lastYou] as Extract<ChatItem, { kind: 'you' }>) : null
  // Your last message, kept in sight at the top once the feed has scrolled past it (Theo, 2026-10-20: « fixe en
  // haut l'aperçu de mon dernier message quand il n'est plus visible »): what I'm answering stays in mind.
  const youRef = useRef<HTMLDivElement>(null)
  const [youAbove, setYouAbove] = useState(false)
  useEffect(() => {
    const el = youRef.current
    const root = scroll.ref.current
    if (!el || !root) return setYouAbove(false)
    const seen = new IntersectionObserver(([e]) => setYouAbove(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)), { root })
    seen.observe(el)
    return () => seen.disconnect()
  }, [you?.id])
  const turn = s.items.slice(lastYou + 1)
  // The question stays in its window while the window closes.

  // Jarvis's messages in this turn, by rank: the one being written and the message it becomes share
  // the rank, so the same words stay on screen. Written before your eyes, a message keeps arriving
  // word by word to its end — even once it has landed; one that lands whole comes word after word.
  const rankOf = new Map(turn.filter((x) => x.kind === 'ai').map((x, k) => [x.id, k]))
  const keyOf = (rank: number): string => `said:${you?.id ?? ''}:${rank}`
  const streamed = useRef(new Set<string>())
  const writing = s.streaming ? keyOf(rankOf.size) : null
  if (writing) streamed.current.add(writing)
  // One column (Theo, 2026-10-17): Jarvis's words on its whole width after their mark, yours in their
  // block at its right.
  // Each of Jarvis's messages starts with a small square in the margin: a mark to find where one
  // begins (Theo, 2026-10-17: « des points de repère »).
  const mark = <span aria-hidden className={cn('absolute size-[6px] bg-foreground/55', 'top-[9px] -left-5')} />
  // Each of my messages can be copied, on hover, under it (Theo, 2026-10-21: « copier le message de l'IA »).
  const big = (text: string, key: string, fresh: boolean, at?: string): React.JSX.Element => (
    <div key={key} className="group/msg relative min-w-0">
      {mark}
      <Words text={text} size={size} reveal={streamed.current.has(key) ? 'stream' : fresh ? 'stagger' : 'none'} ctx={ctx} />
      <MessageActions text={text} at={at} />
    </div>
  )
  const said = (item: Extract<ChatItem, { kind: 'ai' }>, size: number): React.JSX.Element => {
    const rank = rankOf.get(item.id)
    return rank === undefined ? (
      <div key={item.id} className="group/msg relative min-w-0">
        {mark}
        <Words text={item.text} size={size} reveal="none" ctx={ctx} />
        <MessageActions text={item.text} at={item.at} />
      </div>
    ) : (
      big(item.text, keyOf(rank), !known.has(item.id), item.at)
    )
  }
  // A step's work under what it said: its tools and agents in one line opened in place, the rest as is.
  const work = (b: Extract<Block, { kind: 'step' }>): React.JSX.Element[] => {
    const folded = b.work.filter((w) => FOLDABLE.includes(w.kind))
    return [
      ...(folded.length > 0 ? [<WorkFold key={`work:${b.id}`} items={folded} ctx={ctx} />] : []),
      ...b.work
        .filter((w) => !FOLDABLE.includes(w.kind))
        .flatMap((w) => (w.kind === 'question' ? asked(w) : [<Item key={w.id} item={w} ctx={ctx} />])),
    ]
  }
  // A question answered: an exchange like the others — Jarvis's question on the left, your answer on
  // the right — rather than a framed card. While it waits, it's at the end of the conversation.
  const asked = (w: Extract<ChatItem, { kind: 'question' }>): React.JSX.Element[] =>
    w.call.status === 'running'
      ? []
      : [
          <AnsweredQuestion key={w.id} item={w} />,
        ]
  const blocks = (items: ChatItem[], size: number): React.JSX.Element[] =>
    stepsOf(items).flatMap((b) =>
      b.kind === 'step'
        ? // A step holds together — what I said, then what I did, close under it —; the air goes between steps
          // (Theo, 2026-10-20: « aère un peu les messages »). One with nothing to show takes no room: an empty
          // child would double the air.
          ((w) =>
            !b.text && w.length === 0
              ? []
              : [
                  <div key={`step:${b.id}`} className="flex min-w-0 flex-col gap-3">
                    {b.text && said(b.text, size)}
                    {w.length > 0 && <div className="flex min-w-0 flex-col gap-2">{w}</div>}
                  </div>,
                ])(work(b))
        : b.item.kind === 'you'
          ? [<You key={b.id} text={b.item.text} at={b.item.at} images={b.item.images} pending={b.item.pending} onInterrupt={() => void window.atelier.chat.stop(ctx.chatKey)} />]
          : b.item.kind === 'ai'
            ? [said(b.item, size)]
            : b.item.kind === 'question'
              ? asked(b.item)
              : [<Item key={b.id} item={b.item} ctx={ctx} />],
    )

  return (
    <div className="relative flex h-full min-h-0 overflow-hidden text-foreground">
      {/* Behind the words the terrain is a quarter of itself: it lives on their two sides. */}
      <div
        aria-hidden
        className={cn('pointer-events-none absolute inset-y-0 left-1/2 w-full max-w-[1040px] -translate-x-1/2 bg-white/75 dark:bg-[color-mix(in_oklab,var(--surface-scene)_75%,transparent)]')}
        style={{ maskImage: 'linear-gradient(to right, transparent, black 18%, black 82%, transparent)' }}
      />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* No fade at the top any more (Theo, 2026-10-16): the words scroll up plainly. */}
        <div ref={scroll.ref} onScroll={scroll.onScroll} onWheel={scroll.onWheel} className="@container/feed min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
          {you && youAbove && (
            // Pinned to the top of the conversation, part of its frame — not a bubble that reads as one more message
            // (Theo, 2026-10-21: « on a l'impression que c'est un message dans le feed »): the whole width, the panel's
            // ground, a line and a fade under it; what you asked, and ↑ back to it.
            <div className="sticky top-0 z-20 h-0">
              <button
                type="button"
                onClick={() => youRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
                title={t('chatView.toYourMessage')}
                className="anim-arrive group/pin relative flex h-10 w-full items-center gap-3 border-b border-white/[0.06] bg-[var(--surface-panneau)] px-5 text-left after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-gradient-to-b after:from-[var(--surface-panneau)] after:to-transparent"
              >
                <span className="shrink-0 text-note text-muted-foreground">{t('chatView.youAsked')}</span>
                <span className="min-w-0 flex-1 truncate text-ui text-[var(--texte-lecture)]">{you.text || t('chatView.anImage')}</span>
                <ArrowUp className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover/pin:text-foreground" />
              </button>
            </div>
          )}
          <div
            className={cn(
              'mx-auto flex min-h-full w-full max-w-[880px] flex-col',
              'gap-10 px-10 pb-8',
              s.items.length === 0 && !s.streaming ? 'justify-center' : 'justify-end pt-[30vh]',
            )}
          >
            {/* Empty: Jarvis speaks first, to you, in the middle of the page (Theo: « c'est Jarvis qui
                s'adresse au user, pas une consigne »). */}
            {s.items.length === 0 && !s.streaming && (
              <p className="font-display text-[26px] leading-tight tracking-tight text-muted-foreground">
                {t('chatView.scene.greeting', { project: ctx.project.split('/').filter(Boolean).pop() ?? '' })}
              </p>
            )}
            {/* What was said before keeps its look: a message never changes once said (Theo); only the
                fade into the dark at the top gives depth. */}
            {blocks(before, size)}
            {you && (
              <div ref={youRef} className="flex min-w-0 flex-col items-end">
                <You key={you.id} text={you.text} at={you.at} images={you.images} pending={you.pending} onInterrupt={() => void window.atelier.chat.stop(ctx.chatKey)} fresh={!known.has(you.id)} />
              </div>
            )}
            {[...blocks(turn, size), ...(writing ? [big(s.streaming, writing, true)] : [])]}
            {cut && (
              <div className="flex items-center gap-3 py-1 text-note text-muted-foreground">
                <span className="h-px flex-1 bg-white/[0.08]" />
                <span className="flex items-center gap-2">
                  <StateIcon state="stopped" size={9} />
                  {cut.line ?? t('chatView.cut')}
                </span>
                <span className="h-px flex-1 bg-white/[0.08]" />
              </div>
            )}
            {/* A question that waits, right in the conversation, as in the setup (Theo, 2026-10-17:
                « uniformiser les demandes dans le chat plutôt que d'ouvrir une section à droite »). */}
            {[...(ask ? [ask] : []), ...kept].map((a) => (
              // Framed and lit in the colour of what waits on you: it stands apart from what was said.
              <div key={a.qid} className="anim-arrive mt-2 flex flex-col gap-4 border border-etat-attention/30 bg-etat-attention-fond/40 px-5 py-4">
                {/* I ask it myself (Theo, 2026-10-20: « qu'on ait l'impression que Jarvis nous pose des questions »): my
                    words on its first line, its subject beside them. */}
                <QuestionCard ask={a} folderId={folder} bare ownElsewhere voice={t('chatView.scene.asks')} />
              </div>
            ))}
            {s.busy && !ask && !s.streaming && <Working since={busySince} />}
          </div>
        </div>
        <div className="relative">{composer}</div>
      </div>
    </div>
  )
}

/**
 * Your words in the scene: a square block of glass at the right of the same column (Theo, 2026-10-17,
 * after ChatGPT: « un décalage interne entre mon message et le sien, mais toujours sur la même
 * colonne ») — told apart from Jarvis's, which take the whole width, at a glance; no rounded bubble.
 */
function You({
  text,
  at,
  images = [],
  fresh = false,
  pending = false,
  onInterrupt,
}: {
  text: string
  /** when it was said (ISO) */
  at?: string
  images?: string[]
  fresh?: boolean
  /** sent while Jarvis works: not read yet */
  pending?: boolean
  onInterrupt?: () => void
}): React.JSX.Element {
  return (
    <div className="group/msg flex max-w-[80%] flex-col items-end gap-1 self-end">
      <div
        className={cn(
          // Your words as readable as mine (Theo, 2026-10-21): the same size and air; on its lighter ground the
          // brighter text, so it keeps its contrast; a reading measure.
          'flex max-w-[60ch] flex-col gap-2 border border-white/[0.06] bg-white/[0.07] whitespace-pre-wrap leading-[1.6] text-[var(--texte-fort)]',
          'px-4 py-3 text-[length:var(--texte-conversation)]',
          fresh && 'anim-arrive',
          pending && 'border border-dashed border-border bg-transparent text-foreground/60',
        )}
      >
        <Thumbnails images={images} />
        {text && <p>{text}</p>}
      </div>
      {!pending && text && <MessageActions text={text} at={at} end />}
      {/* The truth about it (Theo, 2026-10-19: « il ne semble pas être lu »): it waits, and how to say it now. */}
      {pending && (
        <span className="flex items-center gap-2 text-note text-muted-foreground">
          {t('chatView.pending')}
          {onInterrupt && (
            <button type="button" onClick={onInterrupt} className="text-foreground/80 underline-offset-2 hover:text-foreground hover:underline">
              {t('chatView.interruptToSay')}
            </button>
          )}
        </span>
      )}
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

/** A hast node, loosely: what the words plugin walks. */
type Hast = { type: string; tagName?: string; value?: string; children?: Hast[]; properties?: Record<string, unknown> }

/**
 * When each word of a text being written starts to appear, kept from its first render on: a chunk
 * streamed at once still arrives word by word, each one after the last, and a word already waiting
 * never has its turn moved by the next chunk. The text comes in uneven bursts: like a video player,
 * the words start a quarter second late, then flow at the pace the text actually arrives — a little
 * faster when they fall behind, slower when they catch up — so the flow doesn't stop and start.
 */
type Plan = { delays: number[]; last: number; first: number }

/** The buffer before the first word, and the pace's bounds, in ms per word. */
const LEAD_MS = 250
const PACE = { fastest: 10, slowest: 70 }
/**
 * The most the words may lag behind the text that came: a long message that lands at once arrives in under a
 * second, never seconds of blank where only its code shows (Theo, 2026-10-21: « tu attends que le texte soit chargé »).
 */
const MAX_BEHIND_MS = 700

/**
 * Each word in its own span, numbered (`--i`), with its delay from the plan (`--d`, in ms): they can
 * then arrive one after another. Code is left whole.
 */
const wordsPlugin = ({ plan }: { plan?: Plan } = {}) => (tree: Hast) => {
  const now = performance.now()
  let i = 0
  // How many words came in, and since when: the pace they arrive at.
  let total = 0
  const count = (node: Hast): void => {
    if (node.type === 'text') total += ((node.value ?? '').match(/\S+/g) ?? []).length
    if (node.tagName !== 'pre' && node.tagName !== 'code') node.children?.forEach(count)
  }
  if (plan) {
    count(tree)
    if (!plan.first) plan.first = now
  }
  const shown = plan?.delays.length ?? 0
  // Too early to tell (the first third of a second): a calm 30 ms per word.
  const arriving = plan && total > 1 && now - plan.first > 300 ? (now - plan.first) / total : 30
  // Behind by many words: a little faster, to stay a quarter second behind the text.
  const behind = Math.max(0, plan ? plan.last - now : 0)
  const pace = Math.min(PACE.slowest, Math.max(PACE.fastest, arriving * (behind > 2 * LEAD_MS ? 0.6 : 1)))
  const delayOf = (k: number): number => {
    if (!plan) return 0
    if (plan.delays[k] === undefined) {
      const start = Math.min(Math.max(now + (shown === 0 && k === 0 ? LEAD_MS : 0), plan.last + pace), now + MAX_BEHIND_MS)
      plan.delays[k] = start - now
      plan.last = start
    }
    return plan.delays[k]
  }
  const walk = (node: Hast): void => {
    if (!node.children || node.tagName === 'pre' || node.tagName === 'code') return
    node.children = node.children.flatMap((child): Hast[] => {
      // Code in a sentence arrives with its words, as one of them — not before them, alone on a blank line.
      if (child.type === 'element' && child.tagName === 'code') {
        const classes = ([] as string[]).concat((child.properties?.className as string[] | undefined) ?? [])
        child.properties = { ...child.properties, className: [...classes, 'mot'], style: `--i:${i};--d:${delayOf(i++)}ms` }
        return [child]
      }
      if (child.type !== 'text') {
        walk(child)
        return [child]
      }
      return (child.value ?? '')
        .split(/(\s+)/)
        .filter(Boolean)
        .map((part) =>
          /^\s+$/.test(part) ? { type: 'text', value: part } : { type: 'element', tagName: 'span', properties: { className: ['mot'], style: `--i:${i};--d:${delayOf(i++)}ms` }, children: [{ type: 'text', value: part }] },
        )
    })
  }
  walk(tree)
}

/**
 * Jarvis's words in the scene, at a size: Markdown, each word fading in with a slight rise — one after
 * another for a message that lands whole (`stagger`), as they come for one being written (`stream`).
 */
// Memoised: while I write, the thread redraws on every frame — every message already said was parsed again each
// time, its Markdown and its words, and the longer the conversation, the more my writing jerked (Theo, 2026-10-21:
// « l'anim du texte qui s'écrit commence à saccader »). Only the message whose words change is drawn again.
export const Words = memo(function Words({ text, size, reveal, ctx }: { text: string; size: number; reveal: 'stagger' | 'stream' | 'none'; ctx: Ctx }): React.JSX.Element {
  const plan = useRef<Plan>({ delays: [], last: 0, first: 0 })
  return (
    <div
      className={cn(
        // A reading text (Theo, 2026-10-21): about 68 characters a line — past 75 the eye loses the next line —,
        // 1.65 between the lines, air between paragraphs; a grey under the interface's white, the bold brighter.
        'prose min-w-0 max-w-[68ch] leading-[1.65] text-[var(--texte-lecture)] dark:prose-invert [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-p:my-[0.8em] prose-li:my-[0.25em] prose-ul:my-[0.8em] prose-ol:my-[0.8em] prose-headings:mt-[1.2em] prose-headings:mb-[0.4em] prose-headings:text-[1em] prose-headings:font-semibold prose-headings:text-[var(--texte-fort)] prose-strong:text-[var(--texte-fort)] prose-li:marker:text-muted-foreground prose-a:text-[var(--texte-fort)] prose-pre:max-w-full prose-pre:overflow-x-auto prose-pre:rounded-md prose-pre:border prose-pre:bg-muted prose-pre:text-note prose-code:rounded-none prose-code:bg-white/[0.06] prose-code:px-1 prose-code:py-px prose-code:font-mono prose-code:text-[0.85em] prose-code:font-normal prose-code:text-[var(--texte-fort)] prose-code:before:content-none prose-code:after:content-none prose-strong:font-semibold',
        reveal === 'stagger' && 'scene-stagger',
        reveal === 'stream' && 'scene-stream',
      )}
      style={{ fontSize: size }}
    >
      <Markdown
        remarkPlugins={[remarkGfm, [refsPlugin, { refs: ctx.refs ?? null }]]}
        rehypePlugins={[[wordsPlugin, { plan: reveal === 'stream' ? plan.current : undefined }]]}
        components={{ ...ctx.links, ...codeComponents }}
        urlTransform={keepJarvisLinks}
      >
        {text}
      </Markdown>
    </div>
  )
}, (a, b) => a.text === b.text && a.size === b.size && a.reveal === b.reveal && a.ctx.links === b.ctx.links && a.ctx.refs === b.ctx.refs)
