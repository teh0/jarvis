import { useEffect, useMemo, useState } from 'react'
import type { TicketRow } from '../../../../shared/entities'
import { shortId } from '../../../../shared/format'
import { useFlowCommands } from './commandMenu'
import { steady, usePoll } from '@/lib/poll'

/**
 * What a conversation names of the board, made links (Theo, 2026-10-21: hovering a ticket's name in
 * the conversation previews the ticket, a PR ref can be clicked through to the PR):
 * a ticket's id ('APP-14') opens its page, a PR's ('#165', 'appwin-infra#46') its GitHub page. Only what
 * the project's board really has: a '#3' in a list stays text.
 */
export type Refs = { re: RegExp; href: Map<string, string> } | null

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function buildRefs(tickets: readonly TicketRow[], projectName: string, commands: readonly string[] = []): Refs {
  const href = new Map<string, string>()
  // A workflow's command (`@mission`), in the text or as code: a chip that writes it in the box (commandMenu.tsx).
  for (const c of commands) href.set(`@${c}`, `jarvis://command/${c}`)
  for (const t of tickets) {
    const ident = shortId(projectName, t.number)
    if (ident) href.set(ident, `jarvis://ticket/${t.id}`)
    for (const p of t.prs) href.set(p.own ? `#${p.number}` : `${p.repo.split('/').pop()}#${p.number}`, p.url)
  }
  if (href.size === 0) return null
  // The longest first: 'appwin-infra#46' before a '#46' of the project's own.
  const keys = [...href.keys()].sort((a, b) => b.length - a.length).map(escape)
  return { re: new RegExp(`(?<![\\w#/@-])(${keys.join('|')})(?![\\w-])`, 'g'), href }
}

type Node = { type: string; value?: string; url?: string; children?: Node[] }

/** The remark plugin: in the text — never in a link or code —, each ref becomes a link. */
export function refsPlugin({ refs }: { refs: Refs }) {
  return (tree: Node): void => {
    if (!refs) return
    const walk = (n: Node): void => {
      if (!n.children || n.type === 'link' || n.type === 'linkReference') return
      n.children = n.children.flatMap((c): Node[] => {
        const command = c.type === 'inlineCode' && c.value?.startsWith('@') ? refs.href.get(c.value) : undefined
        if (command) return [{ type: 'link', url: command, children: [{ type: 'text', value: c.value ?? '' }] }]
        if (c.type !== 'text') {
          walk(c)
          return [c]
        }
        const v = c.value ?? ''
        const out: Node[] = []
        let at = 0
        for (const m of v.matchAll(refs.re)) {
          if (m.index > at) out.push({ type: 'text', value: v.slice(at, m.index) })
          out.push({ type: 'link', url: refs.href.get(m[1])!, children: [{ type: 'text', value: m[1] }] })
          at = m.index + m[1].length
        }
        if (out.length === 0) return [c]
        if (at < v.length) out.push({ type: 'text', value: v.slice(at) })
        return out
      })
    }
    walk(tree)
  }
}

/** A project's refs, read again every few seconds: a ticket created, a PR opened, while you talk; and the commands. */
export function useRefs(project: string): Refs {
  const commands = useFlowCommands().map((c) => c.name)
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const [name, setName] = useState('')
  useEffect(() => {
    if (!project) return
    let live = true
    void window.atelier.projects().then((l) => live && setName(l.find((p) => p.path === project)?.name ?? ''))
    return () => {
      live = false
    }
  }, [project])
  // The same tickets keep the thread as it was drawn (lib/poll.ts).
  usePoll((alive) => void window.atelier.localTickets().then((l) => alive() && setTickets(steady(l.filter((t) => t.project === project)))), 5000, [project], !!project)
  // The same object while nothing it names changes: the messages already said aren't drawn again.
  const sig = `${commands.join(',')}|${name}|${tickets.map((t) => `${t.id}:${t.number}:${t.prs.map((p) => p.url).join(',')}`).join(';')}`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildRefs(name ? tickets : [], name, commands), [sig])
}
