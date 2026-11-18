// What a turn produced, as its cards: a commit, a PR (prCard.tsx), a ticket of the mission, a page opened.
import { useContext, useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { commitStatOf, pageKey } from '../../../../shared/prCard'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { GitCommitFill, Globe, TicketFill } from '@/components/ui/icons'
import { DiffStat } from '@/components/ui/diff-stat'
import { openNamedTicket } from '@/lib/navigation'
import { GROUP_ICON, groupOf } from '@/components/mission/ticketList'
import { TONE_TEXT, ticketWord } from '@/components/mission/parts'
import { asksUser } from '../../../../shared/asks'
import { capitalize } from '../../../../shared/format'
import { MissionOf } from '@/components/conversation/blocks'
import { CardFoot, CardHead, ThreadCard } from '@/components/conversation/threadCard'
import { PrResult } from '@/components/conversation/prCard'
import type { Result } from '@/components/conversation/results'

/**
 * One result as its card (GLOSSARY.md, 'Result card'). `openInside`: a page in Jarvis's browser; `cwd`: the
 * conversation's folder, where a commit's count is read when git's line didn't print it.
 */
export function ResultCard({ result: r, openInside, cwd = '' }: { result: Result; openInside?: (url: string) => void; cwd?: string }): React.JSX.Element {
  switch (r.kind) {
    case 'commit':
      return <CommitResult result={r} cwd={cwd} />
    case 'pr':
      return <PrResult result={r} />
    case 'ticket':
      return <TicketResult result={r} />
    case 'preview':
      return <PageResult result={r} openInside={openInside} />
  }
}

/** A commit's count: git's own line when the call printed it, else read once in the project by its sha. */
function useCommitStat(r: Extract<Result, { kind: 'commit' }>, cwd: string): ReturnType<typeof commitStatOf> {
  const printed = commitStatOf(r.stat)
  const [read, setRead] = useState<ReturnType<typeof commitStatOf>>(null)
  useEffect(() => {
    if (printed || !cwd || typeof window.atelier.card?.commit !== 'function') return
    let live = true
    void window.atelier.card.commit(cwd, r.sha).then((x) => live && setRead(x))
    return () => void (live = false)
  }, [printed === null, cwd, r.sha])
  return printed ?? read
}

/** A commit: « Commit · 79cc0a3 », its message on two lines, its branch, the bar of its change. Nothing to open. */
function CommitResult({ result: r, cwd }: { result: Extract<Result, { kind: 'commit' }>; cwd: string }): React.JSX.Element {
  const stat = useCommitStat(r, cwd)
  return (
    <ThreadCard>
      <CardHead icon={GitCommitFill} kind={<span className="font-mono">{t('conversation.card.commit', { sha: r.sha })}</span>} />
      <span className="line-clamp-2 text-md font-medium text-strong">{r.subject}</span>
      {r.branch && <span className="truncate font-mono text-xs text-muted">{r.branch}</span>}
      {stat && (
        <CardFoot go={false}>
          <DiffStat plus={stat.plus} minus={stat.minus} files={t('conversation.card.files', { count: stat.files })} />
        </CardFoot>
      )}
    </ThreadCard>
  )
}

/**
 * A ticket written on the mission's map: its number, its title, and where it stands in the mission now — the glyph and
 * the word of its group on the mission's page (« En cours », « Livré »…); a click opens it. Outside a mission, or
 * before the map has it, what the call said.
 */
function TicketResult({ result: r }: { result: Extract<Result, { kind: 'ticket' }> }): React.JSX.Element {
  const mission = useContext(MissionOf)
  const x = mission?.tickets.find((y) => y.position === r.position)
  if (!mission || !x)
    return (
      <ThreadCard>
        <CardHead icon={TicketFill} kind={t('conversation.card.ticket', { position: r.position })} />
        <span className="line-clamp-2 text-md font-medium text-strong">{r.title}</span>
        <span className="text-xs text-muted">{t('conversation.card.ticketMeta')}</span>
      </ThreadCard>
    )
  const group = groupOf(x, mission.gates)
  const [Icon, tone] = GROUP_ICON[group]
  // What waits on you says it in amber, as its card on the mission's page: « À tester », « Question ».
  const waiting = asksUser(x, mission.gates)
  return (
    <ThreadCard onClick={() => openNamedTicket(x.id)} label={x.title} waiting={waiting}>
      <CardHead icon={Icon} ink={waiting ? 'text-warning-text' : TONE_TEXT[tone]} word={waiting ? capitalize(ticketWord(x, mission.gates)) : t(`mission.home.group.${group}`)} kind={<span className="font-mono">{t('conversation.card.ticketTag', { tag: missionTicketTag(mission, x.id) })}</span>} />
      <span className="line-clamp-2 text-md font-medium text-strong">{x.title || r.title}</span>
      <CardFoot>{x.branch && <span className="truncate font-mono text-xs text-muted">{x.branch}</span>}</CardFoot>
    </ThreadCard>
  )
}

/** What Jarvis's browser kept of a page (main/pageLook.ts): its icon and a small capture, once it has shown it. */
function usePageLook(url: string): { icon: string; shot: string } {
  const [look, setLook] = useState({ icon: '', shot: '' })
  useEffect(() => {
    const card = window.atelier.card
    if (typeof card?.page !== 'function') return
    let live = true
    const read = (): void => void card.page(url).then((x) => live && setLook(x))
    read()
    const off = card.onPage((key) => key === pageKey(url) && read())
    return () => {
      live = false
      off()
    }
  }, [url])
  return look
}

/** A page opened in Jarvis's browser: its capture when the browser took one, its site's icon, its title, its address. */
function PageResult({ result: r, openInside }: { result: Extract<Result, { kind: 'preview' }>; openInside?: (url: string) => void }): React.JSX.Element {
  const look = usePageLook(r.url)
  const host = /^https?:\/\/([^/]+)/.exec(r.url)?.[1] ?? ''
  return (
    <ThreadCard onClick={openInside ? () => openInside(r.url) : undefined} href={openInside ? undefined : r.url} label={r.title || r.url} className={look.shot ? 'flex-row items-stretch gap-3' : undefined}>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <CardHead
          icon={Globe}
          mark={look.icon ? <img src={look.icon} alt="" className="size-3.5 shrink-0 rounded-xs" draggable={false} /> : undefined}
          kind={t('conversation.card.preview')}
          end={host && !look.shot && <span className="truncate font-mono text-muted">{host}</span>}
        />
        <span className="line-clamp-2 text-md font-medium text-strong">{r.title || host}</span>
        <CardFoot>
          <span className="truncate font-mono text-xs text-muted">{look.shot ? host : r.url}</span>
        </CardFoot>
      </span>
      {/* A small capture of the page at the right, as the browser last showed it. */}
      {look.shot && <img src={look.shot} alt="" className="chat-shot" draggable={false} />}
    </ThreadCard>
  )
}
